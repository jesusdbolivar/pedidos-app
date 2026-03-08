-- ============================================================
-- Migración: image_url → image_urls (text[]) con paths relativos
-- + max_product_images en feature_flags y system_settings
-- ============================================================

-- 1. Agregar nueva columna image_urls como text[]
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_urls text[];

-- 2. Migrar datos existentes extrayendo el path relativo desde la URL completa
--    El path está después de "/products/" en la URL de Supabase Storage
UPDATE products
SET image_urls = ARRAY[
  regexp_replace(image_url, '^.*/storage/v1/object/public/products/', '')
]
WHERE image_url IS NOT NULL
  AND image_url LIKE '%/storage/v1/object/public/products/%';

-- 3. Para image_url que ya son paths relativos (no contienen http), migrar directamente
UPDATE products
SET image_urls = ARRAY[image_url]
WHERE image_url IS NOT NULL
  AND image_url NOT LIKE '%/storage/v1/object/public/products/%'
  AND image_url NOT LIKE 'http%';

-- 4. Eliminar columna antigua
ALTER TABLE products DROP COLUMN IF EXISTS image_url;

-- 5. Agregar max_product_images a feature_flags con valor por defecto 3
ALTER TABLE feature_flags
  ADD COLUMN IF NOT EXISTS max_product_images integer NOT NULL DEFAULT 3;

-- 6. Actualizar system_settings para incluir max_product_images en el JSON de defaults
UPDATE system_settings
SET value = value || '{"max_product_images": 3}'::jsonb
WHERE key = 'default_feature_flags';
