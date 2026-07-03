import * as cheerio from 'cheerio';
import { RawTenderInput, Scraper } from './types';

export class SeciScraper implements Scraper {
  async scrape(): Promise<RawTenderInput[]> {
    const url = 'https://www.seci.co.in/page/tender-notification';
    
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        },
        next: { revalidate: 0 } // Bypass Next.js cache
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

      // SECI pages have a main table container. We search for table rows.
      // Typical structure has a table under the page content.
      $('table tr').each((index, element) => {
        // Skip header row
        if (index === 0) return;

        const cols = $(element).find('td');
        if (cols.length < 3) return;

        // Extract values defensively
        const tenderId = $(cols[0]).text().trim() || `SECI-MOCK-${Date.now()}-${index}`;
        const title = $(cols[1]).text().trim();
        const docLinkEl = $(cols[1]).find('a').first();
        const docUrl = docLinkEl.attr('href') 
          ? new URL(docLinkEl.attr('href')!, url).toString() 
          : null;
        
        const dateText = $(cols[2]).text().trim(); // E.g. "Publish Date: 2026-07-01 \n Submission Deadline: 2026-08-01"
        
        if (!title) return;

        // Parse dates defensively
        let publishDate: string | null = null;
        let deadline: string | null = null;
        
        // Simple regex matching for dates
        const dateMatches = dateText.match(/(\d{4}-\d{2}-\d{2})|(\d{2}\/\d{2}\/\d{4})/g);
        if (dateMatches) {
          if (dateMatches[0]) publishDate = new Date(dateMatches[0]).toISOString();
          if (dateMatches[1]) deadline = new Date(dateMatches[1]).toISOString();
        }

        // Default fallback dates if not found
        if (!publishDate) publishDate = new Date().toISOString();
        if (!deadline) {
          const defaultDeadline = new Date();
          defaultDeadline.setDate(defaultDeadline.getDate() + 30);
          deadline = defaultDeadline.toISOString();
        }

        tenders.push({
          source: 'seci',
          source_tender_id: tenderId,
          title: title,
          authority: 'Solar Energy Corporation of India (SECI)',
          publish_date: publishDate,
          deadline: deadline,
          emd_amount: null, // Often inside description/document, default to null
          estimated_value_text: null,
          doc_url: docUrl,
          source_url: url,
          raw_text: `SECI Tender ID: ${tenderId}\nTitle: ${title}\nPublished: ${publishDate}\nDeadline: ${deadline}\nContent details page text here.`,
        });
      });

      return tenders;
    } catch (error: any) {
      if (error.message === 'blocked') {
        throw error;
      }
      // If network fails completely or some other error, check for 403-like indicators
      if (error.status === 403 || error.message?.includes('403') || error.message?.includes('Forbidden')) {
        throw new Error('blocked');
      }
      throw error;
    }
  }
}
