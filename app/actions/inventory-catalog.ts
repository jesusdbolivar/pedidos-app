'use server';

// PASO 5 — Edición y eliminación de ingredientes/consumibles
// Depende de: components/inventory/inventory-dashboard-client.tsx
// Es importado por: components/inventory/inventory-dashboard-client.tsx

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export async function createIngredient(input: {
  businessId: string;
  name: string;
  unitTypeId: string;
  initialStockInBase: number;
  minStockAlertInBase: number;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const { businessId, name, unitTypeId, initialStockInBase, minStockAlertInBase } = input;
    if (!businessId || !unitTypeId) return { success: false, error: 'Datos incompletos' };
    if (!name.trim()) return { success: false, error: 'El nombre es obligatorio' };

    const supabase = await createClient();

    const { error } = await supabase.from('ingredients').insert({
      business_id: businessId,
      name: name.trim(),
      unit_type_id: unitTypeId,
      stock_in_base_unit: Number(initialStockInBase || 0),
      min_stock_alert_in_base_unit: Number(minStockAlertInBase || 0),
    });

    if (error) return { success: false, error: error.message };

    revalidatePath(`/dashboard/businesses/${businessId}/inventory`);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Error inesperado' };
  }
}

export async function createConsumable(input: {
  businessId: string;
  name: string;
  initialStockUnits: number;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const { businessId, name, initialStockUnits } = input;
    if (!businessId) return { success: false, error: 'Negocio inválido' };
    if (!name.trim()) return { success: false, error: 'El nombre es obligatorio' };

    const supabase = await createClient();
    const { error } = await supabase.from('consumables').insert({
      business_id: businessId,
      name: name.trim(),
      stock_units: Number(initialStockUnits || 0),
    });

    if (error) return { success: false, error: error.message };

    revalidatePath(`/dashboard/businesses/${businessId}/inventory`);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Error inesperado' };
  }
}

export async function updateIngredientAlert(input: {
  businessId: string;
  ingredientId: string;
  minStockAlertInBase: number;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const { businessId, ingredientId, minStockAlertInBase } = input;
    if (!businessId || !ingredientId) return { success: false, error: 'Datos incompletos' };

    const supabase = await createClient();
    const { error } = await supabase
      .from('ingredients')
      .update({ min_stock_alert_in_base_unit: Number(minStockAlertInBase || 0), updated_at: new Date().toISOString() })
      .eq('id', ingredientId)
      .eq('business_id', businessId);

    if (error) return { success: false, error: error.message };

    revalidatePath(`/dashboard/businesses/${businessId}/inventory`);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Error inesperado' };
  }
}

export async function updateIngredient(input: {
  businessId: string;
  ingredientId: string;
  name: string;
  unitTypeId: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const { businessId, ingredientId, name, unitTypeId } = input;
    if (!businessId || !ingredientId || !unitTypeId) {
      return { success: false, error: 'Datos incompletos' };
    }
    if (!name.trim()) return { success: false, error: 'El nombre es obligatorio' };

    const supabase = await createClient();
    const { error } = await supabase
      .from('ingredients')
      .update({
        name: name.trim(),
        unit_type_id: unitTypeId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', ingredientId)
      .eq('business_id', businessId);

    if (error) return { success: false, error: error.message };

    revalidatePath(`/dashboard/businesses/${businessId}/inventory`);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Error inesperado' };
  }
}

export async function deleteIngredient(input: {
  businessId: string;
  ingredientId: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const { businessId, ingredientId } = input;
    if (!businessId || !ingredientId) return { success: false, error: 'Datos incompletos' };

    const supabase = await createClient();
    const { error } = await supabase
      .from('ingredients')
      .delete()
      .eq('id', ingredientId)
      .eq('business_id', businessId);

    if (error) {
      if (error.message.toLowerCase().includes('foreign key')) {
        return {
          success: false,
          error: 'No se puede eliminar: este ingrediente está en uso por una receta o historial.',
        };
      }
      return { success: false, error: error.message };
    }

    revalidatePath(`/dashboard/businesses/${businessId}/inventory`);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Error inesperado' };
  }
}

export async function updateConsumable(input: {
  businessId: string;
  consumableId: string;
  name: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const { businessId, consumableId, name } = input;
    if (!businessId || !consumableId) return { success: false, error: 'Datos incompletos' };
    if (!name.trim()) return { success: false, error: 'El nombre es obligatorio' };

    const supabase = await createClient();
    const { error } = await supabase
      .from('consumables')
      .update({
        name: name.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', consumableId)
      .eq('business_id', businessId);

    if (error) return { success: false, error: error.message };

    revalidatePath(`/dashboard/businesses/${businessId}/inventory`);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Error inesperado' };
  }
}

export async function deleteConsumable(input: {
  businessId: string;
  consumableId: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const { businessId, consumableId } = input;
    if (!businessId || !consumableId) return { success: false, error: 'Datos incompletos' };

    const supabase = await createClient();
    const { error } = await supabase
      .from('consumables')
      .delete()
      .eq('id', consumableId)
      .eq('business_id', businessId);

    if (error) {
      if (error.message.toLowerCase().includes('foreign key')) {
        return {
          success: false,
          error: 'No se puede eliminar: este insumo está en uso por una receta o historial.',
        };
      }
      return { success: false, error: error.message };
    }

    revalidatePath(`/dashboard/businesses/${businessId}/inventory`);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Error inesperado' };
  }
}
