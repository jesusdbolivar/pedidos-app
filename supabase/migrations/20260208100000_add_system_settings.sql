-- ============================================
-- TABLA: system_settings (Configuración global del sistema)
-- ============================================
CREATE TABLE IF NOT EXISTS public.system_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  key TEXT UNIQUE NOT NULL,
  value JSONB NOT NULL,
  description TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_by UUID REFERENCES auth.users(id)
);

-- Insertar valores por defecto iniciales
INSERT INTO public.system_settings (key, value, description) VALUES
  ('default_feature_flags', '{
    "max_businesses": 3,
    "max_products_per_business": 100,
    "max_forms_per_business": 10,
    "max_orders_per_month": 500,
    "feature_email_notifications": true,
    "feature_telegram_notifications": true,
    "feature_google_chat_notifications": true,
    "feature_wholesale_forms": true,
    "feature_gdrive_integration": true,
    "feature_custom_form_builder": true,
    "feature_multiple_businesses": true
  }'::jsonb, 'Valores por defecto para nuevos usuarios');

-- Índices
CREATE INDEX idx_system_settings_key ON public.system_settings(key);

-- Trigger para updated_at
CREATE TRIGGER update_system_settings_updated_at
  BEFORE UPDATE ON public.system_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- RLS: Solo superadmins pueden leer y modificar
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Super admins can view system settings"
  ON public.system_settings FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE user_id = auth.uid() AND is_super_admin = true
    )
  );

CREATE POLICY "Super admins can update system settings"
  ON public.system_settings FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE user_id = auth.uid() AND is_super_admin = true
    )
  );

-- ============================================
-- ACTUALIZAR FUNCIÓN create_default_feature_flags
-- Para usar los valores de system_settings
-- ============================================
CREATE OR REPLACE FUNCTION create_default_feature_flags()
RETURNS TRIGGER AS $$
DECLARE
  default_settings JSONB;
BEGIN
  -- Deshabilitar temporalmente RLS para este INSERT
  SET LOCAL row_security = off;
  
  -- Obtener valores por defecto de system_settings
  SELECT value INTO default_settings
  FROM public.system_settings
  WHERE key = 'default_feature_flags'
  LIMIT 1;
  
  -- Si no hay configuración, usar valores hardcoded
  IF default_settings IS NULL THEN
    default_settings := '{
      "max_businesses": 3,
      "max_products_per_business": 100,
      "max_forms_per_business": 10,
      "max_orders_per_month": 500,
      "feature_email_notifications": true,
      "feature_telegram_notifications": true,
      "feature_google_chat_notifications": true,
      "feature_wholesale_forms": true,
      "feature_gdrive_integration": true,
      "feature_custom_form_builder": true,
      "feature_multiple_businesses": true
    }'::jsonb;
  END IF;
  
  -- Insertar feature_flags con valores dinámicos
  INSERT INTO public.feature_flags (
    tenant_id,
    max_businesses,
    max_products_per_business,
    max_forms_per_business,
    max_orders_per_month,
    feature_email_notifications,
    feature_telegram_notifications,
    feature_google_chat_notifications,
    feature_wholesale_forms,
    feature_gdrive_integration,
    feature_custom_form_builder,
    feature_multiple_businesses
  ) VALUES (
    NEW.id,
    COALESCE((default_settings->>'max_businesses')::INTEGER, 3),
    COALESCE((default_settings->>'max_products_per_business')::INTEGER, 100),
    COALESCE((default_settings->>'max_forms_per_business')::INTEGER, 10),
    COALESCE((default_settings->>'max_orders_per_month')::INTEGER, 500),
    COALESCE((default_settings->>'feature_email_notifications')::BOOLEAN, true),
    COALESCE((default_settings->>'feature_telegram_notifications')::BOOLEAN, true),
    COALESCE((default_settings->>'feature_google_chat_notifications')::BOOLEAN, true),
    COALESCE((default_settings->>'feature_wholesale_forms')::BOOLEAN, true),
    COALESCE((default_settings->>'feature_gdrive_integration')::BOOLEAN, true),
    COALESCE((default_settings->>'feature_custom_form_builder')::BOOLEAN, true),
    COALESCE((default_settings->>'feature_multiple_businesses')::BOOLEAN, true)
  );
  
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Si hay un error, lo registramos pero no bloqueamos la creación del tenant
  RAISE WARNING 'Error al crear feature_flags para tenant %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
