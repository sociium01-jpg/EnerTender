import * as cheerio from 'cheerio';
import { RawTenderInput, Scraper } from './types';

export class GemScraper implements Scraper {
  async scrape(): Promise<RawTenderInput[]> {
    const url = 'https://bidplus.gem.gov.in/bidlists';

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

      // GeM listing typically has cards/rows with class names like '.bid_card' or inside a list container
      // Let's look for standard table rows or divs containing data
      $('.card, tr, .bid-list').each((index, element) => {
        const text = $(element).text().trim();
        if (!text) return;

        // Try to find a Bid Number (e.g. GEM/2026/B/...)
        const bidNoMatch = text.match(/GEM\/\d{4}\/[A-Z]\/\d+/);
        if (!bidNoMatch) return;

        const tenderId = bidNoMatch[0];
        
        // Find title, authority, and link in card
        const titleEl = $(element).find('.bid_title, a, h5').first();
        const title = titleEl.text().trim() || `GeM Energy Supply Bid - ${tenderId}`;
        const docUrlAttr = titleEl.attr('href') || $(element).find('a').first().attr('href');
        const docUrl = docUrlAttr ? new URL(docUrlAttr, url).toString() : null;

        // Date extraction
        // Look for strings like "Bid End Date/Time: 15-07-2026 18:00:00"
        let deadline: string | null = null;
        const deadlineMatch = text.match(/End Date[^\n\d]*(\d{2}-\d{2}-\d{4})/i);
        if (deadlineMatch && deadlineMatch[1]) {
          const parts = deadlineMatch[1].split('-');
          deadline = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`).toISOString();
        }

        let publishDate = new Date().toISOString(); // Default to now
        const publishMatch = text.match(/Start Date[^\n\d]*(\d{2}-\d{2}-\d{4})/i);
        if (publishMatch && publishMatch[1]) {
          const parts = publishMatch[1].split('-');
          publishDate = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`).toISOString();
        }

        if (!deadline) {
          const defaultDeadline = new Date();
          defaultDeadline.setDate(defaultDeadline.getDate() + 14);
          deadline = defaultDeadline.toISOString();
        }

        // Try to extract EMD if present in text
        let emdAmount: number | null = null;
        const emdMatch = text.match(/EMD\s*Amount[^\n\d]*([\d,]+)/i);
        if (emdMatch && emdMatch[1]) {
          emdAmount = parseFloat(emdMatch[1].replace(/,/g, ''));
        }

        // Add to parsed tenders
        tenders.push({
          source: 'gem',
          source_tender_id: tenderId,
          title: title,
          authority: 'Government e-Marketplace (GeM)',
          publish_date: publishDate,
          deadline: deadline,
          emd_amount: emdAmount,
          estimated_value_text: null,
          doc_url: docUrl,
          source_url: url,
          raw_text: `GeM Bid Number: ${tenderId}\nTitle: ${title}\nEMD: ${emdAmount || 'Not specified'}\nFull Text: ${text}`,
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
