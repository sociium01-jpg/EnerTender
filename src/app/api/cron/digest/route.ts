import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceRole } from '@/lib/supabase';
import { getUserPlan } from '@/lib/billing';
import { scoreTenderFit } from '@/lib/ai/client';
import { getWhatsAppSender } from '@/lib/messaging';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  // Authorization Check
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized cron trigger' }, { status: 401 });
  }

  const supabase = getSupabaseServiceRole();

  // Get current date in IST (YYYY-MM-DD)
  const now = new Date();
  const utcOffset = now.getTimezoneOffset() * 60000;
  const istTime = new Date(now.getTime() + utcOffset + (330 * 60000)); // 5h 30m offset
  const todayIST = istTime.toISOString().split('T')[0];

  try {
    // 1. Fetch all users opted in to WhatsApp digests
    const { data: optedUsers, error: usersErr } = await supabase
      .from('user_settings')
      .select('*')
      .eq('whatsapp_opt_in', true);

    if (usersErr) throw usersErr;

    if (!optedUsers || optedUsers.length === 0) {
      return NextResponse.json({ success: true, processed: 0, message: 'No users opted-in to WhatsApp digest.' });
    }

    // 2. Fetch all tenders published in the last 24 hours
    const twentyFourHoursAgo = new Date();
    twentyFourHoursAgo.setDate(twentyFourHoursAgo.getDate() - 1);

    const { data: recentTenders, error: tendersErr } = await supabase
      .from('tenders')
      .select('*')
      .eq('ai_status', 'ok')
      .gte('publish_date', twentyFourHoursAgo.toISOString());

    if (tendersErr) throw tendersErr;

    if (!recentTenders || recentTenders.length === 0) {
      // Log skips for all active Pro users
      return NextResponse.json({ success: true, processed: 0, message: 'No recent tenders found in the last 24 hours.' });
    }

    let processedCount = 0;
    const sender = getWhatsAppSender();

    // 3. Process each opted-in user
    for (const settings of optedUsers) {
      const userId = settings.user_id;

      // A. Verify user has Pro or Team subscription plan
      const sub = await getUserPlan(userId, supabase);
      if (sub.plan !== 'pro' && sub.plan !== 'team') {
        continue; // Skip free sandbox users
      }

      // B. Idempotency Check: see if digest has already been sent to this user today
      const { data: existingLog, error: logErr } = await supabase
        .from('digest_log')
        .select('id')
        .eq('user_id', userId)
        .eq('digest_date', todayIST)
        .eq('channel', 'whatsapp')
        .maybeSingle();

      if (logErr) {
        console.error(`Error checking digest_log for user ${userId}:`, logErr);
        continue;
      }

      if (existingLog) {
        console.log(`Skipping daily digest for user ${userId} - already processed for ${todayIST}`);
        continue;
      }

      // C. Get user profile
      const { data: profile, error: profErr } = await supabase
        .from('company_profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (profErr || !profile) {
        console.warn(`Profile missing or failed to load for digest user ${userId}`);
        continue;
      }

      // D. Filter tenders matching user's profile categories & states
      const userCategories = profile.work_categories || [];
      const userStates = profile.states_serviceable || [];

      const userMatchingTenders = recentTenders.filter(t => {
        // Work Category Match
        if (!userCategories.includes(t.work_category)) return false;

        // State / Region Match
        const authLower = t.authority?.toLowerCase() || '';
        const isTelangana = authLower.includes('telangana') || authLower.includes('tsspdcl');
        if (isTelangana) return userStates.includes('Telangana') || userStates.includes('National');
        return userStates.includes('National');
      });

      if (userMatchingTenders.length === 0) {
        // Log "skipped_no_matches"
        await supabase.from('digest_log').insert({
          user_id: userId,
          digest_date: todayIST,
          tender_ids: [],
          channel: 'whatsapp',
          status: 'skipped_no_matches'
        });
        continue;
      }

      // E. Dynamic fit scoring: ensure all matching recent tenders are scored
      const matchingScoredTenders: Array<{ tender: any; score: number }> = [];

      for (const tender of userMatchingTenders) {
        // Check if already scored
        const { data: existingScore } = await supabase
          .from('fit_scores')
          .select('score, verdict')
          .eq('user_id', userId)
          .eq('tender_id', tender.id)
          .eq('profile_version', profile.profile_version)
          .maybeSingle();

        if (existingScore) {
          if (existingScore.score >= 60) {
            matchingScoredTenders.push({ tender, score: existingScore.score });
          }
        } else {
          // Dynamic scoring call via Claude 3.5 Sonnet
          console.log(`Dynamically scoring tender ${tender.id} for digest user ${userId}`);
          const scoreRes = await scoreTenderFit(
            {
              title: tender.title,
              authority: tender.authority,
              work_category: tender.work_category,
              value_bucket: tender.value_bucket,
              deadline: tender.deadline,
              summary: tender.summary,
              eligibility_hints: tender.eligibility_hints || [],
            },
            profile
          );

          if (scoreRes.success && scoreRes.data) {
            const aiScore = scoreRes.data;
            
            // Insert score to DB
            await supabase.from('fit_scores').insert({
              user_id: userId,
              tender_id: tender.id,
              score: aiScore.score,
              verdict: aiScore.verdict,
              reasons_for: aiScore.reasons_for,
              reasons_against: aiScore.reasons_against,
              missing_info: aiScore.missing_info,
              confidence: aiScore.confidence,
              profile_version: profile.profile_version,
            });

            if (aiScore.score >= 60) {
              matchingScoredTenders.push({ tender, score: aiScore.score });
            }
          }
        }
      }

      if (matchingScoredTenders.length === 0) {
        await supabase.from('digest_log').insert({
          user_id: userId,
          digest_date: todayIST,
          tender_ids: [],
          channel: 'whatsapp',
          status: 'skipped_no_matches'
        });
        continue;
      }

      // F. Format and Deliver Daily Digest Message
      // Sort matching tenders by score descending
      matchingScoredTenders.sort((a, b) => b.score - a.score);

      const topTenders = matchingScoredTenders.slice(0, 5);
      const totalMatches = matchingScoredTenders.length;

      let messageText = `🔆 EnerTender Daily — ${istTime.toLocaleDateString('en-IN')}\n\n`;
      messageText += `${totalMatches} new tenders match your profile:\n\n`;

      topTenders.forEach((item, index) => {
        const titleShort = item.tender.title.length > 50 
          ? item.tender.title.substring(0, 47) + '...' 
          : item.tender.title;
        const dueFormatted = new Date(item.tender.deadline).toLocaleDateString('en-IN');
        
        messageText += `${index + 1}. ${titleShort.toUpperCase()}\n`;
        messageText += `   ${item.tender.authority} | Fit: ${item.score}% | Due: ${dueFormatted}\n\n`;
      });

      if (totalMatches > 5) {
        messageText += `...and ${totalMatches - 5} more on your dashboard.\n\n`;
      }

      const link = `${process.env.NEXT_PUBLIC_SITE_URL || 'https://enertender.co'}/tenders`;
      messageText += `Details: ${link}`;

      // Send via resolved WhatsAppSender
      const sendRes = await sender.send(settings.whatsapp_number || '', messageText);

      // Log success/failure in digest_log
      await supabase.from('digest_log').insert({
        user_id: userId,
        digest_date: todayIST,
        tender_ids: matchingScoredTenders.map(t => t.tender.id),
        channel: 'whatsapp',
        status: sendRes.success ? 'sent' : 'failed'
      });

      if (sendRes.success) processedCount++;
    }

    return NextResponse.json({
      success: true,
      processed: processedCount,
      message: `Daily digests executed successfully. Sent ${processedCount} digests.`
    });

  } catch (error: any) {
    console.error('Digest Cron Execution Failed:', error);
    return NextResponse.json({ error: error.message || String(error) }, { status: 500 });
  }
}
