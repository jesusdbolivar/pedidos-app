// PASO 2 — Packaging resolution domain service
// Depende de: N/A
// Es importado por: app/actions/inventory.ts

export interface OrderItem {
  product_base_id: string;
  variant_id: string | null;
  quantity: number;
}

export interface PackagingPlan {
  consumable_id: string;
  quantity_to_deduct: number;
  group_key: string;
  resolution_detail: {
    total_items: number;
    items_per_package: number;
    raw_packages: number;
  };
}

export interface PackagingGroup {
  group_key: string;
  consumable_id: string;
  items_per_package: number;
  consumable_quantity: number;
  total_items: number;
}

export interface VariantPackagingOverride {
  variant_id: string;
  consumable_id: string;
  items_per_package: number;
}

export interface ProductPackagingRule {
  product_base_id: string;
  consumable_id: string;
  items_per_package: number;
  consumable_quantity: number;
  shared_group_id: string | null;
}

export class InsufficientStockError extends Error {
  consumableId: string;
  currentStock: number;
  required: number;

  // Holds consumable stock details for failed deductions.
  constructor(consumableId: string, currentStock: number, required: number) {
    super(`Insufficient stock for consumable ${consumableId}`);
    this.name = 'InsufficientStockError';
    this.consumableId = consumableId;
    this.currentStock = currentStock;
    this.required = required;
  }
}

function clampItemsPerPackage(itemsPerPackage: number): number {
  // Normalize items per package to avoid division by zero.
  if (!Number.isFinite(itemsPerPackage) || itemsPerPackage <= 0) return 1;
  return Math.floor(itemsPerPackage);
}

function clampConsumableQuantity(consumableQuantity: number): number {
  // Normalize consumable quantity to a valid positive integer.
  if (!Number.isFinite(consumableQuantity) || consumableQuantity <= 0) return 1;
  return Math.floor(consumableQuantity);
}

function buildPlanFromGroup(group: PackagingGroup): PackagingPlan {
  // Convert a packaging group into a finalized deduction plan.
  const itemsPerPackage = clampItemsPerPackage(group.items_per_package);
  const consumableQuantity = clampConsumableQuantity(group.consumable_quantity);
  const rawPackages = group.total_items / itemsPerPackage;
  const packagesNeeded = Math.ceil(rawPackages);
  const quantityToDeduct = packagesNeeded * consumableQuantity;

  return {
    consumable_id: group.consumable_id,
    quantity_to_deduct: quantityToDeduct,
    group_key: group.group_key,
    resolution_detail: {
      total_items: group.total_items,
      items_per_package: itemsPerPackage,
      raw_packages: rawPackages,
    },
  };
}

export class PackagingResolutionService {
  // Resolve consumable deductions from order items and packaging rules.
  buildPackagingPlan(
    orderItems: OrderItem[],
    productPackaging: ProductPackagingRule[],
    variantOverrides: VariantPackagingOverride[]
  ): PackagingPlan[] {
    const variantOverridesById = new Map<string, VariantPackagingOverride[]>();
    for (const override of variantOverrides) {
      const current = variantOverridesById.get(override.variant_id) ?? [];
      current.push(override);
      variantOverridesById.set(override.variant_id, current);
    }

    const baseTotals = new Map<string, number>();
    const overrideTotals = new Map<string, number>();
    const variantToProductBase = new Map<string, string>();

    for (const item of orderItems) {
      if (item.variant_id) {
        variantToProductBase.set(item.variant_id, item.product_base_id);
      }

      const overrideExists = !!(item.variant_id && variantOverridesById.has(item.variant_id));
      if (overrideExists && item.variant_id) {
        const current = overrideTotals.get(item.variant_id) ?? 0;
        overrideTotals.set(item.variant_id, current + item.quantity);
        continue;
      }

      const current = baseTotals.get(item.product_base_id) ?? 0;
      baseTotals.set(item.product_base_id, current + item.quantity);
    }

    const groupTotals = new Map<string, number>();
    const groupSeenProducts = new Map<string, Set<string>>();

    for (const rule of productPackaging) {
      const groupKey = rule.shared_group_id ?? rule.product_base_id;
      const seen = groupSeenProducts.get(groupKey) ?? new Set<string>();
      if (!seen.has(rule.product_base_id)) {
        const baseQty = baseTotals.get(rule.product_base_id) ?? 0;
        const currentTotal = groupTotals.get(groupKey) ?? 0;
        groupTotals.set(groupKey, currentTotal + baseQty);
        seen.add(rule.product_base_id);
        groupSeenProducts.set(groupKey, seen);
      }
    }

    const plans: PackagingPlan[] = [];

    for (const rule of productPackaging) {
      const groupKey = rule.shared_group_id ?? rule.product_base_id;
      const totalItems = groupTotals.get(groupKey) ?? 0;
      if (totalItems <= 0) continue;

      const group: PackagingGroup = {
        group_key: groupKey,
        consumable_id: rule.consumable_id,
        items_per_package: rule.items_per_package,
        consumable_quantity: rule.consumable_quantity,
        total_items: totalItems,
      };

      plans.push(buildPlanFromGroup(group));
    }

    for (const [variantId, overrides] of variantOverridesById) {
      const totalItems = overrideTotals.get(variantId) ?? 0;
      if (totalItems <= 0) continue;

      const productBaseId = variantToProductBase.get(variantId);
      const groupKey = productBaseId ?? variantId;

      for (const override of overrides) {
        const group: PackagingGroup = {
          group_key: groupKey,
          consumable_id: override.consumable_id,
          items_per_package: override.items_per_package,
          consumable_quantity: 1,
          total_items: totalItems,
        };

        plans.push(buildPlanFromGroup(group));
      }
    }

    return plans;
  }
}
