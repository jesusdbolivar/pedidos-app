-- Add form status fields to form_templates
-- status: manual state (open, busy, closed)
-- auto_close_by_schedule: whether to auto-close based on schedule
-- available_days: days of the week the form accepts orders

ALTER TABLE form_templates
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'busy', 'closed')),
  ADD COLUMN IF NOT EXISTS auto_close_by_schedule boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS available_days text[] NOT NULL DEFAULT ARRAY['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];

-- Add comment for documentation
COMMENT ON COLUMN form_templates.status IS 'Manual form state: open, busy, or closed';
COMMENT ON COLUMN form_templates.auto_close_by_schedule IS 'When true, form auto-closes outside delivery schedule and available days';
COMMENT ON COLUMN form_templates.available_days IS 'Days of the week the form accepts orders (english lowercase)';
