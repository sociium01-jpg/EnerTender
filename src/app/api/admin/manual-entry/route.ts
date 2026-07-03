import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceRole } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminSessionCookie = request.cookies.get('admin_session')?.value;

  if (!adminPassword || adminSessionCookie !== adminPassword) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { title, authority, deadline, rawText, docUrl } = await request.json();
    
    if (!title || !rawText) {
      return NextResponse.json(
        { error: 'Tender Title and Raw Description/Text are required.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServiceRole();
    const sourceTenderId = `MANUAL-INGEST-${Date.now()}`;

    const { data, error } = await supabase
      .from('tenders_raw')
      .insert({
        source: 'manual',
        source_tender_id: sourceTenderId,
        title,
        authority: authority || 'Manual Entry',
        publish_date: new Date().toISOString(),
        deadline: deadline ? new Date(deadline).toISOString() : null,
        doc_url: docUrl || null,
        raw_text: rawText,
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error('Manual entry route error:', error);
    return NextResponse.json(
      { error: error.message || String(error) },
      { status: 500 }
    );
  }
}
