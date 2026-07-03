import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceRole } from '@/lib/supabase';
import { SeciScraper } from '@/lib/scrapers/seci';
import { GemScraper } from '@/lib/scrapers/gem';
import { NtpcScraper } from '@/lib/scrapers/ntpc';
import { TsspdclScraper } from '@/lib/scrapers/tsspdcl';
import { Scraper } from '@/lib/scrapers/types';

// Disable static rendering for cron routes
export const dynamic = 'force-dynamic';

function getScraper(source: string): Scraper | null {
  switch (source.toLowerCase()) {
    case 'seci':
      return new SeciScraper();
    case 'gem':
      return new GemScraper();
    case 'ntpc':
      return new NtpcScraper();
    case 'tsspdcl':
      return new TsspdclScraper();
    default:
      return null;
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ source: string }> }
) {
  const { source } = await params;
  const authHeader = request.headers.get('authorization');
  const cronSecretHeader = request.headers.get('x-cron-secret');
  const adminPasswordHeader = request.headers.get('x-admin-password');
  
  // Retrieve token from Authorization Bearer header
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

  const scraper = getScraper(source);
  if (!scraper) {
    return NextResponse.json({ error: `Unknown source: ${source}` }, { status: 400 });
  }

  const supabase = getSupabaseServiceRole();
  const ranAt = new Date().toISOString();

  try {
    const scrapedTenders = await scraper.scrape();
    let newTendersCount = 0;

    for (const tender of scrapedTenders) {
      // Idempotency: Check if this tender has already been scraped
      const { data: existing, error: checkError } = await supabase
        .from('tenders_raw')
        .select('id')
        .eq('source', tender.source)
        .eq('source_tender_id', tender.source_tender_id)
        .maybeSingle();

      if (checkError) {
        console.error(`Error checking existing tender:`, checkError);
        continue;
      }

      if (!existing) {
        const { error: insertError } = await supabase
          .from('tenders_raw')
          .insert({
            source: tender.source,
            source_tender_id: tender.source_tender_id,
            title: tender.title,
            authority: tender.authority,
            publish_date: tender.publish_date,
            deadline: tender.deadline,
            emd_amount: tender.emd_amount,
            estimated_value_text: tender.estimated_value_text,
            doc_url: tender.doc_url,
            source_url: tender.source_url,
            raw_text: tender.raw_text,
          });

        if (insertError) {
          console.error(`Failed to insert raw tender:`, insertError);
        } else {
          newTendersCount++;
        }
      }
    }

    // Log successful scraper run
    await supabase.from('scraper_runs').insert({
      source,
      ran_at: ranAt,
      tenders_found: scrapedTenders.length,
      new_tenders: newTendersCount,
      status: 'success',
    });

    return NextResponse.json({
      success: true,
      source,
      tenders_found: scrapedTenders.length,
      new_tenders: newTendersCount,
      status: 'success',
    });

  } catch (error: any) {
    const isBlocked = error.message === 'blocked';
    const status = isBlocked ? 'blocked' : 'failed';
    const errorText = isBlocked ? 'Request blocked by portal (403)' : error.message || String(error);

    console.error(`Scraper error for ${source}:`, error);

    // Log failed or blocked run
    await supabase.from('scraper_runs').insert({
      source,
      ran_at: ranAt,
      tenders_found: 0,
      new_tenders: 0,
      status,
      error_text: errorText,
    });

    return NextResponse.json({
      success: false,
      source,
      status,
      error: errorText,
    }, { status: isBlocked ? 403 : 500 });
  }
}
