-- Migration: create web_push_subscriptions table

CREATE TABLE IF NOT EXISTS web_push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id text NOT NULL,
  endpoint text NOT NULL,
  keys jsonb NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Add an index for business_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_web_push_subscriptions_business_id ON web_push_subscriptions (business_id);

-- Optional: unique constraint on endpoint to avoid duplicates
CREATE UNIQUE INDEX IF NOT EXISTS idx_web_push_subscriptions_endpoint_unique ON web_push_subscriptions ((endpoint));
