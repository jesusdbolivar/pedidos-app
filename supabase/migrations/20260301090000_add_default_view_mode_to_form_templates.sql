-- Add enum type `view_mode` and `default_view_mode` column to form_templates
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'view_mode') THEN
    CREATE TYPE view_mode AS ENUM ('grid','list');
  END IF;
END$$;

ALTER TABLE public.form_templates
ADD COLUMN IF NOT EXISTS default_view_mode view_mode NOT NULL DEFAULT 'grid';

-- Backfill existing rows (safe no-op if column already defaulted)
UPDATE public.form_templates SET default_view_mode = 'grid' WHERE default_view_mode IS NULL;
