import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceRole } from '@/lib/supabase';
import { summarizeTender } from '@/lib/ai/client';

export const dynamic = 'force-dynamic';

function calculateDeadlineUrgency(deadlineStr: string | null): 'red' | 'amber' | 'green' {
  if (!deadlineStr) return 'green';
  const deadlineDate = new Date(deadlineStr);
  if (isNaN(deadlineDate.getTime())) return 'green';
  
  const now = new Date();
  // Clear times to compare dates only
  now.setHours(0, 0, 0, 0);
  const deadlineCopy = new Date(deadlineDate);
  deadlineCopy.setHours(0, 0, 0, 0);
  
  const diffTime = deadlineCopy.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays < 7) return 'red';
  if (diffDays <= 21) return 'amber';
  return 'green';
}

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const cronSecretHeader = request.headers.get('x-cron-secret');
  const adminPasswordHeader = request.headers.get('x-admin-password');
  
  const authBearerToken = authHeader?.startsWith('Bearer ') 
    ? authHeader.substring(7) 
    : null;

  const cronSecret = process.env.CRON_SECRET;
  const adminPassword = process.env.ADMIN_PASSWORD;

  const adminSessionCookie = request.cookies.get('admin_session')?.value;

  const isAuthorized = 
    (cronSecret && (authBearerToken === cronSecret || cronSecretHeader === cronSecret)) ||
    (adminPassword && (adminPasswordHeader === adminPassword || adminSessionCookie === adminPassword));

  if (!isAuthorized) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = getSupabaseServiceRole();

  try {
    // 1. Fetch raw tenders that don't have a record in the tenders table
    // We fetch a larger batch first, then filter out those that have a corresponding tenders row in JS.
    const { data: rawTenders, error: fetchError } = await supabase
      .from('tenders_raw')
      .select('*, tenders(id)')
      .order('scraped_at', { ascending: false })
      .limit(100);

    if (fetchError) {
      throw fetchError;
    }

    if (!rawTenders || rawTenders.length === 0) {
      return NextResponse.json({ message: 'No raw tenders found to summarize', processed: 0 });
    }

    // Filter for unprocessed ones (where tenders relation is empty)
    const unprocessed = rawTenders
      .filter((tr: any) => !tr.tenders || tr.tenders.length === 0)
      .slice(0, 40);

    if (unprocessed.length === 0) {
      return NextResponse.json({ message: 'No unprocessed raw tenders found', processed: 0 });
    }

    let succeeded = 0;
    let failed = 0;

    for (const rawTender of unprocessed) {
      // Clean up title and text for prompting
      const title = rawTender.title;
      const textToAnalyze = rawTender.raw_text || rawTender.title;

      const result = await summarizeTender(title, textToAnalyze);
      const deadlineUrgency = calculateDeadlineUrgency(rawTender.deadline);

      if (result.success && result.data) {
        const aiData = result.data;
        const { error: insertError } = await supabase
          .from('tenders')
          .insert({
            raw_id: rawTender.id,
            title: rawTender.title,
            authority: rawTender.authority,
            publish_date: rawTender.publish_date,
            deadline: rawTender.deadline,
            summary: aiData.plain_language_summary,
            work_category: aiData.work_category,
            value_bucket: aiData.value_bucket,
            eligibility_hints: aiData.eligibility_hints,
            deadline_urgency: deadlineUrgency,
            ai_status: 'ok',
          });

        if (insertError) {
          console.error(`Failed to insert summarized tender for raw_id ${rawTender.id}:`, insertError);
          failed++;
        } else {
          succeeded++;
        }
      } else {
        console.error(`AI Summarization failed for raw_id ${rawTender.id}:`, result.error);
        // Insert a failed record so we don't try to summarize it in the next cron run
        // and allow admin to review and re-run manually.
        const { error: insertFailError } = await supabase
          .from('tenders')
          .insert({
            raw_id: rawTender.id,
            title: rawTender.title,
            authority: rawTender.authority,
            publish_date: rawTender.publish_date,
            deadline: rawTender.deadline,
            summary: `Failed to summarize tender. Error details: ${result.error || 'Unknown parsing failure'}`,
            work_category: 'Other',
            value_bucket: 'Not specified',
            eligibility_hints: [],
            deadline_urgency: deadlineUrgency,
            ai_status: 'failed',
          });

        if (insertFailError) {
          console.error(`Failed to insert failed-summarized record for raw_id ${rawTender.id}:`, insertFailError);
        }
        failed++;
      }
    }

    return NextResponse.json({
      success: true,
      processed: unprocessed.length,
      succeeded,
      failed,
    });

  } catch (error: any) {
    console.error('Summarize cron error:', error);
    return NextResponse.json({
      success: false,
      error: error.message || String(error),
    }, { status: 500 });
  }
}
