import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getSupabaseServiceRole } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || '';

export async function POST(request: NextRequest) {
  const signature = request.headers.get('x-razorpay-signature') || '';
  const rawBody = await request.text();

  // 1. Verify Webhook Signature (only if secret is configured in env)
  if (WEBHOOK_SECRET) {
    const expectedSignature = crypto
      .createHmac('sha256', WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex');

    if (signature !== expectedSignature) {
      console.warn('❌ Razorpay Webhook signature verification failed');
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 });
    }
  } else {
    console.warn('⚠️ RAZORPAY_WEBHOOK_SECRET is not configured. Webhook signature verification bypassed (local testing).');
  }

  try {
    const payload = JSON.parse(rawBody);
    const event = payload.event;
    const subscriptionEntity = payload.payload?.subscription?.entity;

    if (!subscriptionEntity) {
      return NextResponse.json({ error: 'Invalid webhook payload structure' }, { status: 400 });
    }

    const subId = subscriptionEntity.id;
    const userId = subscriptionEntity.notes?.user_id;
    const planName = subscriptionEntity.notes?.plan || 'pro'; // Default fallback

    if (!userId) {
      console.warn(`⚠️ Received webhook for subscription ${subId} but user_id is missing from notes`);
      return NextResponse.json({ message: 'Bypassed: missing user_id note' });
    }

    const supabase = getSupabaseServiceRole();
    const seats = planName === 'team' ? 3 : 1;

    let dbStatus: 'active' | 'grace' | 'halted' | 'cancelled' = 'active';
    let currentPeriodEnd = new Date();

    if (subscriptionEntity.current_end) {
      currentPeriodEnd = new Date(subscriptionEntity.current_end * 1000);
    } else {
      // Default to 30 days from now if not present
      currentPeriodEnd.setDate(currentPeriodEnd.getDate() + 30);
    }

    console.log(`Processing Razorpay Webhook Event: ${event} for user: ${userId}`);

    switch (event) {
      case 'subscription.activated':
      case 'subscription.charged':
        dbStatus = 'active';
        break;

      case 'subscription.halted':
        // Halted means payment failed. Put user in 5-day grace status
        dbStatus = 'grace';
        currentPeriodEnd = new Date();
        currentPeriodEnd.setDate(currentPeriodEnd.getDate() + 5); // 5-day window
        break;

      case 'subscription.cancelled':
        dbStatus = 'cancelled';
        // User retains access until current billing period ends
        break;

      default:
        console.log(`Unhandled webhook event type: ${event}`);
        return NextResponse.json({ message: 'Event type not processed' });
    }

    // Upsert status to database
    const { error: upsertErr } = await supabase
      .from('subscriptions')
      .upsert({
        user_id: userId,
        razorpay_subscription_id: subId,
        plan: planName,
        status: dbStatus,
        current_period_end: currentPeriodEnd.toISOString(),
        seats: seats,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id' });

    if (upsertErr) {
      console.error('Failed to update subscription in database via Webhook:', upsertErr);
      throw upsertErr;
    }

    console.log(`Successfully updated subscription ${subId} for user ${userId} to status: ${dbStatus}`);
    return NextResponse.json({ success: true, status: dbStatus });

  } catch (error: any) {
    console.error('Webhook Processing Error:', error);
    return NextResponse.json({ error: error.message || String(error) }, { status: 500 });
  }
}
