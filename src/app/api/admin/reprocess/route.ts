import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceRole } from '@/lib/supabase';
import { summarizeTender } from '@/lib/ai/client';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminSessionCookie = request.cookies.get('admin_session')?.value;

  if (!adminPassword || adminSessionCookie !== adminPassword) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { rawId, tenderId } = await request.json();
    if (!rawId || !tenderId) {
      return NextResponse.json({ error: 'Missing parameters rawId or tenderId' }, { status: 400 });
    }

    const supabase = getSupabaseServiceRole();

    // Fetch raw tender
    const { data: rawTender, error: rawError } = await supabase
      .from('tenders_raw')
      .select('*')
      .eq('id', rawId)
      .single();

    if (rawError || !rawTender) {
      return NextResponse.json({ error: 'Raw tender data not found' }, { status: 404 });
    }

    // Call summarizeTender
    const result = await summarizeTender(rawTender.title, rawTender.raw_text || rawTender.title);

    if (result.success && result.data) {
      const aiData = result.data;
      
      // Update the tender table with the successful results
      const { error: updateError } = await supabase
        .from('tenders')
        .update({
          summary: aiData.plain_language_summary,
          work_category: aiData.work_category,
          value_bucket: aiData.value_bucket,
          eligibility_hints: aiData.eligibility_hints,
          ai_status: 'ok',
        })
        .eq('id', tenderId);

      if (updateError) throw updateError;

      return NextResponse.json({ success: true });
    } else {
      // Reprocessing failed. Update tenders row to failed with error message.
      await supabase
        .from('tenders')
        .update({
          summary: `Failed to reprocess: ${result.error || 'Unknown parsing failure'}`,
          ai_status: 'failed',
        })
        .eq('id', tenderId);

      return NextResponse.json({ 
        success: false, 
        error: result.error || 'Parsing failure on reprocess' 
      });
    }
  } catch (error: any) {
    console.error('Reprocess route error:', error);
    return NextResponse.json({ error: error.message || String(error) }, { status: 500 });
  }
}
