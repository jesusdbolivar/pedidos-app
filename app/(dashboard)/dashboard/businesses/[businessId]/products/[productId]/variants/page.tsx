// PASO 5 — Pantalla de variantes + receta por variante
// Depende de: components/products/product-recipe-manager.tsx
// Es importado por: components/products/product-list.tsx

import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import { VariantsClientManager } from '@/components/products/variants-client-manager';
import { ProductRecipeManager } from '@/components/products/product-recipe-manager';

export default async function ProductVariantsPage({
  params,
}: {
  params: { businessId: string; productId: string };
}) {
  const supabase = await createClient();
  const { businessId, productId } = await params;

  // Verify product belongs to business
  const { data: product, error: productError } = await supabase
    .from('products')
    .select('id, name, form_template_ids')
    .eq('id', productId)
    .eq('business_id', businessId)
    .single();

  if (productError || !product) {
    return notFound();
  }

  // Get variants
  const { data: variants } = await supabase
    .from('product_variants')
    .select('*')
    .eq('product_id', productId)
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: true });

  const { data: settings } = await supabase
    .from('business_inventory_settings')
    .select('is_inventory_enabled')
    .eq('business_id', businessId)
    .single();

  const inventoryEnabled = Boolean(settings?.is_inventory_enabled);

  // Check if product has base recipe
  const { count: ingredientsCount } = await supabase
    .from('product_ingredients')
    .select('*', { count: 'exact', head: true })
    .eq('product_id', productId)
    .is('variant_id', null);

  const hasBaseRecipe = (ingredientsCount || 0) > 0;

  const [{ data: ingredients }, { data: consumables }, { data: ingredientRulesRaw }, { data: consumableRulesRaw }] = await Promise.all([
    inventoryEnabled
      ? supabase
          .from('ingredients')
          .select('id, name, unit_type:unit_types(base_unit)')
          .eq('business_id', businessId)
          .order('name')
      : Promise.resolve({ data: [] as any[] }),
    inventoryEnabled
      ? supabase
          .from('consumables')
          .select('id, name')
          .eq('business_id', businessId)
          .order('name')
      : Promise.resolve({ data: [] as any[] }),
    inventoryEnabled
      ? supabase
          .from('product_ingredients')
          .select('id, variant_id, ingredient_id, quantity_in_base_unit, ingredient:ingredients(name, unit_type:unit_types(base_unit))')
          .eq('product_id', productId)
      : Promise.resolve({ data: [] as any[] }),
    inventoryEnabled
      ? supabase
          .from('product_consumables')
          .select('id, variant_id, consumable_id, consumable_quantity, applies_to_product_qty, applies_on, consumable:consumables(name)')
          .eq('product_id', productId)
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const ingredientOptions = (ingredients || []).map((item: any) => ({
    id: item.id,
    name: item.name,
    baseUnit: (item.unit_type?.base_unit || 'g') as 'g' | 'ml' | 'unit',
  }));

  const consumableOptions = (consumables || []).map((item: any) => ({
    id: item.id,
    name: item.name,
  }));

  const ingredientRules = (ingredientRulesRaw || []).map((rule: any) => ({
    id: rule.id,
    variant_id: rule.variant_id,
    ingredient_id: rule.ingredient_id,
    quantity_in_base_unit: Number(rule.quantity_in_base_unit || 0),
    ingredient_name: rule.ingredient?.name || 'Ingrediente',
    ingredient_unit: (rule.ingredient?.unit_type?.base_unit || 'g') as 'g' | 'ml' | 'unit',
  }));

  const consumableRules = (consumableRulesRaw || []).map((rule: any) => ({
    id: rule.id,
    variant_id: rule.variant_id,
    consumable_id: rule.consumable_id,
    consumable_quantity: Number(rule.consumable_quantity || 0),
    applies_to_product_qty: Number(rule.applies_to_product_qty || 1),
    applies_on: Array.isArray(rule.applies_on) ? rule.applies_on : [rule.applies_on || 'always'],
    consumable_name: rule.consumable?.name || 'Consumible',
  }));

  return (
    <div className="container mx-auto p-6 max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Variantes: {product.name}</h1>
        <p className="text-muted-foreground mt-2">
          Configura opciones como tamaños o colores para este producto.
        </p>
      </div>

      <VariantsClientManager
        businessId={businessId}
        productId={productId}
        initialVariants={variants || []}
        hasBaseRecipe={hasBaseRecipe}
      />

      {inventoryEnabled && (
        <ProductRecipeManager
          businessId={businessId}
          productId={productId}
          variants={(variants || []).map((v: any) => ({ id: v.id, name: v.name }))}
          ingredientOptions={ingredientOptions}
          consumableOptions={consumableOptions}
          ingredientRules={ingredientRules}
          consumableRules={consumableRules}
        />
      )}
    </div>
  );
}
