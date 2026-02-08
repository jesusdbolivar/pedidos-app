-- Agregar columna deleted_at a todas las tablas principales
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE products ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE form_templates ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

-- Crear índices para mejorar performance
CREATE INDEX IF NOT EXISTS idx_businesses_deleted_at ON businesses(deleted_at);
CREATE INDEX IF NOT EXISTS idx_products_deleted_at ON products(deleted_at);
CREATE INDEX IF NOT EXISTS idx_form_templates_deleted_at ON form_templates(deleted_at);
CREATE INDEX IF NOT EXISTS idx_orders_deleted_at ON orders(deleted_at);
CREATE INDEX IF NOT EXISTS idx_customers_deleted_at ON customers(deleted_at);

-- Actualizar políticas RLS para excluir registros eliminados

-- Businesses
DROP POLICY IF EXISTS "Users can view their own businesses" ON businesses;
CREATE POLICY "Users can view their active businesses"
  ON businesses FOR SELECT
  USING (tenant_id = auth.uid() AND deleted_at IS NULL);

-- Products
DROP POLICY IF EXISTS "Users can view their own products" ON products;
CREATE POLICY "Users can view their active products"
  ON products FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM businesses 
      WHERE businesses.id = products.business_id 
      AND businesses.tenant_id = auth.uid()
      AND businesses.deleted_at IS NULL
    )
    AND products.deleted_at IS NULL
  );

-- Form Templates
DROP POLICY IF EXISTS "Users can view their own form templates" ON form_templates;
CREATE POLICY "Users can view their active form templates"
  ON form_templates FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM businesses 
      WHERE businesses.id = form_templates.business_id 
      AND businesses.tenant_id = auth.uid()
      AND businesses.deleted_at IS NULL
    )
    AND form_templates.deleted_at IS NULL
  );

-- Orders (mantener visibles aunque estén eliminados para histórico)
-- No modificamos la política de orders para permitir ver histórico

-- Customers
DROP POLICY IF EXISTS "Users can view their own customers" ON customers;
CREATE POLICY "Users can view their active customers"
  ON customers FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM businesses 
      WHERE businesses.id = customers.business_id 
      AND businesses.tenant_id = auth.uid()
      AND businesses.deleted_at IS NULL
    )
    AND customers.deleted_at IS NULL
  );
