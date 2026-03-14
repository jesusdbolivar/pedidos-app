-- PASO 1 — Seguridad RLS y validación backend DB
-- Depende de: supabase/migrations/20260313000000_variants_and_inventory.sql
-- Es importado por: app/actions/inventory.ts

-- ================================================================
-- RLS por business_id para tablas nuevas de variantes e inventario
-- ================================================================

-- unit_types es catálogo global de solo lectura
DROP POLICY IF EXISTS "Allow read access for all users" ON public.unit_types;
CREATE POLICY "Public read unit types"
  ON public.unit_types FOR SELECT
  USING (true);

-- units
DROP POLICY IF EXISTS "Users can manage units by business" ON public.units;
CREATE POLICY "Users can manage units by business"
  ON public.units FOR ALL
  USING (
    business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  )
  WITH CHECK (
    business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  );

-- product_variants (se hereda business_id via products)
DROP POLICY IF EXISTS "Users can manage product variants by business" ON public.product_variants;
CREATE POLICY "Users can manage product variants by business"
  ON public.product_variants FOR ALL
  USING (
    product_id IN (
      SELECT p.id
      FROM public.products p
      JOIN public.businesses b ON b.id = p.business_id
      WHERE b.tenant_id = auth.uid()
    )
  )
  WITH CHECK (
    product_id IN (
      SELECT p.id
      FROM public.products p
      JOIN public.businesses b ON b.id = p.business_id
      WHERE b.tenant_id = auth.uid()
    )
  );

-- ingredients
DROP POLICY IF EXISTS "Users can manage ingredients by business" ON public.ingredients;
CREATE POLICY "Users can manage ingredients by business"
  ON public.ingredients FOR ALL
  USING (
    business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  )
  WITH CHECK (
    business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  );

-- ingredient_lots (vinculado por ingredient -> business)
DROP POLICY IF EXISTS "Users can manage ingredient lots by business" ON public.ingredient_lots;
CREATE POLICY "Users can manage ingredient lots by business"
  ON public.ingredient_lots FOR ALL
  USING (
    ingredient_id IN (
      SELECT i.id
      FROM public.ingredients i
      JOIN public.businesses b ON b.id = i.business_id
      WHERE b.tenant_id = auth.uid()
    )
  )
  WITH CHECK (
    ingredient_id IN (
      SELECT i.id
      FROM public.ingredients i
      JOIN public.businesses b ON b.id = i.business_id
      WHERE b.tenant_id = auth.uid()
    )
  );

-- consumables
DROP POLICY IF EXISTS "Users can manage consumables by business" ON public.consumables;
CREATE POLICY "Users can manage consumables by business"
  ON public.consumables FOR ALL
  USING (
    business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  )
  WITH CHECK (
    business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  );

-- consumable_lots (vinculado por consumable -> business)
DROP POLICY IF EXISTS "Users can manage consumable lots by business" ON public.consumable_lots;
CREATE POLICY "Users can manage consumable lots by business"
  ON public.consumable_lots FOR ALL
  USING (
    consumable_id IN (
      SELECT c.id
      FROM public.consumables c
      JOIN public.businesses b ON b.id = c.business_id
      WHERE b.tenant_id = auth.uid()
    )
  )
  WITH CHECK (
    consumable_id IN (
      SELECT c.id
      FROM public.consumables c
      JOIN public.businesses b ON b.id = c.business_id
      WHERE b.tenant_id = auth.uid()
    )
  );

-- product_ingredients (producto e ingrediente deben pertenecer al tenant)
DROP POLICY IF EXISTS "Users can manage product ingredients by business" ON public.product_ingredients;
CREATE POLICY "Users can manage product ingredients by business"
  ON public.product_ingredients FOR ALL
  USING (
    product_id IN (
      SELECT p.id
      FROM public.products p
      JOIN public.businesses b ON b.id = p.business_id
      WHERE b.tenant_id = auth.uid()
    )
    AND ingredient_id IN (
      SELECT i.id
      FROM public.ingredients i
      JOIN public.businesses b ON b.id = i.business_id
      WHERE b.tenant_id = auth.uid()
    )
  )
  WITH CHECK (
    product_id IN (
      SELECT p.id
      FROM public.products p
      JOIN public.businesses b ON b.id = p.business_id
      WHERE b.tenant_id = auth.uid()
    )
    AND ingredient_id IN (
      SELECT i.id
      FROM public.ingredients i
      JOIN public.businesses b ON b.id = i.business_id
      WHERE b.tenant_id = auth.uid()
    )
  );

