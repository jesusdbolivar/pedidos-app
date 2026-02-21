-- Add optional order_index column to products to allow custom ordering
-- This column is nullable; when null products are ordered by name after indexed ones.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS order_index integer;

-- Create an index to improve ordering performance
CREATE INDEX IF NOT EXISTS idx_products_order_index ON public.products(order_index);

-- Note: existing rows will have NULL order_index. Admin UI will allow setting this value.
