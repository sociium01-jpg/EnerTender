import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceRole } from '@/lib/supabase';
import { scoreTenderFit } from '@/lib/ai/client';
import { getUserPlan, PLAN_CONFIGS } from '@/lib/billing';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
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
    // 2. Fetch company profile
    const { data: profile, error: profileError } = await supabase
      .from('company_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile) {
      return NextResponse.json({ 
        error: 'profile_missing', 
        message: 'Please complete your company profile before triggering fit-scoring.' 
      }, { status: 400 });
    }

    // 3. Get or create current month's usage counter
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    let { data: counter, error: counterError } = await supabase
      .from('usage_counters')
      .select('*')
      .eq('user_id', userId)
      .eq('month', currentMonth)
      .maybeSingle();

    if (counterError) throw counterError;

    if (!counter) {
      const { data: newCounter, error: insertCounterErr } = await supabase
        .from('usage_counters')
        .insert({
          user_id: userId,
          month: currentMonth,
          fit_scores_used: 0,
          checklists_used: 0
        })
        .select()
        .single();

      if (insertCounterErr) throw insertCounterErr;
      counter = newCounter;
    }

    // Resolve user plan and dynamic limits
    const sub = await getUserPlan(userId, supabase);
    const planConfig = PLAN_CONFIGS[sub.plan || 'free'] || PLAN_CONFIGS.free;
    const limit = planConfig.fitScoresLimit;
    const currentUsed = counter.fit_scores_used;

    if (currentUsed >= limit) {
      return NextResponse.json({ 
        error: 'limit_reached', 
        message: `Monthly fit-scoring limit reached (${limit}/${limit}) for plan ${planConfig.name.toUpperCase()}. Upgrade to Pro to score more.`,
        limit,
        used: currentUsed
      }, { status: 403 });
    }

    // 4. Fetch tenders from the last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { data: tenders, error: tendersErr } = await supabase
      .from('tenders')
      .select('*')
      .eq('ai_status', 'ok')
      .gte('publish_date', thirtyDaysAgo.toISOString());

    if (tendersErr) throw tendersErr;

    if (!tenders || tenders.length === 0) {
      return NextResponse.json({ 
        success: true, 
        scored: 0, 
        remaining: 0, 
        message: 'No tenders found in the last 30 days.' 
      });
    }

    // 5. Fetch existing fit scores for the current profile version
    const { data: existingScores, error: scoresErr } = await supabase
      .from('fit_scores')
      .select('tender_id')
      .eq('user_id', userId)
      .eq('profile_version', profile.profile_version);

    if (scoresErr) throw scoresErr;

    const scoredTenderIds = new Set(existingScores?.map(s => s.tender_id) || []);

    // 6. Filter tenders matching user's work categories & serviceable states, and are unscored
    const userCategories = Array.isArray(profile.work_categories) ? profile.work_categories : [];
    const userStates = Array.isArray(profile.states_serviceable) ? profile.states_serviceable : [];

    const eligibleUnscored = tenders.filter(t => {
      // Check already scored
      if (scoredTenderIds.has(t.id)) return false;

      // Check category match
      if (!userCategories.includes(t.work_category)) return false;

      // Check state/authority match
      const authorityLower = t.authority?.toLowerCase() || '';
      const isTelanganaTender = authorityLower.includes('telangana') || authorityLower.includes('tsspdcl');
      
      const servesTelangana = userStates.includes('Telangana');
      const servesNational = userStates.includes('National');

      if (isTelanganaTender) {
        return servesTelangana || servesNational;
      } else {
        // SECI, NTPC, GeM are national bodies
        return servesNational;
      }
    });

    if (eligibleUnscored.length === 0) {
      return NextResponse.json({
        success: true,
        scored: 0,
        remaining: 0,
        message: 'All eligible tenders are already scored for the current profile version.'
      });
    }

    // 7. Process a batch of max 15 or remaining allowed under free limit
    const allowedToScore = limit - currentUsed;
    const batchSize = Math.min(15, allowedToScore, eligibleUnscored.length);
    const batch = eligibleUnscored.slice(0, batchSize);

    let scoredCount = 0;
    const results = [];

    for (const tender of batch) {
      const result = await scoreTenderFit(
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

      if (result.success && result.data) {
        const aiScore = result.data;
        const { error: insertScoreErr } = await supabase
          .from('fit_scores')
          .insert({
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

        if (insertScoreErr) {
          console.error(`Failed to insert fit score for tender ${tender.id}:`, insertScoreErr);
        } else {
          scoredCount++;
          results.push({ tender_id: tender.id, score: aiScore.score, verdict: aiScore.verdict });

          // --- PRIORITY ALERTS CHECK ---
          if (
            (sub.plan === 'pro' || sub.plan === 'team') && 
            aiScore.score >= 80
          ) {
            // Check user priority alert settings
            const { data: settings } = await supabase
              .from('user_settings')
              .select('*')
              .eq('user_id', userId)
              .maybeSingle();

            if (settings && settings.priority_alerts_opt_in && settings.whatsapp_number) {
              const deadlineDate = new Date(tender.deadline);
              const daysToDeadline = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

              if (daysToDeadline > 0 && daysToDeadline < 10) {
                // Idempotency check: see if already sent using digest_log with tender.id as digest_date
                const { data: existingLog } = await supabase
                  .from('digest_log')
                  .select('id')
                  .eq('user_id', userId)
                  .eq('digest_date', tender.id)
                  .eq('channel', 'whatsapp_priority')
                  .maybeSingle();

                if (!existingLog) {
                  const link = `${process.env.NEXT_PUBLIC_SITE_URL || 'https://enertender.co'}/tenders/${tender.id}`;
                  const messageText = `🔆 EnerTender Priority Alert — ${now.toLocaleDateString('en-IN')}\n\nUrgent high-fit tender matched:\n\n${tender.title}\nAuthority: ${tender.authority}\nFit Score: ${aiScore.score}%\nDeadline: ${new Date(tender.deadline).toLocaleDateString('en-IN')} (${daysToDeadline} days remaining)\n\nDetails: ${link}`;
                  
                  const { getWhatsAppSender } = await import('@/lib/messaging');
                  const sender = getWhatsAppSender();
                  const sendRes = await sender.send(settings.whatsapp_number, messageText);

                  await supabase
                    .from('digest_log')
                    .insert({
                      user_id: userId,
                      digest_date: tender.id,
                      tender_ids: [tender.id],
                      channel: 'whatsapp_priority',
                      status: sendRes.success ? 'sent' : 'failed'
                    });
                }
              }
            }
          }
        }
      } else {
        console.error(`AI scoring failed for tender ${tender.id}:`, result.error);
      }
    }

    // 8. Update usage counter if any successes occurred
    if (scoredCount > 0) {
      const { error: updateCounterErr } = await supabase
        .from('usage_counters')
        .update({
          fit_scores_used: currentUsed + scoredCount,
        })
        .eq('id', counter.id);

      if (updateCounterErr) {
        console.error('Failed to update usage counter:', updateCounterErr);
      }
    }

    const remainingToScore = eligibleUnscored.length - batchSize;

    return NextResponse.json({
      success: true,
      scored: scoredCount,
      remaining: remainingToScore,
      limit_used: currentUsed + scoredCount,
      limit_max: limit,
      data: results
    });

  } catch (error: any) {
    console.error('Score matches API error:', error);
    return NextResponse.json({ error: error.message || String(error) }, { status: 500 });
  }
}
