-- ============================================
-- ESQUEMA INICIAL DEL SISTEMA MULTITENANT
-- Sistema de Gestión de Pedidos SaaS
-- ============================================

-- Extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- TABLA: tenants (Organizaciones/Usuarios principales)
-- ============================================
CREATE TABLE IF NOT EXISTS public.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ============================================
-- TABLA: businesses (Negocios de cada tenant)
-- ============================================
CREATE TABLE IF NOT EXISTS public.businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ============================================
-- TABLA: products (Productos por negocio)
-- ============================================
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  price_normal DECIMAL(10, 2) NOT NULL,
  price_wholesale DECIMAL(10, 2),
  wholesale_min_quantity INTEGER,
  wholesale_min_quantity_specific INTEGER,
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ============================================
-- TABLA: form_templates (Formularios de pedidos)
-- ============================================
CREATE TYPE form_type AS ENUM ('normal', 'wholesale');

CREATE TABLE IF NOT EXISTS public.form_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type form_type DEFAULT 'normal' NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  -- Configuraciones de validación de fecha
  delivery_min_hours INTEGER DEFAULT 0 NOT NULL,
  delivery_time_slots JSONB DEFAULT '[]'::jsonb NOT NULL,
  -- Configuración para venta al por mayor
  wholesale_min_total_quantity INTEGER,
  -- Configuración de Google Drive
  gdrive_folder_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ============================================
-- TABLA: form_fields (Campos del formulario personalizado)
-- ============================================
CREATE TYPE field_type AS ENUM ('text', 'textarea', 'email', 'datetime-local', 'file');

