// PASO 4 — Helper de fetch para datos de inventario
// Depende de: types/inventory-dashboard.ts
// Es importado por: app/(dashboard)/dashboard/businesses/[businessId]/page.tsx

import type { SupabaseClient } from '@supabase/supabase-js';
import type { InventoryData, InventorySettings, InventoryUnit, TransactionType } from '@/types/inventory-dashboard';

interface SettingsRow {
  is_inventory_enabled: boolean | null;
  deduction_status: string | null;
}

interface IngredientRow {
  id: string;
  name: string;
  stock_in_base_unit: number | string | null;
  min_stock_alert_in_base_unit: number | string | null;
  unit_type: { base_unit: InventoryUnit | null } | { base_unit: InventoryUnit | null }[] | null;
}

interface ConsumableRow {
  id: string;
  name: string;
  stock_units: number | string | null;
}

interface UnitTypeRow {
  id: string;
  name: string;
  base_unit: InventoryUnit;
}

interface TransactionOrderRow {
  order_number: number | null;
  status: string | null;
}

interface TransactionRow {
  id: string;
  created_at: string;
  transaction_type: TransactionType;
  quantity_change_in_base: number | string | null;
  stock_after_in_base: number | string | null;
  notes: string | null;
  order_id: string | null;
  ingredient: { name: string | null } | { name: string | null }[] | null;
  consumable: { name: string | null } | { name: string | null }[] | null;
  order: TransactionOrderRow | TransactionOrderRow[] | null;
}

function firstOrSelf<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function fetchInventoryData(
  businessId: string,
  supabase: SupabaseClient
): Promise<{ inventoryData: InventoryData; inventorySettings: InventorySettings }> {
  const [{ data: settingsRaw }, { data: ingredientsRaw }, { data: consumablesRaw }, { data: unitTypesRaw }, { data: transactionsRaw }] = await Promise.all([
    supabase
      .from('business_inventory_settings')
      .select('is_inventory_enabled, deduction_status')
      .eq('business_id', businessId)
      .single<SettingsRow>(),
    supabase
      .from('ingredients')
      .select('id, name, stock_in_base_unit, min_stock_alert_in_base_unit, unit_type:unit_types(base_unit)')
      .eq('business_id', businessId)
      .order('name')
      .returns<IngredientRow[]>(),
    supabase
      .from('consumables')
      .select('id, name, stock_units')
      .eq('business_id', businessId)
      .order('name')
      .returns<ConsumableRow[]>(),
    supabase
      .from('unit_types')
      .select('id, name, base_unit')
      .order('name')
      .returns<UnitTypeRow[]>(),
    supabase
      .from('inventory_transactions')
      .select('id, created_at, transaction_type, quantity_change_in_base, stock_after_in_base, notes, order_id, ingredient:ingredients(name), consumable:consumables(name), order:orders(order_number, status)')
      .eq('business_id', businessId)
      .order('created_at', { ascending: false })
      .limit(250)
      .returns<TransactionRow[]>(),
  ]);

  const ingredients = (ingredientsRaw ?? []).map((item) => {
    const unitRef = firstOrSelf(item.unit_type);
    return {
      id: item.id,
      name: item.name,
      stock: Number(item.stock_in_base_unit ?? 0),
      minStock: Number(item.min_stock_alert_in_base_unit ?? 0),
      unit: (unitRef?.base_unit ?? 'g') as InventoryUnit,
    };
  });

  const consumables = (consumablesRaw ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    stock: Number(item.stock_units ?? 0),
  }));

  const unitTypes = (unitTypesRaw ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    baseUnit: item.base_unit,
  }));

  const transactions = (transactionsRaw ?? []).map((item) => {
    const ingredientRef = firstOrSelf(item.ingredient);
    const consumableRef = firstOrSelf(item.consumable);
    const orderRef = firstOrSelf(item.order);

    const ingredientName = ingredientRef?.name ?? null;
    const consumableName = consumableRef?.name ?? null;

    return {
      id: item.id,
      createdAt: item.created_at,
      transactionType: item.transaction_type,
      quantityChange: Number(item.quantity_change_in_base ?? 0),
      stockAfter: Number(item.stock_after_in_base ?? 0),
      notes: item.notes ?? '',
      itemName: ingredientName ?? consumableName ?? 'Ítem',
      itemType: (ingredientName ? 'Ingrediente' : 'Consumible') as 'Ingrediente' | 'Consumible',
      orderId: item.order_id,
      orderNumber: orderRef?.order_number ?? null,
      orderStatus: orderRef?.status ?? null,
    };
  });

  return {
    inventoryData: {
      ingredients,
      consumables,
      unitTypes,
      transactions,
    },
    inventorySettings: {
      isEnabled: Boolean(settingsRaw?.is_inventory_enabled),
      deductionStatus: settingsRaw?.deduction_status ?? 'confirmed',
    },
  };
}
