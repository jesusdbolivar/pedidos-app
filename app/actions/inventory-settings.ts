'use server';

// PASO 3 — Configuración visible de inventario en frontend
// Depende de: app/(dashboard)/dashboard/businesses/[businessId]/inventory/page.tsx
// Es importado por: components/inventory/inventory-dashboard-client.tsx

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

const ALLOWED_DEDUCTION_STATUS = ['pending', 'confirmed', 'preparing', 'ready', 'delivered', 'completed'];

export async function updateInventorySettings(
  businessId: string,
  isInventoryEnabled: boolean,
  deductionStatus: string
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!businessId) return { success: false, error: 'Negocio inválido' };
    if (!ALLOWED_DEDUCTION_STATUS.includes(deductionStatus)) {
      return { success: false, error: 'Estado de deducción inválido' };
    }

    const supabase = await createClient();

    const { error } = await supabase
      .from('business_inventory_settings')
      .upsert(
        {
          business_id: businessId,
          is_inventory_enabled: isInventoryEnabled,
          deduction_status: deductionStatus,
        },
        { onConflict: 'business_id' }
      );

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath(`/dashboard/businesses/${businessId}/inventory`);
    revalidatePath(`/dashboard/businesses/${businessId}`);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Error desconocido' };
  }
}
