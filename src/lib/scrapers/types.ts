export interface RawTenderInput {
  source: string;
  source_tender_id: string;
  title: string;
  authority: string | null;
  publish_date: string | null; // ISO Date string or null
  deadline: string | null;     // ISO Date string or null
  emd_amount: number | null;
  estimated_value_text: string | null;
  doc_url: string | null;
  source_url: string | null;
  raw_text: string;
}

export interface Scraper {
  scrape(): Promise<RawTenderInput[]>;
}
