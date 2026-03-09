-- ============================================================
-- Migración: Actualizar create_default_feature_flags para incluir max_business_images
-- Cuando se registra un NUEVO usuario, debe tomar max_business_images de los defaults
-- ============================================================

DROP FUNCTION IF EXISTS create_default_feature_flags() CASCADE;

CREATE OR REPLACE FUNCTION create_default_feature_flags()
RETURNS TRIGGER AS $$
DECLARE
  default_settings JSONB;
BEGIN
  -- Deshabilitar temporalmente RLS para este INSERT
  SET LOCAL row_security = off;
  
  -- Obtener los valores por defecto de system_settings
  SELECT value INTO default_settings
  FROM public.system_settings
  WHERE key = 'default_feature_flags';
  
  -- Log para depuración
  RAISE NOTICE 'Default settings from DB: %', default_settings;
  
  -- Si no hay configuración por defecto, usar valores hardcoded
  IF default_settings IS NULL THEN
    RAISE NOTICE 'Using hardcoded defaults';
    default_settings := jsonb_build_object(
      'max_businesses', 0,
      'max_products_per_business', 0,
      'max_forms_per_business', 0,
      'max_orders_per_month', 0,
      'additional_orders', 0,
      'max_product_images', 3,
      'max_business_images', 3,
      'feature_custom_form_builder', true,
      'feature_email_notifications', true,
      'feature_telegram_notifications', true,
      'feature_google_chat_notifications', true,
      'feature_wholesale_forms', true,
      'feature_multiple_businesses', true
    );
  ELSE
    RAISE NOTICE 'Using settings from system_settings';
  END IF;
  
  RAISE NOTICE 'Final settings to insert: %', default_settings;
  
  -- Insertar feature_flags con los valores por defecto
  INSERT INTO public.feature_flags (
    tenant_id,
    max_businesses,
    max_products_per_business,
    max_forms_per_business,
    max_orders_per_month,
    additional_orders,
    max_product_images,
    max_business_images,
    feature_custom_form_builder,
    feature_email_notifications,
    feature_telegram_notifications,
    feature_google_chat_notifications,
    feature_wholesale_forms,
    feature_multiple_businesses
  ) VALUES (
    NEW.id,
    (default_settings->>'max_businesses')::integer,
    (default_settings->>'max_products_per_business')::integer,
    (default_settings->>'max_forms_per_business')::integer,
    (default_settings->>'max_orders_per_month')::integer,
    (default_settings->>'additional_orders')::integer,
    (default_settings->>'max_product_images')::integer,
    (default_settings->>'max_business_images')::integer,
    (default_settings->>'feature_custom_form_builder')::boolean,
    (default_settings->>'feature_email_notifications')::boolean,
    (default_settings->>'feature_telegram_notifications')::boolean,
    (default_settings->>'feature_google_chat_notifications')::boolean,
    (default_settings->>'feature_wholesale_forms')::boolean,
    (default_settings->>'feature_multiple_businesses')::boolean
  );
  
  RAISE NOTICE 'Feature flags inserted successfully for tenant %', NEW.id;
  
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Si hay un error, lo registramos pero no bloqueamos la creación del tenant
  RAISE WARNING 'Error al crear feature_flags para tenant %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recrear el trigger
DROP TRIGGER IF EXISTS create_feature_flags_for_new_tenant ON public.tenants;
CREATE TRIGGER create_feature_flags_for_new_tenant
  AFTER INSERT ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION create_default_feature_flags();
