-- PASO 1 — Packaging resolution schema and RPC guard
-- Depende de: supabase/migrations/20260313190000_multi_fulfillment_consumables.sql
-- Es importado por: N/A

ALTER TABLE public.product_consumables
  ADD COLUMN IF NOT EXISTS items_per_package INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS shared_group_id UUID;

-- Preserve existing behavior for legacy rows
UPDATE public.product_consumables
SET items_per_package = applies_to_product_qty;

CREATE TABLE IF NOT EXISTS public.variant_packaging_overrides (
  variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
  consumable_id UUID NOT NULL REFERENCES public.consumables(id) ON DELETE CASCADE,
  items_per_package INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (variant_id, consumable_id)
);

ALTER TABLE public.variant_packaging_overrides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage variant packaging overrides by business" ON public.variant_packaging_overrides;
CREATE POLICY "Users can manage variant packaging overrides by business"
  ON public.variant_packaging_overrides FOR ALL
  USING (
    variant_id IN (
      SELECT v.id
      FROM public.product_variants v
      JOIN public.products p ON p.id = v.product_id
      JOIN public.businesses b ON b.id = p.business_id
      WHERE b.tenant_id = auth.uid()
    )
    AND consumable_id IN (
      SELECT c.id
      FROM public.consumables c
      JOIN public.businesses b ON b.id = c.business_id
      WHERE b.tenant_id = auth.uid()
    )
  )
  WITH CHECK (
    variant_id IN (
      SELECT v.id
      FROM public.product_variants v
      JOIN public.products p ON p.id = v.product_id
      JOIN public.businesses b ON b.id = p.business_id
      WHERE b.tenant_id = auth.uid()
    )
    AND consumable_id IN (
      SELECT c.id
      FROM public.consumables c
      JOIN public.businesses b ON b.id = c.business_id
      WHERE b.tenant_id = auth.uid()
    )
  );

-- Enforce atomic consumable deduction with stock guardrails
CREATE OR REPLACE FUNCTION public.deduct_order_inventory(
    p_order_id UUID,
    p_business_id UUID,
    p_ingredients JSONB,
    p_consumables JSONB
) RETURNS void AS $$
DECLARE
    item JSONB;
    v_current_stock NUMERIC;
    v_new_stock NUMERIC;
    v_note TEXT;
BEGIN
    IF p_ingredients IS NOT NULL THEN
        FOR item IN SELECT * FROM jsonb_array_elements(p_ingredients)
        LOOP
            SELECT stock_in_base_unit INTO v_current_stock FROM public.ingredients
            WHERE id = (item->>'id')::UUID AND business_id = p_business_id FOR UPDATE;

            IF FOUND THEN
                v_new_stock := v_current_stock - (item->>'qty')::NUMERIC;

                IF v_new_stock < 0 THEN
                    v_note := 'ALERTA: Stock negativo originado tras deduccion automatica de orden';
                ELSE
                    v_note := NULL;
                END IF;

                UPDATE public.ingredients SET stock_in_base_unit = v_new_stock WHERE id = (item->>'id')::UUID;

                INSERT INTO public.inventory_transactions (
                    business_id, ingredient_id, transaction_type, quantity_change_in_base, order_id, stock_after_in_base, notes
                ) VALUES (
                    p_business_id, (item->>'id')::UUID, 'order_deduction', -(item->>'qty')::NUMERIC, p_order_id, v_new_stock, v_note
                );
            END IF;
        END LOOP;
    END IF;

    IF p_consumables IS NOT NULL THEN
        FOR item IN SELECT * FROM jsonb_array_elements(p_consumables)
        LOOP
            SELECT stock_units INTO v_current_stock FROM public.consumables
            WHERE id = (item->>'id')::UUID AND business_id = p_business_id FOR UPDATE;

            IF FOUND THEN
                IF v_current_stock < (item->>'qty')::INTEGER THEN
                    RAISE EXCEPTION USING
                        ERRCODE = 'P0001',
                        MESSAGE = 'INSUFFICIENT_STOCK',
                        DETAIL = jsonb_build_object(
                          'consumable_id', item->>'id',
                          'current_stock', v_current_stock,
                          'required', (item->>'qty')::INTEGER
                        )::text;
                END IF;

                v_new_stock := v_current_stock - (item->>'qty')::INTEGER;

                IF v_new_stock < 0 THEN
                    v_note := 'ALERTA: Stock negativo originado tras deduccion automatica de consumo por orden';
                ELSE
                    v_note := NULL;
                END IF;

                UPDATE public.consumables SET stock_units = v_new_stock WHERE id = (item->>'id')::UUID;

                INSERT INTO public.inventory_transactions (
                    business_id, consumable_id, transaction_type, quantity_change_in_base, order_id, stock_after_in_base, notes
                ) VALUES (
                    p_business_id, (item->>'id')::UUID, 'order_deduction', -(item->>'qty')::NUMERIC, p_order_id, v_new_stock, v_note
                );
            END IF;
        END LOOP;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
