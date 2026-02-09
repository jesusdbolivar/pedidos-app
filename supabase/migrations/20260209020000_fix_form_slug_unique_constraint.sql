-- Eliminar la restricción UNIQUE global del slug
ALTER TABLE public.form_templates DROP CONSTRAINT IF EXISTS form_templates_slug_key;

-- Crear una restricción UNIQUE compuesta (business_id + slug)
-- Esto permite que diferentes negocios tengan el mismo slug, pero no dentro del mismo negocio
ALTER TABLE public.form_templates 
  ADD CONSTRAINT form_templates_business_slug_key 
  UNIQUE (business_id, slug);

-- Actualizar el índice para optimizar búsquedas por business_id + slug
DROP INDEX IF EXISTS idx_form_templates_slug;
CREATE INDEX idx_form_templates_business_slug ON public.form_templates(business_id, slug);
