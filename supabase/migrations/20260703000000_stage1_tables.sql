-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. tenders_raw Table
CREATE TABLE IF NOT EXISTS tenders_raw (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source TEXT NOT NULL,
    source_tender_id TEXT NOT NULL,
    title TEXT NOT NULL,
    authority TEXT,
    publish_date TIMESTAMP WITH TIME ZONE,
    deadline TIMESTAMP WITH TIME ZONE,
    emd_amount NUMERIC,
    estimated_value_text TEXT,
    doc_url TEXT,
    source_url TEXT,
    raw_text TEXT,
    scraped_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT tenders_raw_source_source_tender_id_key UNIQUE (source, source_tender_id)
);

-- 2. tenders Table
CREATE TABLE IF NOT EXISTS tenders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    raw_id UUID NOT NULL REFERENCES tenders_raw(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    authority TEXT,
    publish_date TIMESTAMP WITH TIME ZONE,
    deadline TIMESTAMP WITH TIME ZONE,
    summary TEXT NOT NULL,
    work_category TEXT NOT NULL, -- 'Solar EPC'|'Transmission'|'O&M'|'Supply — Equipment'|'Metering'|'Civil'|'Other'
    value_bucket TEXT NOT NULL, -- '<50L'|'50L-1Cr'|'1-5Cr'|'5-25Cr'|'25Cr+'|'Not specified'
    eligibility_hints JSONB DEFAULT '[]'::jsonb NOT NULL, -- JSON array of strings
    deadline_urgency TEXT NOT NULL, -- 'red'|'amber'|'green'
    ai_status TEXT NOT NULL DEFAULT 'pending', -- 'ok'|'failed'|'pending'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. scraper_runs Table
CREATE TABLE IF NOT EXISTS scraper_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source TEXT NOT NULL,
    ran_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    tenders_found INTEGER DEFAULT 0 NOT NULL,
    new_tenders INTEGER DEFAULT 0 NOT NULL,
    status TEXT NOT NULL, -- 'success'|'failed'|'blocked'
    error_text TEXT
);

-- 4. ai_usage Table
CREATE TABLE IF NOT EXISTS ai_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    model TEXT NOT NULL,
    purpose TEXT NOT NULL,
    tokens_in INTEGER DEFAULT 0 NOT NULL,
    tokens_out INTEGER DEFAULT 0 NOT NULL,
    est_cost_inr NUMERIC DEFAULT 0.0 NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. bookmarks Table
CREATE TABLE IF NOT EXISTS bookmarks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    tender_id UUID NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT bookmarks_user_id_tender_id_key UNIQUE (user_id, tender_id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_tenders_raw_source ON tenders_raw(source);
CREATE INDEX IF NOT EXISTS idx_tenders_raw_scraped_at ON tenders_raw(scraped_at DESC);
CREATE INDEX IF NOT EXISTS idx_tenders_raw_source_tender_id ON tenders_raw(source, source_tender_id);

CREATE INDEX IF NOT EXISTS idx_tenders_raw_id ON tenders(raw_id);
CREATE INDEX IF NOT EXISTS idx_tenders_publish_date ON tenders(publish_date DESC);
CREATE INDEX IF NOT EXISTS idx_tenders_deadline ON tenders(deadline);
CREATE INDEX IF NOT EXISTS idx_tenders_work_category ON tenders(work_category);
CREATE INDEX IF NOT EXISTS idx_tenders_value_bucket ON tenders(value_bucket);
CREATE INDEX IF NOT EXISTS idx_tenders_ai_status ON tenders(ai_status);

CREATE INDEX IF NOT EXISTS idx_scraper_runs_source ON scraper_runs(source);
CREATE INDEX IF NOT EXISTS idx_scraper_runs_ran_at ON scraper_runs(ran_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookmarks_user_id ON bookmarks(user_id);
CREATE INDEX IF NOT EXISTS idx_bookmarks_tender_id ON bookmarks(tender_id);

-- Enable Row Level Security (RLS)
ALTER TABLE tenders_raw ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenders ENABLE ROW LEVEL SECURITY;
ALTER TABLE scraper_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookmarks ENABLE ROW LEVEL SECURITY;

-- Policies for tenders_raw (Authenticated users can select, Admin / Service role writes)
CREATE POLICY select_tenders_raw ON tenders_raw
    FOR SELECT
    TO authenticated
    USING (true);

-- Policies for tenders (Authenticated users can select)
CREATE POLICY select_tenders ON tenders
    FOR SELECT
    TO authenticated
    USING (true);

-- Policies for scraper_runs (Admin only - let's make it read-only for authenticated, write-only via service-role)
CREATE POLICY select_scraper_runs ON scraper_runs
    FOR SELECT
    TO authenticated
    USING (true);

-- Policies for ai_usage (Admin only - read-only for authenticated, write-only via service-role)
CREATE POLICY select_ai_usage ON ai_usage
    FOR SELECT
    TO authenticated
    USING (true);

-- Policies for bookmarks (User owns rows - select, insert, delete)
CREATE POLICY select_bookmarks ON bookmarks
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY insert_bookmarks ON bookmarks
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY delete_bookmarks ON bookmarks
    FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);
