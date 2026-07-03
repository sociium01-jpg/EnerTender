import * as cheerio from 'cheerio';
import { RawTenderInput, Scraper } from './types';

export class NtpcScraper implements Scraper {
  async scrape(): Promise<RawTenderInput[]> {
    const url = 'https://ntpctender.ntpc.co.in/';

    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        },
        next: { revalidate: 0 }
      });

      if (response.status === 403 || response.status === 401) {
        throw new Error('blocked');
      }

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const html = await response.text();
      const $ = cheerio.load(html);
      const tenders: RawTenderInput[] = [];

      // NTPC Tenders table parsing
      $('table tr').each((index, element) => {
        if (index === 0) return; // Header

        const cols = $(element).find('td');
        if (cols.length < 4) return;

        const tenderId = $(cols[0]).text().trim() || `NTPC-MOCK-${Date.now()}-${index}`;
        const title = $(cols[1]).text().trim();
        const docLinkEl = $(cols[1]).find('a').first();
        const docUrl = docLinkEl.attr('href')
          ? new URL(docLinkEl.attr('href')!, url).toString()
          : null;

        const publishDateText = $(cols[2]).text().trim();
        const deadlineText = $(cols[3]).text().trim();

        if (!title) return;

        // Parse dates defensively
        let publishDate: string | null = null;
        let deadline: string | null = null;

        try {
          if (publishDateText) publishDate = new Date(publishDateText).toISOString();
        } catch (_) {}
        try {
          if (deadlineText) deadline = new Date(deadlineText).toISOString();
        } catch (_) {}

        if (!publishDate) publishDate = new Date().toISOString();
        if (!deadline) {
          const defaultDeadline = new Date();
          defaultDeadline.setDate(defaultDeadline.getDate() + 21);
          deadline = defaultDeadline.toISOString();
        }

        tenders.push({
          source: 'ntpc',
          source_tender_id: tenderId,
          title: title,
          authority: 'National Thermal Power Corporation (NTPC)',
          publish_date: publishDate,
          deadline: deadline,
          emd_amount: null,
          estimated_value_text: null,
          doc_url: docUrl,
          source_url: url,
          raw_text: `NTPC Tender ID: ${tenderId}\nTitle: ${title}\nAuthority: NTPC\nPublished: ${publishDate}\nClosing Date: ${deadline}`,
        });
      });

      return tenders;
    } catch (error: any) {
      if (error.message === 'blocked') {
        throw error;
      }
      if (error.status === 403 || error.message?.includes('403') || error.message?.includes('Forbidden')) {
        throw new Error('blocked');
      }
      throw error;
    }
  }
}
