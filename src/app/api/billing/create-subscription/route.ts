import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceRole } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || '';
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || '';

// Plan details configuration
const PLANS = {
  pro: {
    monthly: { amount: 2499, name: 'Pro Plan Monthly', envKey: 'RAZORPAY_PLAN_PRO_MONTHLY' },
    yearly: { amount: 24990, name: 'Pro Plan Yearly', envKey: 'RAZORPAY_PLAN_PRO_YEARLY' }
  },
  team: {
    monthly: { amount: 5999, name: 'Team Plan Monthly', envKey: 'RAZORPAY_PLAN_TEAM_MONTHLY' }
  }
} as any;

/**
 * Creates a plan in Razorpay dynamically if not configured in environment variables
 */
async function getOrCreateRazorpayPlan(plan: string, period: string): Promise<string> {
  const planInfo = PLANS[plan]?.[period];
  if (!planInfo) throw new Error('Invalid plan configuration');

  // Check if predefined in env
  const envPlanId = process.env[planInfo.envKey];
  if (envPlanId) return envPlanId;

  // Otherwise, dynamically create the plan via Razorpay API
  const authString = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
  const response = await fetch('https://api.razorpay.com/v1/plans', {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${authString}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      period: period === 'yearly' ? 'yearly' : 'monthly',
      interval: 1,
      item: {
        name: planInfo.name,
        amount: planInfo.amount * 100, // Razorpay expects paise
        currency: 'INR',
        description: `EnerTender ${planInfo.name} Subscription`
      }
    })
  });

  const data = await response.json();
  if (!response.ok) {
    console.error('Razorpay Plan Creation Error:', data);
    throw new Error(data.error?.description || 'Failed to create plan on Razorpay');
  }

  return data.id;
}

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : null;

  if (!token) {
    return NextResponse.json({ error: 'Unauthorized: Missing token' }, { status: 401 });
  }

  const supabase = getSupabaseServiceRole();

  // 1. Authenticate user
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized: Invalid token' }, { status: 401 });
  }

  const userId = user.id;

  try {
    const { plan, period = 'monthly' } = await request.json();

    if (!plan || !['pro', 'team'].includes(plan)) {
      return NextResponse.json({ error: 'Invalid plan selected' }, { status: 400 });
    }

    if (plan === 'team' && period !== 'monthly') {
      return NextResponse.json({ error: 'Team plan only supports monthly billing' }, { status: 400 });
    }

    // 2. If Razorpay keys are missing, run in Mock billing mode
    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      console.warn('⚠️ RAZORPAY API KEYS NOT SPECIFIED. ACTIVATING MOCK SUBSCRIPTION FLOW.');
      
      const mockSubId = `sub_mock_${Math.random().toString(36).substring(7)}`;
      const seats = plan === 'team' ? 3 : 1;
      const currentPeriodEnd = new Date();
      currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + (period === 'yearly' ? 12 : 1));

      // Direct upsert to subscriptions table in DB for testing
      const { error: upsertErr } = await supabase
        .from('subscriptions')
        .upsert({
          user_id: userId,
          razorpay_subscription_id: mockSubId,
          plan,
          status: 'active',
          current_period_end: currentPeriodEnd.toISOString(),
          seats,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id' });

      if (upsertErr) throw upsertErr;

      return NextResponse.json({
        success: true,
        mock: true,
        subscriptionId: mockSubId,
        message: 'Mock upgrade activated successfully!'
      });
    }

    // 3. Otherwise call Razorpay API to create subscription
    const planId = await getOrCreateRazorpayPlan(plan, period);
    const authString = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
    
    // Calculate total count (number of billing cycles: monthly = 12, yearly = 1)
    const totalCount = period === 'yearly' ? 1 : 12;

    const response = await fetch('https://api.razorpay.com/v1/subscriptions', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${authString}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        plan_id: planId,
        total_count: totalCount,
        quantity: 1,
        customer_notify: 1,
        notes: {
          user_id: userId,
          plan: plan
        }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Razorpay Subscription Creation Error:', data);
      return NextResponse.json({ error: data.error?.description || 'Failed to initialize subscription' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      subscriptionId: data.id,
      keyId: RAZORPAY_KEY_ID,
      amount: data.charge_amount || (PLANS[plan][period].amount * 100)
    });

  } catch (error: any) {
    console.error('Create Subscription API Error:', error);
    return NextResponse.json({ error: error.message || String(error) }, { status: 500 });
  }
}
