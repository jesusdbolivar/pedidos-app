-- WARNING: This migration will DROP the legacy `available_days` column.
-- Make a DB backup before applying in staging/production.

BEGIN;

ALTER TABLE IF EXISTS form_templates
  ADD COLUMN IF NOT EXISTS delivery_time_by_day jsonb DEFAULT NULL;

COMMENT ON COLUMN form_templates.delivery_time_by_day IS 'JSON object mapping weekday keys to array of time slots, e.g. {"monday":[{"start":"08:00","end":"12:00"}],...}';

-- Destructive: remove legacy columns. Intentionally NOT migrating existing data.
ALTER TABLE IF EXISTS form_templates
  DROP COLUMN IF EXISTS available_days,
  DROP COLUMN IF EXISTS delivery_time_slots;

COMMIT;