CREATE TABLE IF NOT EXISTS public.form_fields (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  form_template_id UUID NOT NULL REFERENCES public.form_templates(id) ON DELETE CASCADE,
  section_name TEXT NOT NULL,
  field_type field_type NOT NULL,
  field_label TEXT NOT NULL,
  field_name TEXT NOT NULL,
  is_required BOOLEAN DEFAULT FALSE NOT NULL,
  order_index INTEGER NOT NULL,
  placeholder TEXT,
  validation_rules JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ============================================
-- TABLA: customers (Clientes de los usuarios)
-- ============================================
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  email TEXT,
  phone TEXT,
  custom_data JSONB DEFAULT '{}'::jsonb NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ============================================
-- TABLA: orders (Pedidos)
-- ============================================
CREATE TYPE order_status AS ENUM ('pending', 'confirmed', 'completed', 'cancelled');
CREATE TYPE order_type_enum AS ENUM ('normal', 'wholesale');

CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  form_template_id UUID NOT NULL REFERENCES public.form_templates(id) ON DELETE RESTRICT,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  order_number TEXT UNIQUE NOT NULL,
  delivery_date TIMESTAMP WITH TIME ZONE NOT NULL,
  total_amount DECIMAL(10, 2) NOT NULL,
  order_type order_type_enum DEFAULT 'normal' NOT NULL,
  form_data JSONB DEFAULT '{}'::jsonb NOT NULL,
  payment_proof_url TEXT,
  status order_status DEFAULT 'pending' NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ============================================
-- TABLA: order_items (Items de cada pedido)
-- ============================================
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price DECIMAL(10, 2) NOT NULL,
  subtotal DECIMAL(10, 2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ============================================
-- TABLA: notification_settings (Configuración de notificaciones)
-- ============================================
CREATE TABLE IF NOT EXISTS public.notification_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID UNIQUE NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  telegram_enabled BOOLEAN DEFAULT FALSE NOT NULL,
  telegram_bot_token TEXT,
  -- can store one or multiple chat IDs separated by commas (parsed by backend)
  telegram_chat_id TEXT,
  google_chat_enabled BOOLEAN DEFAULT FALSE NOT NULL,
  google_chat_webhook_url TEXT,
  email_enabled BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ============================================
-- TABLA: feature_flags (Administración de funcionalidades por tenant)
-- ============================================
CREATE TABLE IF NOT EXISTS public.feature_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID UNIQUE NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  feature_email_notifications BOOLEAN DEFAULT TRUE NOT NULL,
  feature_telegram_notifications BOOLEAN DEFAULT TRUE NOT NULL,
  feature_google_chat_notifications BOOLEAN DEFAULT TRUE NOT NULL,
  feature_wholesale_forms BOOLEAN DEFAULT TRUE NOT NULL,
  feature_gdrive_integration BOOLEAN DEFAULT TRUE NOT NULL,
  feature_custom_form_builder BOOLEAN DEFAULT TRUE NOT NULL,
  feature_multiple_businesses BOOLEAN DEFAULT TRUE NOT NULL,
  max_businesses INTEGER DEFAULT 5 NOT NULL,
  max_products_per_business INTEGER DEFAULT 100 NOT NULL,
  max_forms_per_business INTEGER DEFAULT 10 NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ============================================
-- TABLA: admin_users (Superadministradores)
-- ============================================
CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  is_super_admin BOOLEAN DEFAULT FALSE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ============================================
-- ÍNDICES PARA OPTIMIZACIÓN
-- ============================================
CREATE INDEX idx_businesses_tenant_id ON public.businesses(tenant_id);
CREATE INDEX idx_products_business_id ON public.products(business_id);
CREATE INDEX idx_products_is_active ON public.products(is_active);
CREATE INDEX idx_form_templates_business_id ON public.form_templates(business_id);
CREATE INDEX idx_form_templates_slug ON public.form_templates(slug);
CREATE INDEX idx_form_fields_form_template_id ON public.form_fields(form_template_id);
CREATE INDEX idx_customers_business_id ON public.customers(business_id);
CREATE INDEX idx_customers_email ON public.customers(email);
CREATE INDEX idx_orders_form_template_id ON public.orders(form_template_id);
CREATE INDEX idx_orders_customer_id ON public.orders(customer_id);
CREATE INDEX idx_orders_status ON public.orders(status);
CREATE INDEX idx_orders_order_number ON public.orders(order_number);
CREATE INDEX idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX idx_order_items_product_id ON public.order_items(product_id);

-- ============================================
-- FUNCIÓN: Actualizar updated_at automáticamente
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Aplicar trigger a todas las tablas con updated_at
CREATE TRIGGER update_tenants_updated_at
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_businesses_updated_at
  BEFORE UPDATE ON public.businesses
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_form_templates_updated_at
  BEFORE UPDATE ON public.form_templates
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_notification_settings_updated_at
  BEFORE UPDATE ON public.notification_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_feature_flags_updated_at
  BEFORE UPDATE ON public.feature_flags
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- FUNCIÓN: Generar número de pedido único
-- ============================================
CREATE OR REPLACE FUNCTION generate_order_number()
RETURNS TEXT AS $$
DECLARE
  new_number TEXT;
  exists_check BOOLEAN;
BEGIN
  LOOP
    -- Generar número: PED-YYYYMMDD-XXXX (donde XXXX es un número aleatorio)
    new_number := 'PED-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0');
    
    -- Verificar si existe
    SELECT EXISTS(SELECT 1 FROM public.orders WHERE order_number = new_number) INTO exists_check;
    
    -- Si no existe, salir del loop
    EXIT WHEN NOT exists_check;
  END LOOP;
  
  RETURN new_number;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- TRIGGER: Generar order_number automáticamente
-- ============================================
CREATE OR REPLACE FUNCTION set_order_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.order_number IS NULL OR NEW.order_number = '' THEN
    NEW.order_number := generate_order_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_orders_order_number
  BEFORE INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION set_order_number();

-- ============================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================

-- Habilitar RLS en todas las tablas
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- ============================================
-- POLÍTICAS RLS: tenants
-- ============================================
CREATE POLICY "Users can view their own tenant"
  ON public.tenants FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "Users can update their own tenant"
  ON public.tenants FOR UPDATE
  USING (id = auth.uid());

CREATE POLICY "Users can insert their own tenant"
  ON public.tenants FOR INSERT
  WITH CHECK (id = auth.uid());

-- ============================================
-- POLÍTICAS RLS: businesses
-- ============================================
CREATE POLICY "Users can view their own businesses"
  ON public.businesses FOR SELECT
  USING (tenant_id = auth.uid());

CREATE POLICY "Users can insert their own businesses"
  ON public.businesses FOR INSERT
  WITH CHECK (tenant_id = auth.uid());

CREATE POLICY "Users can update their own businesses"
  ON public.businesses FOR UPDATE
  USING (tenant_id = auth.uid());

CREATE POLICY "Users can delete their own businesses"
  ON public.businesses FOR DELETE
  USING (tenant_id = auth.uid());

-- ============================================
-- POLÍTICAS RLS: products
-- ============================================
CREATE POLICY "Users can view products of their businesses"
  ON public.products FOR SELECT
  USING (business_id IN (SELECT id FROM public.businesses WHERE tenant_id = auth.uid()));

CREATE POLICY "Users can insert products in their businesses"
  ON public.products FOR INSERT
  WITH CHECK (business_id IN (SELECT id FROM public.businesses WHERE tenant_id = auth.uid()));

CREATE POLICY "Users can update products in their businesses"
  ON public.products FOR UPDATE
  USING (business_id IN (SELECT id FROM public.businesses WHERE tenant_id = auth.uid()));

CREATE POLICY "Users can delete products in their businesses"
  ON public.products FOR DELETE
  USING (business_id IN (SELECT id FROM public.businesses WHERE tenant_id = auth.uid()));

-- Política pública para ver productos activos en formularios públicos
CREATE POLICY "Anyone can view active products"
  ON public.products FOR SELECT
  USING (is_active = TRUE);

-- ============================================
-- POLÍTICAS RLS: form_templates
-- ============================================
CREATE POLICY "Users can view their own form templates"
  ON public.form_templates FOR SELECT
  USING (business_id IN (SELECT id FROM public.businesses WHERE tenant_id = auth.uid()));

CREATE POLICY "Users can insert their own form templates"
  ON public.form_templates FOR INSERT
  WITH CHECK (business_id IN (SELECT id FROM public.businesses WHERE tenant_id = auth.uid()));

CREATE POLICY "Users can update their own form templates"
  ON public.form_templates FOR UPDATE
  USING (business_id IN (SELECT id FROM public.businesses WHERE tenant_id = auth.uid()));

CREATE POLICY "Users can delete their own form templates"
  ON public.form_templates FOR DELETE
  USING (business_id IN (SELECT id FROM public.businesses WHERE tenant_id = auth.uid()));

-- Política pública para acceder a formularios activos
CREATE POLICY "Anyone can view active form templates by slug"
  ON public.form_templates FOR SELECT
  USING (is_active = TRUE);

-- ============================================
-- POLÍTICAS RLS: form_fields
-- ============================================
CREATE POLICY "Users can view their own form fields"
  ON public.form_fields FOR SELECT
  USING (form_template_id IN (
    SELECT id FROM public.form_templates WHERE business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  ));

CREATE POLICY "Users can insert their own form fields"
  ON public.form_fields FOR INSERT
  WITH CHECK (form_template_id IN (
    SELECT id FROM public.form_templates WHERE business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  ));

CREATE POLICY "Users can update their own form fields"
  ON public.form_fields FOR UPDATE
  USING (form_template_id IN (
    SELECT id FROM public.form_templates WHERE business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  ));

CREATE POLICY "Users can delete their own form fields"
  ON public.form_fields FOR DELETE
  USING (form_template_id IN (
    SELECT id FROM public.form_templates WHERE business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  ));

-- Política pública para ver campos de formularios activos
CREATE POLICY "Anyone can view form fields of active forms"
  ON public.form_fields FOR SELECT
  USING (form_template_id IN (SELECT id FROM public.form_templates WHERE is_active = TRUE));

-- ============================================
-- POLÍTICAS RLS: customers
-- ============================================
CREATE POLICY "Users can view their own customers"
  ON public.customers FOR SELECT
  USING (business_id IN (SELECT id FROM public.businesses WHERE tenant_id = auth.uid()));

CREATE POLICY "Users can insert customers"
  ON public.customers FOR INSERT
  WITH CHECK (business_id IN (SELECT id FROM public.businesses WHERE tenant_id = auth.uid()));

CREATE POLICY "Users can update their own customers"
  ON public.customers FOR UPDATE
  USING (business_id IN (SELECT id FROM public.businesses WHERE tenant_id = auth.uid()));

-- Política para permitir inserción pública de clientes (desde formularios)
CREATE POLICY "Anyone can insert customers"
  ON public.customers FOR INSERT
  WITH CHECK (TRUE);

-- ============================================
-- POLÍTICAS RLS: orders
-- ============================================
CREATE POLICY "Users can view their own orders"
  ON public.orders FOR SELECT
  USING (form_template_id IN (
    SELECT id FROM public.form_templates WHERE business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  ));

CREATE POLICY "Users can update their own orders"
  ON public.orders FOR UPDATE
  USING (form_template_id IN (
    SELECT id FROM public.form_templates WHERE business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  ));

-- Política para permitir inserción pública de órdenes
CREATE POLICY "Anyone can insert orders"
  ON public.orders FOR INSERT
  WITH CHECK (TRUE);

-- ============================================
-- POLÍTICAS RLS: order_items
-- ============================================
CREATE POLICY "Users can view their own order items"
  ON public.order_items FOR SELECT
  USING (order_id IN (
    SELECT id FROM public.orders WHERE form_template_id IN (
      SELECT id FROM public.form_templates WHERE business_id IN (
        SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
      )
    )
  ));

-- Política para permitir inserción pública de items de pedido
CREATE POLICY "Anyone can insert order items"
  ON public.order_items FOR INSERT
  WITH CHECK (TRUE);

-- ============================================
-- POLÍTICAS RLS: notification_settings
-- ============================================
CREATE POLICY "Users can view their own notification settings"
  ON public.notification_settings FOR SELECT
  USING (tenant_id = auth.uid());

CREATE POLICY "Users can insert their own notification settings"
  ON public.notification_settings FOR INSERT
  WITH CHECK (tenant_id = auth.uid());

CREATE POLICY "Users can update their own notification settings"
  ON public.notification_settings FOR UPDATE
  USING (tenant_id = auth.uid());

-- ============================================
-- POLÍTICAS RLS: feature_flags
-- ============================================
CREATE POLICY "Users can view their own feature flags"
  ON public.feature_flags FOR SELECT
  USING (tenant_id = auth.uid());

CREATE POLICY "Users can insert their own feature flags"
  ON public.feature_flags FOR INSERT
  WITH CHECK (tenant_id = auth.uid());

-- Admins pueden ver y actualizar todos los feature flags
CREATE POLICY "Admins can view all feature flags"
  ON public.feature_flags FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid() AND is_super_admin = TRUE));

