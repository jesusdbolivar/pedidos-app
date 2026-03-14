// PASO 4 — Tipos compartidos para dashboard de inventario
// Depende de: lib/inventory/fetch-inventory-data.ts
// Es importado por: components/businesses/business-detail-tabs.tsx

export type InventoryUnit = 'g' | 'ml' | 'unit';

export type TransactionType =
  | 'purchase'
  | 'order_deduction'
  | 'order_reversal'
  | 'manual_adjustment'
  | 'manual_addition'
  | 'manual_reversal';

export interface IngredientItem {
  id: string;
  name: string;
  stock: number;
  minStock: number;
  unit: InventoryUnit;
}

export interface ConsumableItem {
  id: string;
  name: string;
  stock: number;
}

export interface UnitTypeItem {
  id: string;
  name: string;
  baseUnit: InventoryUnit;
}

export interface TransactionItem {
  id: string;
  createdAt: string;
  transactionType: TransactionType;
  quantityChange: number;
  stockAfter: number;
  notes: string;
  itemName: string;
  itemType: 'Ingrediente' | 'Consumible';
  orderId: string | null;
  orderNumber: number | null;
  orderStatus: string | null;
}

export interface InventoryData {
  ingredients: IngredientItem[];
  consumables: ConsumableItem[];
  unitTypes: UnitTypeItem[];
  transactions: TransactionItem[];
}

export interface InventorySettings {
  isEnabled: boolean;
  deductionStatus: string;
}

export interface DashboardOrderData {
  form_data: Record<string, unknown> | null;
  form_template_id: string | null;
}

export interface DashboardData {
  productsCount: number;
  formsCount: number;
  ordersCount: number;
  uniqueCustomersCount: number;
  ingredientsCount: number;
  consumablesCount: number;
  ordersData: DashboardOrderData[];
  createdAt: string;
  contactEmail: string | null;
  contactPhone: string | null;
}

export interface BusinessDetailTabsProps {
  businessId: string;
  business: { id: string; name: string };
  dashboardData: DashboardData;
  inventoryData: InventoryData;
  inventorySettings: InventorySettings;
}
