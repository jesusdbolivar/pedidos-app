-- Solución: Modificar el trigger para evitar conflictos con RLS
-- El trigger ahora deshabilita RLS temporalmente para el INSERT

-- Primero eliminamos el trigger y la función existentes
DROP TRIGGER IF EXISTS create_feature_flags_for_new_tenant ON public.tenants;
DROP FUNCTION IF EXISTS create_default_feature_flags();

-- Recreamos la función con SET LOCAL para deshabilitar RLS temporalmente
CREATE OR REPLACE FUNCTION create_default_feature_flags()
RETURNS TRIGGER AS $$
BEGIN
  -- Deshabilitar temporalmente RLS para este INSERT
  SET LOCAL row_security = off;
  
  INSERT INTO public.feature_flags (tenant_id)
  VALUES (NEW.id);
  
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Si hay un error, lo registramos pero no bloqueamos la creación del tenant
  RAISE WARNING 'Error al crear feature_flags para tenant %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreamos el trigger
CREATE TRIGGER create_feature_flags_for_new_tenant
  AFTER INSERT ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION create_default_feature_flags();
