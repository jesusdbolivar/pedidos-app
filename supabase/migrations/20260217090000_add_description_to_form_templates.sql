-- Add description column to form_templates
ALTER TABLE public.form_templates
ADD COLUMN IF NOT EXISTS description text;

-- Backfill: set to NULL for existing rows (no-op but explicit)
UPDATE public.form_templates SET description = NULL WHERE description IS NULL;
