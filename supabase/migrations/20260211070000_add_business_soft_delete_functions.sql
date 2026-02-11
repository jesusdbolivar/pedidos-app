-- Crear función para soft delete de businesses con permisos de superusuario
CREATE OR REPLACE FUNCTION soft_delete_business(business_id UUID)
RETURNS JSONB AS $$
DECLARE
  result JSONB;
  user_id UUID;
  business_tenant_id UUID;
BEGIN
  -- Obtener el ID del usuario actual
  user_id := auth.uid();
  
  IF user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No autenticado');
  END IF;
  
  -- Verificar que el negocio pertenece al usuario
  SELECT tenant_id INTO business_tenant_id
  FROM businesses
  WHERE id = business_id;
  
  IF business_tenant_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Negocio no encontrado');
  END IF;
  
  IF business_tenant_id != user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'No autorizado');
  END IF;
  
  -- Hacer soft delete
  UPDATE businesses
  SET deleted_at = NOW()
  WHERE id = business_id;
  
  RETURN jsonb_build_object('success', true);
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Crear función para restaurar businesses
CREATE OR REPLACE FUNCTION restore_business(business_id UUID)
RETURNS JSONB AS $$
DECLARE
  result JSONB;
  user_id UUID;
  business_tenant_id UUID;
BEGIN
  -- Obtener el ID del usuario actual
  user_id := auth.uid();
  
  IF user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No autenticado');
  END IF;
  
  -- Verificar que el negocio pertenece al usuario
  SELECT tenant_id INTO business_tenant_id
  FROM businesses
  WHERE id = business_id;
  
  IF business_tenant_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Negocio no encontrado');
  END IF;
  
  IF business_tenant_id != user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'No autorizado');
  END IF;
  
  -- Restaurar
  UPDATE businesses
  SET deleted_at = NULL
  WHERE id = business_id;
  
  RETURN jsonb_build_object('success', true);
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
