// PASO 3 — Inventory deduction refactor with packaging plan
// Depende de: lib/inventory/packaging-resolution.ts
// Es importado por: app/api/orders/update-status/route.ts

'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import {
  InsufficientStockError,
  OrderItem,
  PackagingResolutionService,
  ProductPackagingRule,
  VariantPackagingOverride,
} from '@/lib/inventory/packaging-resolution';

interface OrderItemRow {
  product_id: string | null;
  variant_id: string | null;
  quantity: number;
}

interface ProductIngredientRow {
  ingredient_id: string;
  quantity_in_base_unit: number;
  variant_id: string | null;
}

interface ProductConsumableRow {
  product_id: string;
  consumable_id: string;
  consumable_quantity: number | null;
  items_per_package: number | null;
  shared_group_id: string | null;
  applies_on: string[] | null;
}

interface VariantPackagingOverrideRow {
  variant_id: string;
  consumable_id: string;
  items_per_package: number | null;
}

interface InsufficientStockDetail {
  consumable_id: string;
  current_stock: number;
  required: number;
}

const STATUS_FLOW = ['pending', 'confirmed', 'preparing', 'ready', 'delivered', 'completed'] as const;
const NEGATIVE_STATUSES = new Set(['cancelled', 'rejected']);

// Resolve ingredient rows, respecting variant overrides.
function resolveIngredientRows(rows: ProductIngredientRow[], variantId: string | null): ProductIngredientRow[] {
  if (!variantId) {
    return rows.filter(row => row.variant_id === null && Number(row.quantity_in_base_unit) > 0);
  }

  const variantRows = rows.filter(row => row.variant_id === variantId);
  const overriddenIds = new Set(variantRows.map(row => row.ingredient_id));
  const baseRows = rows.filter(row => row.variant_id === null && !overriddenIds.has(row.ingredient_id));
  return [...baseRows, ...variantRows].filter(row => Number(row.quantity_in_base_unit) > 0);
}

// Parse an insufficient stock error produced by the inventory RPC.
function parseInsufficientStockError(error: { message?: string; details?: string | null }): InsufficientStockDetail | null {
  if (error.message !== 'INSUFFICIENT_STOCK' || !error.details) return null;
  try {
    const parsed = JSON.parse(error.details) as InsufficientStockDetail;
    if (!parsed?.consumable_id) return null;
    return parsed;
  } catch {
    return null;
  }
}

// Rank order status for inventory deduction rules.
function statusRank(status: string | undefined | null): number {
  if (!status) return -1;
  if (NEGATIVE_STATUSES.has(status)) return -1;
  const idx = STATUS_FLOW.indexOf(status as (typeof STATUS_FLOW)[number]);
  return idx;
}

// Evaluate whether a status already crossed the deduction threshold.
function hasReachedDeduction(status: string | undefined | null, deductionStatus: string): boolean {
  const threshold = statusRank(deductionStatus);
  const current = statusRank(status);
  if (threshold < 0 || current < 0) return false;
  return current >= threshold;
}

/**
 * Handle Order Status Change to Deduct or Reverse Inventory
 */
