-- 1. company_profiles Table
CREATE TABLE IF NOT EXISTS company_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    state TEXT NOT NULL,
    years_operating INTEGER NOT NULL,
    turnover_fy1 NUMERIC NOT NULL,
    turnover_fy2 NUMERIC NOT NULL,
    turnover_fy3 NUMERIC NOT NULL,
    net_worth NUMERIC,
    work_categories JSONB DEFAULT '[]'::jsonb NOT NULL,
    max_project_value NUMERIC NOT NULL,
    team_size INTEGER NOT NULL,
    states_serviceable JSONB DEFAULT '[]'::jsonb NOT NULL,
    certifications JSONB DEFAULT '{}'::jsonb NOT NULL,
    past_projects JSONB DEFAULT '[]'::jsonb NOT NULL,
    completeness_pct INTEGER DEFAULT 0 NOT NULL,
    profile_version INTEGER DEFAULT 1 NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT company_profiles_user_id_key UNIQUE (user_id)
);

-- 2. fit_scores Table
CREATE TABLE IF NOT EXISTS fit_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    tender_id UUID NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
    score INTEGER NOT NULL,
    verdict TEXT NOT NULL, -- 'Strong fit'|'Likely eligible'|'Borderline'|'Not eligible'
    reasons_for JSONB DEFAULT '[]'::jsonb NOT NULL,
    reasons_against JSONB DEFAULT '[]'::jsonb NOT NULL,
    missing_info JSONB DEFAULT '[]'::jsonb NOT NULL,
    confidence TEXT NOT NULL, -- 'high'|'medium'|'low'
    profile_version INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT unique_user_tender_version UNIQUE (user_id, tender_id, profile_version)
);

-- 3. checklists Table
CREATE TABLE IF NOT EXISTS checklists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    tender_id UUID NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
    items JSONB DEFAULT '[]'::jsonb NOT NULL, -- [{name, why, typically_sourced_from}] + forms_to_fill + financial_instruments
    red_flags JSONB DEFAULT '[]'::jsonb NOT NULL,
    timeline JSONB DEFAULT '[]'::jsonb NOT NULL, -- [{task, days_before_deadline}]
    progress JSONB DEFAULT '[]'::jsonb NOT NULL, -- array of checked items ids (strings)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT unique_user_tender_checklist UNIQUE (user_id, tender_id)
);

-- 4. usage_counters Table
CREATE TABLE IF NOT EXISTS usage_counters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    month TEXT NOT NULL, -- 'YYYY-MM'
    fit_scores_used INTEGER DEFAULT 0 NOT NULL,
    checklists_used INTEGER DEFAULT 0 NOT NULL,
    CONSTRAINT unique_user_month UNIQUE (user_id, month)
);

-- Indices for performance
CREATE INDEX IF NOT EXISTS idx_company_profiles_user_id ON company_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_fit_scores_user_id ON fit_scores(user_id);
CREATE INDEX IF NOT EXISTS idx_fit_scores_tender_id ON fit_scores(tender_id);
CREATE INDEX IF NOT EXISTS idx_fit_scores_user_tender_version ON fit_scores(user_id, tender_id, profile_version);
CREATE INDEX IF NOT EXISTS idx_checklists_user_id ON checklists(user_id);
CREATE INDEX IF NOT EXISTS idx_checklists_tender_id ON checklists(tender_id);
CREATE INDEX IF NOT EXISTS idx_usage_counters_user_month ON usage_counters(user_id, month);

-- Enable RLS
ALTER TABLE company_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE fit_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_counters ENABLE ROW LEVEL SECURITY;

-- Policies for company_profiles (Select/Insert/Update for Owner)
CREATE POLICY select_company_profiles ON company_profiles
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY insert_company_profiles ON company_profiles
    FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY update_company_profiles ON company_profiles
    FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- Policies for fit_scores (Select for Owner, Insert/Update via Service Role)
CREATE POLICY select_fit_scores ON fit_scores
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Policies for checklists (Select/Insert/Update for Owner)
CREATE POLICY select_checklists ON checklists
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY insert_checklists ON checklists
    FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY update_checklists ON checklists
    FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- Policies for usage_counters (Select for Owner, updates via Service Role)
CREATE POLICY select_usage_counters ON usage_counters
    FOR SELECT TO authenticated USING (auth.uid() = user_id);
