import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceRole } from '@/lib/supabase';
import { generatePreQualChecklist } from '@/lib/ai/client';
import { getUserPlan, PLAN_CONFIGS } from '@/lib/billing';

export const dynamic = 'force-dynamic';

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
    const { tenderId } = await request.json();
    if (!tenderId) {
      return NextResponse.json({ error: 'Missing parameter tenderId' }, { status: 400 });
    }

    // 2. Fetch tender details
    const { data: tender, error: tenderErr } = await supabase
      .from('tenders')
      .select('*')
      .eq('id', tenderId)
      .single();

    if (tenderErr || !tender) {
      return NextResponse.json({ error: 'Tender not found' }, { status: 404 });
    }

    // 3. Fetch company profile
    const { data: profile, error: profileError } = await supabase
      .from('company_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile) {
      return NextResponse.json({ 
        error: 'profile_missing', 
        message: 'Please complete your company profile before generating pre-qualification checklists.' 
      }, { status: 400 });
    }

    // 4. Check monthly limit (Max 2 checklists/month)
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

    const sub = await getUserPlan(userId, supabase);
    const planConfig = PLAN_CONFIGS[sub.plan || 'free'] || PLAN_CONFIGS.free;
    const limit = planConfig.checklistsLimit;
    const currentUsed = counter.checklists_used;

    if (currentUsed >= limit) {
      return NextResponse.json({ 
        error: 'limit_reached', 
        message: `Monthly checklist generation limit reached (${limit}/${limit}) for plan ${planConfig.name.toUpperCase()}. Upgrade to Pro to generate more.`,
        limit,
        used: currentUsed
      }, { status: 403 });
    }

    // 5. Call Claude Sonnet to generate the checklist
    const result = await generatePreQualChecklist(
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

    if (!result.success || !result.data) {
      return NextResponse.json({ 
        error: 'ai_generation_failed', 
        message: result.error || 'Failed to generate checklist with AI.' 
      }, { status: 520 });
    }

    const aiData = result.data;

    // Package the items structure (we will keep documents_required, forms_to_fill, and financial_instruments together in one JSONB structure)
    const checklistItems = {
      documents_required: aiData.documents_required,
      forms_to_fill: aiData.forms_to_fill,
      financial_instruments: aiData.financial_instruments,
    };

    // 6. Save checklist in the database
    // Use upsert to handle idempotence (if user somehow generates twice, though button should disable)
    const { data: savedChecklist, error: saveChecklistErr } = await supabase
      .from('checklists')
      .upsert({
        user_id: userId,
        tender_id: tenderId,
        items: checklistItems,
        red_flags: aiData.red_flags,
        timeline: aiData.timeline,
        progress: [], // Start with empty checked list
      }, { onConflict: 'user_id,tender_id' })
      .select()
      .single();

    if (saveChecklistErr) throw saveChecklistErr;

    // 7. Increment checklists usage counter
    const { error: updateCounterErr } = await supabase
      .from('usage_counters')
      .update({
        checklists_used: currentUsed + 1
      })
      .eq('id', counter.id);

    if (updateCounterErr) {
      console.error('Failed to increment usage counter:', updateCounterErr);
    }

    return NextResponse.json({
      success: true,
      data: savedChecklist,
      limit_used: currentUsed + 1,
      limit_max: limit
    });

  } catch (error: any) {
    console.error('Checklists API error:', error);
    return NextResponse.json({ error: error.message || String(error) }, { status: 500 });
  }
}
