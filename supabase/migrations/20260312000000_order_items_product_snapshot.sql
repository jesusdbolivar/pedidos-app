-- ================================================================
-- MIGRACIÓN: Snapshot de nombre y precio de productos en order_items
-- Permite eliminar productos sin perder el historial de órdenes
-- ================================================================

-- PASO 1: Agregar columnas de snapshot a order_items
ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS snapshot_product_name  TEXT,
  ADD COLUMN IF NOT EXISTS snapshot_product_price NUMERIC;

-- PASO 2: Poblar snapshot para order_items EXISTENTES cuyos productos aún existen
-- Usamos price_normal como referencia del precio del producto
UPDATE order_items oi
SET
  snapshot_product_name  = p.name,
  snapshot_product_price = p.price_normal
FROM products p
WHERE oi.product_id = p.id
  AND oi.snapshot_product_name IS NULL;

-- PASO 3: Para order_items cuyo producto ya fue eliminado (si los hay),
-- poner valores de respaldo para evitar NULLs
UPDATE order_items
SET
  snapshot_product_name  = COALESCE(snapshot_product_name, '[Producto eliminado]'),
  snapshot_product_price = COALESCE(snapshot_product_price, unit_price)
WHERE snapshot_product_name IS NULL;

-- PASO 4: Eliminar la FK constraint existente
ALTER TABLE order_items
  DROP CONSTRAINT IF EXISTS order_items_product_id_fkey;

-- PASO 5: Volver a crear la FK con ON DELETE SET NULL
-- Así cuando se elimine un producto, product_id queda NULL pero el row se conserva
ALTER TABLE order_items
  ADD CONSTRAINT order_items_product_id_fkey
  FOREIGN KEY (product_id)
  REFERENCES products(id)
  ON DELETE SET NULL
  ON UPDATE SET NULL;

-- PASO 6: Asegurarse de que product_id admite NULL (necesario para ON DELETE SET NULL)
ALTER TABLE order_items
  ALTER COLUMN product_id DROP NOT NULL;
