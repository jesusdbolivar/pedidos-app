-- Migration: add tenant_id to web_push_subscriptions

ALTER TABLE IF EXISTS web_push_subscriptions
  ADD COLUMN IF NOT EXISTS tenant_id text;

-- Index for faster lookups by tenant
CREATE INDEX IF NOT EXISTS idx_web_push_subscriptions_tenant_id ON web_push_subscriptions (tenant_id);
