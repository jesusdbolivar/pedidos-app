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

  -- Si es un UPDATE y no cambiaron ni el producto ni la variante, solo recalculamos subtotal.
  IF TG_OP = 'UPDATE' AND NEW.product_id = OLD.product_id AND NEW.variant_id IS NOT DISTINCT FROM OLD.variant_id THEN
    NEW.subtotal := NEW.unit_price_snapshot * NEW.quantity;
    RETURN NEW;
  END IF;

  -- Si es un UPDATE donde la variante se vuelve NULL por un borrado (ON DELETE SET NULL),
  -- o alguien lo puso a NULL explícitamente, pero preservamos el snapshot si ya existía.
  IF TG_OP = 'UPDATE' AND NEW.variant_id IS NULL AND OLD.variant_id IS NOT NULL THEN
    NEW.variant_name_snapshot := OLD.variant_name_snapshot;
    NEW.unit_price := OLD.unit_price;
    NEW.unit_price_snapshot := OLD.unit_price_snapshot;
    NEW.snapshot_product_name := OLD.snapshot_product_name;
    NEW.snapshot_product_price := OLD.snapshot_product_price;
    NEW.subtotal := OLD.unit_price_snapshot * NEW.quantity;
    RETURN NEW;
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

  -- 1. Verificar si hay variantes activas
  SELECT EXISTS (
    SELECT 1
    FROM public.product_variants pv
    WHERE pv.product_id = NEW.product_id
      AND pv.is_active = true
  )
  INTO v_has_active_variants;

  -- 2. Si hay variantes activas, obligar a seleccionar una
  IF v_has_active_variants AND NEW.variant_id IS NULL THEN
    RAISE EXCEPTION 'Debes seleccionar una variante para este producto';
  END IF;

  -- 3. Calcular precio base (normal vs mayorista)
  v_base_price := CASE
    WHEN v_order_type = 'wholesale' THEN v_product.price_wholesale
    ELSE v_product.price_normal
  END;

  -- 4. Lógica de variante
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

    -- Usar override si existe, sino el base
    v_final_price := COALESCE(v_variant.price_override, v_base_price);
    NEW.variant_name_snapshot := v_variant.name;
  ELSE
    -- Sin variante
    v_final_price := v_base_price;
    NEW.variant_name_snapshot := NULL;
  END IF;

  -- 5. Asignaciones finales
  v_final_price := COALESCE(v_final_price, 0);

  NEW.unit_price := v_final_price;
  NEW.unit_price_snapshot := v_final_price;
  NEW.subtotal := v_final_price * NEW.quantity;
  NEW.snapshot_product_name := COALESCE(NEW.snapshot_product_name, v_product.name);
  NEW.snapshot_product_price := v_final_price;

  RETURN NEW;
END;
$$;
