-- Permitir acceso público a negocios con formularios activos
DROP POLICY IF EXISTS "Public can view businesses with active forms" ON businesses;

CREATE POLICY "Public can view businesses with active forms"
ON businesses FOR SELECT
TO anon, authenticated
USING (
  deleted_at IS NULL
  AND EXISTS (
    SELECT 1 FROM form_templates
    WHERE form_templates.business_id = businesses.id
    AND form_templates.is_active = true
    AND form_templates.deleted_at IS NULL
  )
);
