-- FUNCIONES RPC DE INVENTARIO (ATOMICO Y TRANSACCIONAL)

-- 1. Deducción atómica del inventario para una orden
CREATE OR REPLACE FUNCTION public.deduct_order_inventory(
    p_order_id UUID,
    p_business_id UUID,
    p_ingredients JSONB, -- formato: [{ "id": "uuid", "qty": numeric }]
    p_consumables JSONB  -- formato: [{ "id": "uuid", "qty": integer }]
) RETURNS void AS $$
DECLARE
    item JSONB;
    v_current_stock NUMERIC;
    v_new_stock NUMERIC;
    v_note TEXT;
BEGIN
    -- Descontar ingredientes
    IF p_ingredients IS NOT NULL THEN
        FOR item IN SELECT * FROM jsonb_array_elements(p_ingredients)
        LOOP
            SELECT stock_in_base_unit INTO v_current_stock FROM public.ingredients 
            WHERE id = (item->>'id')::UUID AND business_id = p_business_id FOR UPDATE;
            
            IF FOUND THEN
                v_new_stock := v_current_stock - (item->>'qty')::NUMERIC;
                
                IF v_new_stock < 0 THEN
                    v_note := 'ALERTA: Stock negativo originado tras deducción automática de orden';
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

    -- Descontar consumibles (cajas, empaques)
    IF p_consumables IS NOT NULL THEN
        FOR item IN SELECT * FROM jsonb_array_elements(p_consumables)
        LOOP
            SELECT stock_units INTO v_current_stock FROM public.consumables 
            WHERE id = (item->>'id')::UUID AND business_id = p_business_id FOR UPDATE;
            
            IF FOUND THEN
                v_new_stock := v_current_stock - (item->>'qty')::INTEGER;
                
                IF v_new_stock < 0 THEN
                    v_note := 'ALERTA: Stock negativo originado tras deducción automática de consumo por orden';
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


-- 2. Reversión de la orden (para ordenes que se cancelan post-deducción)
CREATE OR REPLACE FUNCTION public.reverse_order_inventory(
    p_order_id UUID,
    p_business_id UUID
) RETURNS void AS $$
DECLARE
    txn RECORD;
    v_current_stock NUMERIC;
    v_new_stock NUMERIC;
BEGIN
    FOR txn IN 
        SELECT * FROM public.inventory_transactions 
        WHERE order_id = p_order_id 
          AND business_id = p_business_id 
          AND transaction_type = 'order_deduction' 
          AND reverted_at IS NULL
        FOR UPDATE
    LOOP
        IF txn.ingredient_id IS NOT NULL THEN
            SELECT stock_in_base_unit INTO v_current_stock FROM public.ingredients WHERE id = txn.ingredient_id FOR UPDATE;
            v_new_stock := v_current_stock + abs(txn.quantity_change_in_base);
            
            UPDATE public.ingredients SET stock_in_base_unit = v_new_stock WHERE id = txn.ingredient_id;
            
            INSERT INTO public.inventory_transactions (
                business_id, ingredient_id, transaction_type, quantity_change_in_base, order_id, stock_after_in_base, notes
            ) VALUES (
                p_business_id, txn.ingredient_id, 'order_reversal', abs(txn.quantity_change_in_base), p_order_id, v_new_stock, 'Reversión por cancelación de orden'
            );
            
        ELSIF txn.consumable_id IS NOT NULL THEN
            SELECT stock_units INTO v_current_stock FROM public.consumables WHERE id = txn.consumable_id FOR UPDATE;
            v_new_stock := v_current_stock + abs(txn.quantity_change_in_base);
            
            UPDATE public.consumables SET stock_units = v_new_stock WHERE id = txn.consumable_id;
            
            INSERT INTO public.inventory_transactions (
                business_id, consumable_id, transaction_type, quantity_change_in_base, order_id, stock_after_in_base, notes
            ) VALUES (
                p_business_id, txn.consumable_id, 'order_reversal', abs(txn.quantity_change_in_base), p_order_id, v_new_stock, 'Reversión por cancelación de orden'
            );
        END IF;
        
        -- Marcamos el historial previo como revertido
        UPDATE public.inventory_transactions SET reverted_at = now() WHERE id = txn.id;
    END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;