// Handle order status transitions to deduct or reverse inventory.
export async function handleStatusChange(
  orderId: string,
  businessId: string,
  newStatus: string,
  oldStatus?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();

    // 1. Check if inventory is enabled and what the deduction status is
    const { data: settings, error: settingsError } = await supabase
      .from('business_inventory_settings')
      .select('is_inventory_enabled, deduction_status')
      .eq('business_id', businessId)
      .single();

    if (settingsError && settingsError.code !== 'PGRST116') {
      console.error('Settings error:', settingsError);
      return { success: false, error: 'Error al consultar configuración de inventario' };
    }

    if (!settings || !settings.is_inventory_enabled) {
      // Inventory is not enabled, do nothing, silently succeed.
      return { success: true };
    }

    const deductionStatus = settings.deduction_status || 'confirmed';
    const wasDeductible = hasReachedDeduction(oldStatus, deductionStatus);
    const isDeductible = hasReachedDeduction(newStatus, deductionStatus);
    const transitionAction =
      wasDeductible === false && isDeductible === true
        ? 'deduct'
        : wasDeductible === true && isDeductible === false
          ? 'reverse'
          : 'noop';

    // Fallback for callers that don't pass oldStatus
    const shouldDeductWithoutOld = !oldStatus && isDeductible;

    console.info('[inventory] status_transition', {
      orderId,
      businessId,
      oldStatus: oldStatus || null,
      newStatus,
      deductionStatus,
      wasDeductible,
      isDeductible,
      transitionAction,
      fallbackNoOldStatus: shouldDeductWithoutOld,
    });
    
    if ((wasDeductible === false && isDeductible === true) || shouldDeductWithoutOld) {
      // DEDUCT LOGIC
      // Check if it's already deducted
      const { data: existing } = await supabase
        .from('inventory_transactions')
        .select('id')
        .eq('order_id', orderId)
        .eq('transaction_type', 'order_deduction')
        .is('reverted_at', null)
        .limit(1);

      if (existing && existing.length > 0) {
        // Already deducted
        console.info('[inventory] deduct_skipped_active_deduction_exists', {
          orderId,
          businessId,
          oldStatus: oldStatus || null,
          newStatus,
        });
        return { success: true };
      }

      // Fetch Order Details
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .select('fulfillment_type')
        .eq('id', orderId)
        .single();
        
      if (orderError) return { success: false, error: 'Order not found' };

      // Fetch Order Items
      const { data: items, error: itemsError } = await supabase
        .from('order_items')
        .select('product_id, variant_id, quantity')
        .eq('order_id', orderId);

      if (itemsError) return { success: false, error: 'Order items error' };

      const orderItemRows = (items ?? []) as OrderItemRow[];
      const orderItems: OrderItem[] = [];
      const productIds = new Set<string>();
      const variantIds = new Set<string>();

      for (const item of orderItemRows) {
        if (!item.product_id) continue;
        orderItems.push({
          product_base_id: item.product_id,
          variant_id: item.variant_id,
          quantity: item.quantity,
        });
        productIds.add(item.product_id);
        if (item.variant_id) variantIds.add(item.variant_id);
      }

      const ingredientsToDeduct = new Map<string, number>();

      for (const item of orderItemRows) {
        if (!item.product_id) continue;
        // Ingredientes
        let queryIng = supabase
          .from('product_ingredients')
          .select('ingredient_id, quantity_in_base_unit, variant_id')
          .eq('product_id', item.product_id);
          
        if (item.variant_id) {
          // If variant exists, get ingredients for it, or where variant_id is null (base recipe)
          // Since PostgREST doesn't directly support OR on joins easily without text syntax, we do it:
          queryIng = queryIng.or(`variant_id.eq.${item.variant_id},variant_id.is.null`);
        } else {
          queryIng = queryIng.is('variant_id', null);
        }

        const { data: ingData } = await queryIng;
        if (ingData) {
          const ingredientRows = ingData as ProductIngredientRow[];
          const resolvedIngredients = resolveIngredientRows(ingredientRows, item.variant_id);

          for (const ing of resolvedIngredients) {
            const quantityPerItem = Number(ing.quantity_in_base_unit);
            if (quantityPerItem <= 0) continue;
            const current = ingredientsToDeduct.get(ing.ingredient_id) ?? 0;
            ingredientsToDeduct.set(ing.ingredient_id, current + quantityPerItem * item.quantity);
          }
        }
      }

      const productIdList = Array.from(productIds);
      const variantIdList = Array.from(variantIds);
      const fulfillmentType = order.fulfillment_type || 'takeaway';

      const productPackagingRules: ProductPackagingRule[] = [];
      if (productIdList.length > 0) {
        const { data: consumableRows, error: consumablesError } = await supabase
          .from('product_consumables')
          .select('product_id, consumable_id, consumable_quantity, items_per_package, shared_group_id, applies_on')
          .in('product_id', productIdList)
          .is('variant_id', null);

        if (consumablesError) return { success: false, error: 'Product consumables error' };

        const rows = (consumableRows ?? []) as ProductConsumableRow[];
        for (const row of rows) {
          const appliesOn = Array.isArray(row.applies_on) ? row.applies_on : [];
          if (!(appliesOn.includes('always') || appliesOn.includes(fulfillmentType))) continue;

          productPackagingRules.push({
            product_base_id: row.product_id,
            consumable_id: row.consumable_id,
            items_per_package: row.items_per_package ?? 1,
            consumable_quantity: row.consumable_quantity ?? 1,
            shared_group_id: row.shared_group_id ?? null,
          });
        }
      }

      let variantOverrides: VariantPackagingOverride[] = [];
      if (variantIdList.length > 0) {
        const { data: overrideRows, error: overrideError } = await supabase
          .from('variant_packaging_overrides')
          .select('variant_id, consumable_id, items_per_package')
          .in('variant_id', variantIdList);

        if (overrideError) return { success: false, error: 'Variant packaging override error' };

        variantOverrides = (overrideRows ?? []).map((row: VariantPackagingOverrideRow) => ({
          variant_id: row.variant_id,
          consumable_id: row.consumable_id,
          items_per_package: row.items_per_package ?? 1,
        }));
      }

      const packagingService = new PackagingResolutionService();
      const packagingPlan = packagingService.buildPackagingPlan(
        orderItems,
        productPackagingRules,
        variantOverrides
      );

      const consumablesToDeduct = new Map<string, number>();
      for (const plan of packagingPlan) {
        if (plan.quantity_to_deduct <= 0) continue;
        const current = consumablesToDeduct.get(plan.consumable_id) ?? 0;
        consumablesToDeduct.set(plan.consumable_id, current + plan.quantity_to_deduct);
      }

      const p_ingredients = Array.from(ingredientsToDeduct.entries()).map(([id, qty]) => ({ id, qty }));
      const p_consumables = Array.from(consumablesToDeduct.entries()).map(([id, qty]) => ({ id, qty }));

      // Call RPC
      const { error: rpcError } = await supabase.rpc('deduct_order_inventory', {
        p_order_id: orderId,
        p_business_id: businessId,
        p_ingredients: p_ingredients.length ? p_ingredients : null,
        p_consumables: p_consumables.length ? p_consumables : null
      });

      if (rpcError) {
        const stockDetail = parseInsufficientStockError(rpcError);
        if (stockDetail) {
          throw new InsufficientStockError(
            stockDetail.consumable_id,
            Number(stockDetail.current_stock),
            Number(stockDetail.required)
          );
        }
        console.error('RPC Error deduct_order_inventory:', rpcError);
        return { success: false, error: 'Error deduciendo inventario' };
      }

      console.info('[inventory] deduct_success', {
        orderId,
        businessId,
        oldStatus: oldStatus || null,
        newStatus,
        ingredientsCount: p_ingredients.length,
        consumablesCount: p_consumables.length,
      });

    } else if (wasDeductible === true && isDeductible === false) {
      // REVERSE LOGIC
      const { error: rpcError } = await supabase.rpc('reverse_order_inventory', {
        p_order_id: orderId,
        p_business_id: businessId
      });

      if (rpcError) {
        console.error('RPC Error reverse_order_inventory:', rpcError);
        return { success: false, error: 'Error revirtiendo inventario' };
      }

      console.info('[inventory] reverse_success', {
        orderId,
        businessId,
        oldStatus: oldStatus || null,
        newStatus,
      });
    } else {
      console.info('[inventory] no_inventory_action', {
        orderId,
        businessId,
        oldStatus: oldStatus || null,
        newStatus,
      });
    }

    // Revalidate paths for admin views
    revalidatePath(`/dashboard/businesses/${businessId}/inventory`);
    revalidatePath(`/dashboard/businesses/${businessId}/orders`);
    
    return { success: true };
  } catch (error: unknown) {
    if (error instanceof InsufficientStockError) throw error;
    console.error('handleStatusChange Error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: message };
  }
}

