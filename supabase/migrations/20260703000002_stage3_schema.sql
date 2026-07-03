-- 1. subscriptions Table
CREATE TABLE IF NOT EXISTS subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
    razorpay_subscription_id TEXT UNIQUE,
    plan TEXT NOT NULL CHECK (plan IN ('free', 'pro', 'team')),
    status TEXT NOT NULL CHECK (status IN ('active', 'grace', 'halted', 'cancelled')),
    current_period_end TIMESTAMP WITH TIME ZONE,
    seats INTEGER DEFAULT 1 NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. digest_log Table
CREATE TABLE IF NOT EXISTS digest_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    digest_date TEXT NOT NULL, -- 'YYYY-MM-DD' or tender_id for priority alerts
    tender_ids JSONB DEFAULT '[]'::jsonb NOT NULL,
    channel TEXT NOT NULL, -- 'whatsapp' | 'email' | 'whatsapp_priority'
    status TEXT NOT NULL CHECK (status IN ('sent', 'failed', 'skipped_no_matches')),
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT unique_user_digest UNIQUE (user_id, digest_date, channel)
);

-- 3. user_settings Table
CREATE TABLE IF NOT EXISTS user_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
    whatsapp_number TEXT,
    whatsapp_opt_in BOOLEAN DEFAULT FALSE NOT NULL,
    priority_alerts_opt_in BOOLEAN DEFAULT FALSE NOT NULL
);

-- Indices for performance
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_digest_log_user_id ON digest_log(user_id);
CREATE INDEX IF NOT EXISTS idx_digest_log_user_date_channel ON digest_log(user_id, digest_date, channel);
CREATE INDEX IF NOT EXISTS idx_user_settings_user_id ON user_settings(user_id);

-- Enable RLS
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE digest_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;

-- Policies for subscriptions (Select for Owner, Insert/Update via Service Role)
CREATE POLICY select_subscriptions ON subscriptions
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Policies for digest_log (Select for Owner, Insert/Update via Service Role/cron)
CREATE POLICY select_digest_log ON digest_log
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Policies for user_settings (Select/Insert/Update for Owner)
CREATE POLICY select_user_settings ON user_settings
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY insert_user_settings ON user_settings
    FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY update_user_settings ON user_settings
    FOR UPDATE TO authenticated USING (auth.uid() = user_id);
