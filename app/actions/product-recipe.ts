'use server';

// PASO 5 — Receta por producto/variante (BOM)
// Depende de: components/products/product-recipe-manager.tsx
// Es importado por: components/products/product-recipe-manager.tsx

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

const APPLIES_ON_VALUES = ['always', 'delivery', 'pickup', 'takeaway', 'dine_in'] as const;

type AppliesOn = (typeof APPLIES_ON_VALUES)[number];

async function validateVariantOwnership(
  supabase: Awaited<ReturnType<typeof createClient>>,
  productId: string,
  variantId: string | null
): Promise<boolean> {
  if (!variantId) return true;
  const { data, error } = await supabase
    .from('product_variants')
    .select('id')
    .eq('id', variantId)
    .eq('product_id', productId)
    .single();
  return !error && !!data;
}

export async function addProductIngredientRule(input: {
  businessId: string;
  productId: string;
  variantId: string | null;
  ingredientId: string;
  quantityInBaseUnit: number;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const { businessId, productId, variantId, ingredientId, quantityInBaseUnit } = input;
    if (!businessId || !productId || !ingredientId) return { success: false, error: 'Datos incompletos' };
    if (!(quantityInBaseUnit > 0)) return { success: false, error: 'La cantidad debe ser mayor a 0' };

    const supabase = await createClient();

    const variantOk = await validateVariantOwnership(supabase, productId, variantId);
    if (!variantOk) return { success: false, error: 'La variante no pertenece al producto' };

    const { data: ingredient } = await supabase
      .from('ingredients')
      .select('id')
      .eq('id', ingredientId)
      .eq('business_id', businessId)
      .single();

    if (!ingredient) return { success: false, error: 'Ingrediente no válido para este negocio' };

    const { error } = await supabase.from('product_ingredients').insert({
      product_id: productId,
      variant_id: variantId,
      ingredient_id: ingredientId,
      quantity_in_base_unit: quantityInBaseUnit,
    });

    if (error) return { success: false, error: error.message };

    revalidatePath(`/dashboard/businesses/${businessId}/products/${productId}/variants`);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Error inesperado' };
  }
}

export async function removeProductIngredientRule(input: {
  businessId: string;
  productId: string;
  ruleId: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const { businessId, productId, ruleId } = input;
    if (!businessId || !productId || !ruleId) return { success: false, error: 'Datos incompletos' };

    const supabase = await createClient();
    const { error } = await supabase.from('product_ingredients').delete().eq('id', ruleId).eq('product_id', productId);
    if (error) return { success: false, error: error.message };

    revalidatePath(`/dashboard/businesses/${businessId}/products/${productId}/variants`);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Error inesperado' };
  }
}

export async function addProductConsumableRule(input: {
  businessId: string;
  productId: string;
  variantId: string | null;
  consumableId: string;
  consumableQuantity: number;
  appliesToProductQty: number;
  appliesOn: string[];
}): Promise<{ success: boolean; error?: string }> {
  try {
    const {
      businessId,
      productId,
      variantId,
      consumableId,
      consumableQuantity,
      appliesToProductQty,
      appliesOn,
    } = input;

    if (!businessId || !productId || !consumableId) return { success: false, error: 'Datos incompletos' };
    if (!(consumableQuantity > 0)) return { success: false, error: 'La cantidad de consumible debe ser mayor a 0' };
    if (!(appliesToProductQty > 0)) return { success: false, error: 'La regla por cantidad debe ser mayor a 0' };
    
    // Validate values inside array
    const isValid = appliesOn.every(val => APPLIES_ON_VALUES.includes(val as any));
    if (!isValid) return { success: false, error: 'Regla applies_on inválida (valores desconocidos)' };

    const supabase = await createClient();

    const variantOk = await validateVariantOwnership(supabase, productId, variantId);
    if (!variantOk) return { success: false, error: 'La variante no pertenece al producto' };

    const { data: consumable } = await supabase
      .from('consumables')
      .select('id')
      .eq('id', consumableId)
      .eq('business_id', businessId)
      .single();

    if (!consumable) return { success: false, error: 'Consumible no válido para este negocio' };

    const { error } = await supabase.from('product_consumables').insert({
      product_id: productId,
      variant_id: variantId,
      consumable_id: consumableId,
      consumable_quantity: consumableQuantity,
      applies_to_product_qty: appliesToProductQty,
      applies_on: appliesOn,
    });

    if (error) return { success: false, error: error.message };

    revalidatePath(`/dashboard/businesses/${businessId}/products/${productId}/variants`);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Error inesperado' };
  }
}

export async function removeProductConsumableRule(input: {
  businessId: string;
  productId: string;
  ruleId: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const { businessId, productId, ruleId } = input;
    if (!businessId || !productId || !ruleId) return { success: false, error: 'Datos incompletos' };

    const supabase = await createClient();
    const { error } = await supabase.from('product_consumables').delete().eq('id', ruleId).eq('product_id', productId);
    if (error) return { success: false, error: error.message };

    revalidatePath(`/dashboard/businesses/${businessId}/products/${productId}/variants`);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Error inesperado' };
  }
}
export async function saveProductRulesBatch(input: {
  businessId: string;
  productId: string;
  ingredients: { variant_id: string | null; ingredient_id: string; quantity_in_base_unit: number }[];
  consumables: { variant_id: string | null; consumable_id: string; consumable_quantity: number; applies_to_product_qty: number; applies_on: string[] }[];
}): Promise<{ success: boolean; error?: string }> {
  try {
    const { businessId, productId, ingredients, consumables } = input;
    if (!businessId || !productId) return { success: false, error: 'Faltan datos' };
    
    const supabase = await createClient();
    
    // First clear all existing
    const { error: err1 } = await supabase.from('product_ingredients').delete().eq('product_id', productId);
    if (err1) return { success: false, error: err1.message };
    
    const { error: err2 } = await supabase.from('product_consumables').delete().eq('product_id', productId);
    if (err2) return { success: false, error: err2.message };
    
    if (ingredients.length > 0) {
      const { error: err3 } = await supabase.from('product_ingredients').insert(
        ingredients.map((r) => ({ ...r, product_id: productId }))
      );
      if (err3) return { success: false, error: err3.message };
    }
    
    if (consumables.length > 0) {
      const { error: err4 } = await supabase.from('product_consumables').insert(
        consumables.map((r) => ({ ...r, product_id: productId }))
      );
      if (err4) return { success: false, error: err4.message };
    }
    
    revalidatePath(`/dashboard/businesses/${businessId}/products/${productId}/variants`);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Error guardando reglas' };
  }
}
