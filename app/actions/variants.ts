'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

export async function getProductVariants(productId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('product_variants')
    .select('*')
    .eq('product_id', productId)
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  return data;
}

export async function createVariant(
  productId: string,
  businessId: string, // para el revalidate
  data: {
    name: string;
    description?: string;
    price_override?: number | null;
    is_active?: boolean;
    display_order?: number;
  },
  cloneRecipeFromBase: boolean = false
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    
    // Insert Variant
    const { data: variant, error: insertError } = await supabase
      .from('product_variants')
      .insert({
        product_id: productId,
        name: data.name,
        description: data.description,
        price_override: data.price_override,
        is_active: data.is_active ?? true,
        display_order: data.display_order ?? 0
      })
      .select('id')
      .single();

    if (insertError) {
      if (insertError.code === '23505') return { success: false, error: 'Ya existe una variante con este nombre.' };
      return { success: false, error: insertError.message };
    }

    // Clone recipe if requested
    if (cloneRecipeFromBase && variant) {
      // Clone ingredients
      const { data: baseIngs } = await supabase
        .from('product_ingredients')
        .select('ingredient_id, quantity_in_base_unit')
        .eq('product_id', productId)
        .is('variant_id', null);

      if (baseIngs && baseIngs.length > 0) {
        const newIngs = baseIngs.map(ing => ({
          product_id: productId,
          variant_id: variant.id,
          ingredient_id: ing.ingredient_id,
          quantity_in_base_unit: ing.quantity_in_base_unit
        }));
        await supabase.from('product_ingredients').insert(newIngs);
      }

      // Clone consumables
      const { data: baseCons } = await supabase
        .from('product_consumables')
        .select('consumable_id, consumable_quantity, applies_to_product_qty, applies_on')
        .eq('product_id', productId)
        .is('variant_id', null);

      if (baseCons && baseCons.length > 0) {
        const newCons = baseCons.map(cons => ({
          product_id: productId,
          variant_id: variant.id,
          consumable_id: cons.consumable_id,
          consumable_quantity: cons.consumable_quantity,
          applies_to_product_qty: cons.applies_to_product_qty,
          applies_on: cons.applies_on
        }));
        await supabase.from('product_consumables').insert(newCons);
      }
    }

    revalidatePath(`/dashboard/businesses/${businessId}/products/${productId}`);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function updateVariant(
  variantId: string,
  businessId: string,
  productId: string,
  data: {
    name?: string;
    description?: string;
    price_override?: number | null;
    is_active?: boolean;
    display_order?: number;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from('product_variants')
      .update({
        ...data,
        updated_at: new Date().toISOString()
      })
      .eq('id', variantId);

    if (error) {
       if (error.code === '23505') return { success: false, error: 'Ya existe una variante con este nombre.' };
       return { success: false, error: error.message };
    }

    revalidatePath(`/dashboard/businesses/${businessId}/products/${productId}`);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function deleteVariant(
  variantId: string,
  businessId: string,
  productId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from('product_variants')
      .delete()
      .eq('id', variantId);

    if (error) return { success: false, error: error.message };

    revalidatePath(`/dashboard/businesses/${businessId}/products/${productId}`);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function reorderVariants(
  productId: string,
  businessId: string,
  variantIds: string[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    // Using simple loop, fine for small arrays
    for (let i = 0; i < variantIds.length; i++) {
        await supabase
            .from('product_variants')
            .update({ display_order: i })
            .eq('id', variantIds[i]);
    }
    revalidatePath(`/dashboard/businesses/${businessId}/products/${productId}`);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