CREATE POLICY "Admins can update all feature flags"
  ON public.feature_flags FOR UPDATE
  USING (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid() AND is_super_admin = TRUE));

-- ============================================
-- POLÍTICAS RLS: admin_users
-- ============================================
CREATE POLICY "Admins can view all admin users"
  ON public.admin_users FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid() AND is_super_admin = TRUE));

CREATE POLICY "Admins can insert admin users"
  ON public.admin_users FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid() AND is_super_admin = TRUE));

CREATE POLICY "Admins can update admin users"
  ON public.admin_users FOR UPDATE
  USING (EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid() AND is_super_admin = TRUE));

-- ============================================
-- TRIGGER: Crear feature_flags automáticamente al crear tenant
-- ============================================
CREATE OR REPLACE FUNCTION create_default_feature_flags()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.feature_flags (tenant_id)
  VALUES (NEW.id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER create_feature_flags_for_new_tenant
  AFTER INSERT ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION create_default_feature_flags();

-- ============================================
-- COMENTARIOS PARA DOCUMENTACIÓN
-- ============================================
COMMENT ON TABLE public.tenants IS 'Organizaciones o usuarios principales del sistema';
COMMENT ON TABLE public.businesses IS 'Negocios asociados a cada tenant';
COMMENT ON TABLE public.products IS 'Productos de cada negocio';
COMMENT ON TABLE public.form_templates IS 'Plantillas de formularios de pedidos personalizables';
COMMENT ON TABLE public.form_fields IS 'Campos personalizados de cada formulario';
COMMENT ON TABLE public.customers IS 'Clientes que realizan pedidos';
COMMENT ON TABLE public.orders IS 'Pedidos realizados por los clientes';
COMMENT ON TABLE public.order_items IS 'Detalles de productos en cada pedido';
COMMENT ON TABLE public.notification_settings IS 'Configuración de notificaciones por tenant';
COMMENT ON TABLE public.feature_flags IS 'Control de funcionalidades habilitadas por tenant';
COMMENT ON TABLE public.admin_users IS 'Usuarios con permisos de superadministrador';
