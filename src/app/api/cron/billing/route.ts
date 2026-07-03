import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceRole } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  // Authorization Check: CRON authorization header or general check
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized cron trigger' }, { status: 401 });
  }

  const supabase = getSupabaseServiceRole();
  const now = new Date().toISOString();

  try {
    // 1. Fetch expired grace or expired cancelled subscriptions
    const { data: expiredSubs, error: fetchErr } = await supabase
      .from('subscriptions')
      .select('*')
      .in('status', ['grace', 'cancelled'])
      .lt('current_period_end', now);

    if (fetchErr) throw fetchErr;

    if (!expiredSubs || expiredSubs.length === 0) {
      return NextResponse.json({ success: true, demoted: 0, message: 'No expired subscriptions detected.' });
    }

    let demotedCount = 0;

    // 2. Safely demote expired subscriptions to free
    for (const sub of expiredSubs) {
      const { error: updateErr } = await supabase
        .from('subscriptions')
        .update({
          plan: 'free',
          status: 'active',
          current_period_end: null,
          seats: 1,
          updated_at: new Date().toISOString()
        })
        .eq('id', sub.id);

      if (updateErr) {
        console.error(`Failed to demote subscription ${sub.id} for user ${sub.user_id}:`, updateErr);
      } else {
        demotedCount++;
        console.log(`Demoted expired subscription ${sub.id} for user ${sub.user_id} back to Free tier.`);
      }
    }

    return NextResponse.json({
      success: true,
      demoted: demotedCount,
      message: `Successfully processed billing cron. Demoted ${demotedCount} expired subscriptions.`
    });

  } catch (error: any) {
    console.error('Billing Cron Error:', error);
    return NextResponse.json({ error: error.message || String(error) }, { status: 500 });
  }
}