/**
 * Calculate Production Cost (PPP - Precio Promedio Ponderado)
 */
// Calculate weighted production cost for an ingredient.
export async function calculateProductionCost(ingredientId: string, _businessId: string): Promise<number> {
  try {
    const supabase = await createClient();
    
    // Helper to get average weighted price from lots
    const { data: lots, error } = await supabase
      .from('ingredient_lots')
      .select('purchase_quantity, cost_per_purchase_unit')
      .eq('ingredient_id', ingredientId);

    if (error || !lots || lots.length === 0) return 0;

    let totalCost = 0;
    let totalQty = 0;

    for (const lot of lots) {
      totalCost += Number(lot.purchase_quantity) * Number(lot.cost_per_purchase_unit);
      totalQty += Number(lot.purchase_quantity);
    }

    if (totalQty === 0) return 0;
    
    return totalCost / totalQty;
  } catch {
    return 0;
  }
}

/**
 * Add Extra Consumable to Order (Ej: Manual takeaway boxes for dine_in)
 */
// Add a manual consumable charge to an order.
export async function addExtraConsumableToOrder(
  orderId: string,
  businessId: string,
  consumableId: string,
  quantity: number,
  notes: string = 'Cargo manual de empaque'
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();

    // Verify if stock is available
    const { data: cons, error: consError } = await supabase
      .from('consumables')
      .select('stock_units')
      .eq('id', consumableId)
      .eq('business_id', businessId)
      .single();

    if (consError || !cons) {
      return { success: false, error: 'Consumible no encontrado' };
    }

    const currentStock = cons.stock_units ?? 0;
    const newStock = currentStock - quantity;
    const alertNote = newStock < 0 ? 'ALERTA: Stock negativo tras adición manual a orden. ' + notes : notes;

    // 1. Update consumable stock
    const { error: updateError } = await supabase
      .from('consumables')
      .update({ stock_units: newStock, updated_at: new Date().toISOString() })
      .eq('id', consumableId)
      .eq('business_id', businessId);

    if (updateError) return { success: false, error: 'Error actualizando stock' };

    // 2. Insert transaction
    await supabase.from('inventory_transactions').insert({
      business_id: businessId,
      consumable_id: consumableId,
      transaction_type: 'manual_addition',
      quantity_change_in_base: -quantity,
      order_id: orderId,
      stock_after_in_base: newStock,
      notes: alertNote
    });

    // 3. Register on order_consumables (Post-Orden)
    await supabase.from('order_consumables').insert({
      order_id: orderId,
      consumable_id: consumableId,
      quantity: quantity,
      is_manual_addition: true
    });

    revalidatePath(`/dashboard/businesses/${businessId}/orders/${orderId}`);
    return { success: true };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: message };
  }
}

