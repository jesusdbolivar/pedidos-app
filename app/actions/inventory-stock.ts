'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

export async function adjustInventoryStock(
  businessId: string,
  itemId: string,
  itemType: 'ingredient' | 'consumable',
  newQuantityInBase: number,
  reason: string
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!reason || reason.trim().length === 0) {
      return { success: false, error: 'La justificación (motivo) es obligatoria.' };
    }

    const supabase = await createClient();

    let currentStock = 0;
    
    // Get current stock
    if (itemType === 'ingredient') {
      const { data, error } = await supabase
        .from('ingredients')
        .select('stock_in_base_unit')
        .eq('id', itemId)
        .eq('business_id', businessId)
        .single();
      if (error || !data) return { success: false, error: 'Ingrediente no encontrado' };
      currentStock = data.stock_in_base_unit || 0;
    } else {
      const { data, error } = await supabase
        .from('consumables')
        .select('stock_units')
        .eq('id', itemId)
        .eq('business_id', businessId)
        .single();
      if (error || !data) return { success: false, error: 'Consumible no encontrado' };
      currentStock = data.stock_units || 0;
    }

    const difference = newQuantityInBase - currentStock;
    if (difference === 0) {
      return { success: true }; // No change
    }

    // Update stock
    if (itemType === 'ingredient') {
      const { error } = await supabase
        .from('ingredients')
        .update({ stock_in_base_unit: newQuantityInBase, updated_at: new Date().toISOString() })
        .eq('id', itemId)
        .eq('business_id', businessId);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase
        .from('consumables')
        .update({ stock_units: newQuantityInBase, updated_at: new Date().toISOString() })
        .eq('id', itemId)
        .eq('business_id', businessId);
      if (error) throw new Error(error.message);
    }

    // Register transaction
    const { error: txnError } = await supabase
      .from('inventory_transactions')
      .insert({
        business_id: businessId,
        ingredient_id: itemType === 'ingredient' ? itemId : null,
        consumable_id: itemType === 'consumable' ? itemId : null,
        transaction_type: 'manual_adjustment',
        quantity_change_in_base: difference,
        stock_after_in_base: newQuantityInBase,
        notes: `Ajuste manual: ${reason}`
      });

    if (txnError) throw new Error(txnError.message);

    revalidatePath(`/dashboard/businesses/${businessId}/inventory`);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
