-- ============================================================
-- Migración: Refactorización de imágenes de negocios
-- Agregar columna JSONB 'images' + max_business_images a feature_flags
-- ============================================================

-- PASO 1: Agregar columna 'images' JSONB a tabla 'businesses'
ALTER TABLE public.businesses ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '{}';

-- PASO 2: Migrar datos existentes de 'image_url' a 'images.logo' guardando solo el path relativo

-- Formato A: URL completa con el patrón '/storage/v1/object/public/businesses/'
UPDATE public.businesses
SET images = jsonb_build_object(
  'logo', regexp_replace(image_url, '^.*/storage/v1/object/public/businesses/', '')
)
WHERE image_url IS NOT NULL
  AND image_url LIKE '%/storage/v1/object/public/businesses/%'
  AND (images IS NULL OR images = '{}');

-- Formato B: Ya es un path relativo (no empieza con 'http')
UPDATE public.businesses
SET images = jsonb_build_object('logo', image_url)
WHERE image_url IS NOT NULL
  AND image_url NOT LIKE '%/storage/v1/object/public/businesses/%'
  AND image_url NOT LIKE 'http%'
  AND (images IS NULL OR images = '{}');

-- PASO 3: Agregar columna 'max_business_images' a 'feature_flags'
ALTER TABLE public.feature_flags
ADD COLUMN IF NOT EXISTS max_business_images INTEGER NOT NULL DEFAULT 3;

-- PASO 4: Actualizar 'system_settings' para incluir el nuevo campo en los defaults
UPDATE public.system_settings
SET value = value || '{"max_business_images": 3}'::jsonb
WHERE key = 'default_feature_flags'
  AND NOT (value ? 'max_business_images');

-- NOTA: NO eliminar 'image_url' todavía. Se mantiene para compatibilidad.
-- Será eliminado en una migración futura cuando se confirme que todo funciona correctamente.
