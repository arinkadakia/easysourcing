-- ============================================================
-- Consulting Outreach Platform — Supabase Schema
-- Run this in the Supabase SQL editor to initialize the database
-- ============================================================

-- Club profile (singleton row per deployment)
CREATE TABLE club_profile (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    university TEXT NOT NULL,
    founding_year INT,
    description TEXT,
    team_size INT,
    team_composition TEXT,
    achievements TEXT,
    past_partnerships TEXT,
    voice_sample TEXT,
    tone_preferences TEXT[],
    phrases_to_avoid TEXT[],
    social_proof_snippets TEXT[],
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Past projects linked to club profile
CREATE TABLE past_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id UUID REFERENCES club_profile(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL,
    what_we_did TEXT NOT NULL,
    outcome TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Outreach campaigns
CREATE TABLE campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','paused','completed')),
    ask_description TEXT,
    target_industries TEXT[],
    target_company_size TEXT,
    what_we_offer TEXT,
    timeline TEXT,
    deliverables TEXT,
    auto_send BOOLEAN NOT NULL DEFAULT FALSE,
    auto_followup BOOLEAN NOT NULL DEFAULT FALSE,
    followup_delay_days INT NOT NULL DEFAULT 5,
    emails_per_day INT NOT NULL DEFAULT 20,
    discovery_status TEXT DEFAULT 'idle',
    discovery_progress JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Companies discovered for a campaign
CREATE TABLE companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    website TEXT,
    industry TEXT,
    size TEXT,
    location TEXT,
    description TEXT,
    recent_news TEXT,
    funding_stage TEXT,
    relevance_score FLOAT DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'discovered' CHECK (status IN ('discovered','contacted','replied','in_conversation','closed','cold')),
    apollo_id TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Contacts at each company
CREATE TABLE contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE,
    first_name TEXT NOT NULL,
    last_name TEXT,
    email TEXT,
    title TEXT,
    linkedin_url TEXT,
    seniority TEXT,
    department TEXT,
    source TEXT CHECK (source IN ('apollo','hunter','manual')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','queued','sent','opened','replied','bounced','opted_out')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Email drafts and sent emails
CREATE TABLE emails (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE,
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE,
    subject TEXT,
    body TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','queued','sent','opened','clicked','replied','bounced')),
    is_followup BOOLEAN NOT NULL DEFAULT FALSE,
    followup_number INT DEFAULT 0,
    sendgrid_message_id TEXT,
    scheduled_at TIMESTAMPTZ,
    sent_at TIMESTAMPTZ,
    opened_at TIMESTAMPTZ,
    replied_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Email thread tracking per contact
CREATE TABLE email_threads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE,
    campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE,
    reply_received BOOLEAN DEFAULT FALSE,
    meeting_booked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(contact_id, campaign_id)
);

-- Raw analytics event log
CREATE TABLE analytics_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type TEXT NOT NULL CHECK (event_type IN ('send','open','click','reply','bounce','unsubscribe')),
    campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE,
    email_id UUID REFERENCES emails(id) ON DELETE CASCADE,
    metadata JSONB DEFAULT '{}',
    occurred_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- Indexes for common query patterns
-- ============================================================
CREATE INDEX idx_companies_campaign ON companies(campaign_id);
CREATE INDEX idx_contacts_company ON contacts(company_id);
CREATE INDEX idx_contacts_campaign ON contacts(campaign_id);
CREATE INDEX idx_emails_contact ON emails(contact_id);
CREATE INDEX idx_emails_campaign ON emails(campaign_id);
CREATE INDEX idx_emails_status ON emails(status);
CREATE INDEX idx_analytics_campaign ON analytics_events(campaign_id);
CREATE INDEX idx_analytics_email ON analytics_events(email_id);
CREATE INDEX idx_analytics_type ON analytics_events(event_type);

-- ============================================================
-- updated_at triggers
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_club_profile_updated_at BEFORE UPDATE ON club_profile FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_campaigns_updated_at BEFORE UPDATE ON campaigns FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_companies_updated_at BEFORE UPDATE ON companies FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_contacts_updated_at BEFORE UPDATE ON contacts FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_emails_updated_at BEFORE UPDATE ON emails FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_email_threads_updated_at BEFORE UPDATE ON email_threads FOR EACH ROW EXECUTE FUNCTION update_updated_at();
