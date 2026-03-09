-- ============================================================
-- Migración: Eliminar columna legacy 'image_url' de businesses
-- Toda lógica ahora usa JSONB 'images' con logo y cover
-- ============================================================

-- PASO 1: Verificar que no hay referencias restantes
-- SELECT COUNT(*) FROM public.businesses WHERE image_url IS NOT NULL;
-- Esperado: 0 registros (o la mayoría debería estar migrada)

-- PASO 2: Eliminar constraint de NOT NULL si existe
ALTER TABLE public.businesses
ALTER COLUMN image_url DROP NOT NULL;

-- PASO 3: Eliminar columna 'image_url'
ALTER TABLE public.businesses
DROP COLUMN IF EXISTS image_url;

-- NOTA: El código de la aplicación ha sido actualizado para usar solo:
-- - business.images.logo (para logo)
-- - business.images.cover (para portada)
-- No existe fallback a image_url en el código.
