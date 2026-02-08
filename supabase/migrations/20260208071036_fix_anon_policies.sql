-- Actualizar políticas para permitir acceso anónimo a formularios públicos

-- Form Templates: permitir a usuarios anónimos ver formularios activos
DROP POLICY IF EXISTS "Anyone can view active form templates by slug" ON form_templates;
CREATE POLICY "Anyone can view active form templates by slug"
ON form_templates FOR SELECT
TO anon, authenticated
USING (is_active = true AND deleted_at IS NULL);

-- Form Templates: recrear política para usuarios autenticados (evitar recursión)
DROP POLICY IF EXISTS "Users can view their active form templates" ON form_templates;
CREATE POLICY "Users can view their active form templates"
ON form_templates FOR SELECT
TO authenticated
USING (
  deleted_at IS NULL
  AND business_id IN (
    SELECT id FROM businesses 
    WHERE tenant_id = auth.uid() 
    AND deleted_at IS NULL
  )
);

-- Form Fields: permitir a usuarios anónimos ver todos los campos
DROP POLICY IF EXISTS "Anyone can view form fields of active forms" ON form_fields;
CREATE POLICY "Anyone can view form fields of active forms"
ON form_fields FOR SELECT
TO anon, authenticated
USING (true);

-- Products: permitir a usuarios anónimos ver productos activos
DROP POLICY IF EXISTS "Anyone can view active products" ON products;
CREATE POLICY "Anyone can view active products"
ON products FOR SELECT
TO anon, authenticated
USING (is_active = true AND deleted_at IS NULL);
