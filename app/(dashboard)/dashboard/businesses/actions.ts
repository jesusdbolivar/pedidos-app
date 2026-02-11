'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function softDeleteBusiness(businessId: string) {
  const supabase = await createClient()

  // Usar la función de base de datos que tiene SECURITY DEFINER
  const { data, error } = await supabase.rpc('soft_delete_business', {
    business_id: businessId
  })

  if (error) {
    console.error('Error deleting business:', error)
    return { success: false, error: error.message }
  }

  if (data && !data.success) {
    return { success: false, error: data.error }
  }

  revalidatePath('/dashboard/businesses')
  return { success: true }
}

export async function restoreBusiness(businessId: string) {
  const supabase = await createClient()

  // Usar la función de base de datos que tiene SECURITY DEFINER
  const { data, error } = await supabase.rpc('restore_business', {
    business_id: businessId
  })

  if (error) {
    console.error('Error restoring business:', error)
    return { success: false, error: error.message }
  }

  if (data && !data.success) {
    return { success: false, error: data.error }
  }

  revalidatePath('/dashboard/businesses')
  return { success: true }
}