-- product_consumables (producto y consumible deben pertenecer al tenant)
DROP POLICY IF EXISTS "Users can manage product consumables by business" ON public.product_consumables;
CREATE POLICY "Users can manage product consumables by business"
  ON public.product_consumables FOR ALL
  USING (
    product_id IN (
      SELECT p.id
      FROM public.products p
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
    product_id IN (
      SELECT p.id
      FROM public.products p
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

-- business_inventory_settings
DROP POLICY IF EXISTS "Users can manage inventory settings by business" ON public.business_inventory_settings;
CREATE POLICY "Users can manage inventory settings by business"
  ON public.business_inventory_settings FOR ALL
  USING (
    business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  )
  WITH CHECK (
    business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  );

-- inventory_transactions
DROP POLICY IF EXISTS "Users can view inventory transactions by business" ON public.inventory_transactions;
CREATE POLICY "Users can view inventory transactions by business"
  ON public.inventory_transactions FOR SELECT
  USING (
    business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can insert inventory transactions by business" ON public.inventory_transactions;
CREATE POLICY "Users can insert inventory transactions by business"
  ON public.inventory_transactions FOR INSERT
  WITH CHECK (
    business_id IN (
      SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
    )
  );

-- order_consumables
DROP POLICY IF EXISTS "Users can manage order consumables by business" ON public.order_consumables;
CREATE POLICY "Users can manage order consumables by business"
  ON public.order_consumables FOR ALL
  USING (
    order_id IN (
      SELECT o.id
      FROM public.orders o
      JOIN public.form_templates ft ON ft.id = o.form_template_id
      JOIN public.businesses b ON b.id = ft.business_id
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
    order_id IN (
      SELECT o.id
      FROM public.orders o
      JOIN public.form_templates ft ON ft.id = o.form_template_id
      JOIN public.businesses b ON b.id = ft.business_id
      WHERE b.tenant_id = auth.uid()
    )
    AND consumable_id IN (
      SELECT c.id
      FROM public.consumables c
      JOIN public.businesses b ON b.id = c.business_id
      WHERE b.tenant_id = auth.uid()
    )
  );

-- ================================================================
-- Guardrails backend en DB para variante + snapshot + precio final
-- ================================================================

ALTER TABLE public.orders
  ALTER COLUMN fulfillment_type SET DEFAULT 'takeaway';

CREATE OR REPLACE FUNCTION public.apply_order_item_snapshot_and_price()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_type TEXT;
  v_order_business_id UUID;
  v_product RECORD;
  v_variant RECORD;
  v_has_active_variants BOOLEAN;
  v_base_price NUMERIC;
  v_final_price NUMERIC;
BEGIN
  IF NEW.product_id IS NULL THEN
    RAISE EXCEPTION 'product_id es obligatorio para order_items';
  END IF;

  IF NEW.quantity IS NULL OR NEW.quantity <= 0 THEN
    RAISE EXCEPTION 'quantity debe ser mayor a 0';
  END IF;

  SELECT o.order_type, ft.business_id
  INTO v_order_type, v_order_business_id
  FROM public.orders o
  JOIN public.form_templates ft ON ft.id = o.form_template_id
  WHERE o.id = NEW.order_id;

  IF v_order_business_id IS NULL THEN
    RAISE EXCEPTION 'order_id inválido o sin negocio asociado';
  END IF;

  SELECT p.id, p.business_id, p.name, p.price_normal, p.price_wholesale
  INTO v_product
  FROM public.products p
  WHERE p.id = NEW.product_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Producto no encontrado';
  END IF;

  IF v_product.business_id <> v_order_business_id THEN
    RAISE EXCEPTION 'Producto no pertenece al negocio de la orden';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.product_variants pv
    WHERE pv.product_id = NEW.product_id
      AND pv.is_active = true
  )
  INTO v_has_active_variants;

  IF v_has_active_variants AND NEW.variant_id IS NULL THEN
    RAISE EXCEPTION 'Debes seleccionar una variante para este producto';
  END IF;

  IF NEW.variant_id IS NOT NULL THEN
    SELECT pv.id, pv.name, pv.price_override, pv.is_active
    INTO v_variant
    FROM public.product_variants pv
    WHERE pv.id = NEW.variant_id
      AND pv.product_id = NEW.product_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'La variante seleccionada no pertenece al producto';
    END IF;

    IF NOT v_variant.is_active THEN
      RAISE EXCEPTION 'La variante seleccionada está inactiva';
    END IF;
  END IF;

  v_base_price := CASE
    WHEN v_order_type = 'wholesale' THEN v_product.price_wholesale
    ELSE v_product.price_normal
  END;

  v_final_price := COALESCE(v_variant.price_override, v_base_price, 0);

  NEW.unit_price := v_final_price;
  NEW.unit_price_snapshot := v_final_price;
  NEW.subtotal := v_final_price * NEW.quantity;
  NEW.snapshot_product_name := COALESCE(NEW.snapshot_product_name, v_product.name);
  NEW.snapshot_product_price := v_final_price;
  NEW.variant_name_snapshot := CASE
    WHEN NEW.variant_id IS NULL THEN NULL
    ELSE v_variant.name
  END;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_apply_order_item_snapshot_and_price ON public.order_items;
CREATE TRIGGER trg_apply_order_item_snapshot_and_price
BEFORE INSERT OR UPDATE OF product_id, variant_id, quantity, order_id
ON public.order_items
FOR EACH ROW
EXECUTE FUNCTION public.apply_order_item_snapshot_and_price();
