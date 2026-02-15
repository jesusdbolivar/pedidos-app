-- Migration: Add business_id to notification_settings and allow multiple rows per tenant
BEGIN;

-- 1) Add nullable business_id column referencing businesses
ALTER TABLE public.notification_settings
  ADD COLUMN IF NOT EXISTS business_id UUID REFERENCES public.businesses(id) ON DELETE CASCADE;

-- 2) Drop UNIQUE constraint on tenant_id so multiple settings per tenant (one per business) are allowed
ALTER TABLE public.notification_settings
  DROP CONSTRAINT IF EXISTS notification_settings_tenant_id_key;

-- 3) Add indexes to speed lookups by business_id and tenant_id
CREATE INDEX IF NOT EXISTS idx_notification_settings_business_id ON public.notification_settings(business_id);
CREATE INDEX IF NOT EXISTS idx_notification_settings_tenant_id ON public.notification_settings(tenant_id);

-- 4) Optional: Do not automatically backfill per-business rows here. Keep existing tenant-level rows as fallbacks.

COMMIT;
