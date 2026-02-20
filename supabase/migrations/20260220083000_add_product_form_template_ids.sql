-- Add column to store product -> form associations
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS form_template_ids text[];

-- No default; null or empty array will mean "show on all forms" in app logic
