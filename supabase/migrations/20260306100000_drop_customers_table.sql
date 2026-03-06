-- ============================================
-- MIGRACIÓN: Eliminar tabla customers (redundante)
-- Los datos del cliente ya se almacenan en orders.form_data (JSONB)
-- ============================================

-- 1. Eliminar la FK constraint y la columna customer_id de orders
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_customer_id_fkey;
DROP INDEX IF EXISTS idx_orders_customer_id;
ALTER TABLE public.orders DROP COLUMN IF EXISTS customer_id;

-- 2. Eliminar policies de customers
DROP POLICY IF EXISTS "Anon can insert customers" ON public.customers;
DROP POLICY IF EXISTS "Users can update their own customers" ON public.customers;
DROP POLICY IF EXISTS "Users can view their active customers" ON public.customers;
DROP POLICY IF EXISTS "Users can view their own customers" ON public.customers;

-- 3. Eliminar tabla customers
DROP TABLE IF EXISTS public.customers;
