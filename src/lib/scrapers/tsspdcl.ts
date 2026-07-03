import * as cheerio from 'cheerio';
import { RawTenderInput, Scraper } from './types';

export class TsspdclScraper implements Scraper {
  async scrape(): Promise<RawTenderInput[]> {
    const url = 'https://www.tssouthernpower.com/tenders';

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

      // Parse TSSPDCL tenders table
      $('table tr, .tender-row').each((index, element) => {
        if (index === 0) return; // Header row

        const cols = $(element).find('td');
        if (cols.length < 3) return;

        const tenderId = $(cols[0]).text().trim() || `TSSPDCL-MOCK-${Date.now()}-${index}`;
        const title = $(cols[1]).text().trim();
        const docLinkEl = $(cols[1]).find('a').first();
        const docUrl = docLinkEl.attr('href')
          ? new URL(docLinkEl.attr('href')!, url).toString()
          : null;
        
        const dateText = $(cols[2]).text().trim(); // E.g. "Closing Date: 12-07-2026"

        if (!title) return;

        // Parse dates defensively
        let publishDate = new Date().toISOString(); // Default to now
        let deadline: string | null = null;

        const dateMatch = dateText.match(/(\d{2}-\d{2}-\d{4})|(\d{2}\/\d{2}\/\d{4})/);
        if (dateMatch && dateMatch[0]) {
          const dateStr = dateMatch[0];
          try {
            const parts = dateStr.includes('-') ? dateStr.split('-') : dateStr.split('/');
            // Expecting DD-MM-YYYY
            deadline = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`).toISOString();
          } catch (_) {}
        }

        if (!deadline) {
          const defaultDeadline = new Date();
          defaultDeadline.setDate(defaultDeadline.getDate() + 15);
          deadline = defaultDeadline.toISOString();
        }

        tenders.push({
          source: 'tsspdcl',
          source_tender_id: tenderId,
          title: title,
          authority: 'Telangana State Southern Power Distribution Company (TSSPDCL)',
          publish_date: publishDate,
          deadline: deadline,
          emd_amount: null,
          estimated_value_text: null,
          doc_url: docUrl,
          source_url: url,
          raw_text: `TSSPDCL Specification No: ${tenderId}\nTitle: ${title}\nAuthority: TSSPDCL\nClosing Date: ${deadline}`,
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