/**
 * Remove Extra Consumable from Order (Restore Stock)
 */
// Remove a manual consumable charge and restore stock.
export async function removeExtraConsumableFromOrder(
  orderConsumableId: string,
  businessId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();

    // 1. Get the consumable record to know what to restore
    const { data: record, error: fetchError } = await supabase
      .from('order_consumables')
      .select('id, quantity, consumable_id, consumable:consumables(stock_units)')
      .eq('id', orderConsumableId)
      .single();

    if (fetchError || !record) {
      return { success: false, error: 'Registro no encontrado' };
    }

    const qtyToRestore = record.quantity;
    const consumableId = record.consumable_id;
    const consumableRelation = (record as {
      consumable?: { stock_units?: number | null } | Array<{ stock_units?: number | null }> | null;
    }).consumable;
    const consumableData = Array.isArray(consumableRelation) ? consumableRelation[0] : consumableRelation;
    const currentStock = Number(consumableData?.stock_units ?? 0);
    const newStock = currentStock + qtyToRestore;

    // 2. Restore Stock
    const { error: updateError } = await supabase
      .from('consumables')
      .update({ stock_units: newStock, updated_at: new Date().toISOString() })
      .eq('id', consumableId)
      .eq('business_id', businessId);

    if (updateError) {
      return { success: false, error: 'Error actualizando stock' };
    }

    // 3. Record Transaction
    const { error: insertError } = await supabase.from('inventory_transactions').insert({
      business_id: businessId,
      consumable_id: consumableId,
      transaction_type: 'manual_reversal',
      quantity_change_in_base: qtyToRestore,
      order_id: null, // Optional, or link to original order if we knew it easily, but standard practice for reversal
      stock_after_in_base: newStock,
      notes: `Restauración manual desde orden (ID registro: ${orderConsumableId})`
    });

    if (insertError) {
      return { success: false, error: 'Error registrando transacción' };
    }

    // 4. Delete the order_consumable record
    const { error: deleteError } = await supabase
      .from('order_consumables')
      .delete()
      .eq('id', orderConsumableId);

    if (deleteError) {
      return { success: false, error: 'Error eliminando registro de orden' };
    }

    revalidatePath(`/dashboard/businesses/${businessId}/inventory`);
    return { success: true };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: message };
  }
}
