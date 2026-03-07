-- Add promo_image_urls array field to form_templates

alter table public.form_templates
  add column if not exists promo_image_urls text[];

-- ensure default empty array
alter table public.form_templates
  alter column promo_image_urls set default '{}'::text[];
