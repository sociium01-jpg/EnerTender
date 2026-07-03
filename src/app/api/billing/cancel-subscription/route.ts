import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceRole } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || '';
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || '';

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
    // 2. Fetch active subscription
    const { data: sub, error: fetchErr } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (fetchErr) throw fetchErr;

    if (!sub || sub.plan === 'free' || sub.status === 'cancelled') {
      return NextResponse.json({ error: 'No cancellable subscription found' }, { status: 400 });
    }

    // 3. If mock subscription, cancel directly in DB
    if (sub.razorpay_subscription_id?.startsWith('sub_mock_') || !RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      console.warn('⚠️ CANCELLING MOCK SUBSCRIPTION.');
      
      const { error: updateErr } = await supabase
        .from('subscriptions')
        .update({
          status: 'cancelled',
          updated_at: new Date().toISOString()
        })
        .eq('id', sub.id);

      if (updateErr) throw updateErr;

      return NextResponse.json({
        success: true,
        message: 'Mock subscription cancelled successfully (cycle-end access active)'
      });
    }

    // 4. Live Razorpay Subscription Cancel Call
    const authString = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
    
    // Call Razorpay Cancel Subscription endpoint (cancel_at_cycle_end: 1)
    const response = await fetch(`https://api.razorpay.com/v1/subscriptions/${sub.razorpay_subscription_id}/cancel`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${authString}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        cancel_at_cycle_end: 1
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Razorpay Cancellation Error:', data);
      return NextResponse.json({ error: data.error?.description || 'Failed to cancel subscription on Razorpay' }, { status: 500 });
    }

    // Update status in DB
    const { error: updateErr } = await supabase
      .from('subscriptions')
      .update({
        status: 'cancelled',
        updated_at: new Date().toISOString()
      })
      .eq('id', sub.id);

    if (updateErr) throw updateErr;

    return NextResponse.json({
      success: true,
      message: 'Subscription successfully scheduled for cancellation at billing cycle end'
    });

  } catch (error: any) {
    console.error('Cancel Subscription API Error:', error);
    return NextResponse.json({ error: error.message || String(error) }, { status: 500 });
  }
}
