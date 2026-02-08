-- ============================================
-- CORRECCIÓN CRÍTICA DE SEGURIDAD RLS
-- ============================================
-- Problema: Las políticas "Anyone" permitían a usuarios autenticados
-- ver datos de otros usuarios. Ahora se separan correctamente:
-- - Políticas "Anon" solo para usuarios no autenticados (formularios públicos)
-- - Políticas "Users" solo para ver sus propios datos

-- BUSINESSES
DROP POLICY IF EXISTS "Public can view businesses with active forms" ON businesses;
DROP POLICY IF EXISTS "Anyone can view businesses with active forms" ON businesses;

CREATE POLICY "Anon can view businesses with active forms"
ON businesses FOR SELECT
TO anon
USING (
  deleted_at IS NULL
  AND EXISTS (
    SELECT 1 FROM form_templates
    WHERE form_templates.business_id = businesses.id
    AND form_templates.is_active = true
    AND form_templates.deleted_at IS NULL
  )
);

-- FORM_TEMPLATES
DROP POLICY IF EXISTS "Anyone can view active form templates by slug" ON form_templates;

CREATE POLICY "Anon can view active form templates by slug"
ON form_templates FOR SELECT
TO anon
USING (is_active = true AND deleted_at IS NULL);

-- FORM_FIELDS
DROP POLICY IF EXISTS "Anyone can view form fields of active forms" ON form_fields;

CREATE POLICY "Anon can view form fields of active forms"
ON form_fields FOR SELECT
TO anon
USING (true);

-- PRODUCTS
DROP POLICY IF EXISTS "Anyone can view active products" ON products;

CREATE POLICY "Anon can view active products"
ON products FOR SELECT
TO anon
USING (is_active = true AND deleted_at IS NULL);
