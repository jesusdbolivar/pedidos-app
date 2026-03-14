-- PASO 5 — Allow manual reversal transaction type
-- Depende de: supabase/migrations/20260313000000_variants_and_inventory.sql
-- Es importado por: N/A

ALTER TABLE public.inventory_transactions
  DROP CONSTRAINT IF EXISTS inventory_transactions_transaction_type_check;

ALTER TABLE public.inventory_transactions
  ADD CONSTRAINT inventory_transactions_transaction_type_check
  CHECK (
    transaction_type IN (
      'purchase',
      'order_deduction',
      'order_reversal',
      'manual_adjustment',
      'manual_addition',
      'manual_reversal'
    )
  );
