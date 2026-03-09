'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function updateTenantSettings(
  tenantId: string,
  data: {
    status: 'active' | 'suspended' | 'inactive'
    max_businesses: number
    max_products_per_business: number
    max_forms_per_business: number
    max_orders_per_month: number
    additional_orders: number
    max_product_images: number
    max_business_images: number  // nuevo
    feature_custom_form_builder: boolean
    feature_email_notifications: boolean
    feature_telegram_notifications: boolean
    feature_google_chat_notifications: boolean
    feature_wholesale_forms: boolean
    feature_realtime_enabled: boolean
    feature_multiple_businesses: boolean
  }
) {
  const supabase = await createClient()

  // Verificar que el usuario es superadmin
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'No autenticado' }
  }

  const { data: adminUser } = await supabase
    .from('admin_users')
    .select('is_super_admin')
    .eq('user_id', user.id)
    .single()

  if (!adminUser?.is_super_admin) {
    return { error: 'No autorizado' }
  }

  // Actualizar estado del tenant
  const { error: tenantError } = await supabase
    .from('tenants')
    .update({ status: data.status })
    .eq('id', tenantId)

  if (tenantError) {
    console.error('Error updating tenant:', tenantError)
    return { error: tenantError.message }
  }

  // Actualizar feature flags
  const { status, ...flagsData } = data
  const { error: flagsError } = await supabase
    .from('feature_flags')
    .upsert({
      tenant_id: tenantId,
      ...flagsData,
      updated_at: new Date().toISOString()
    }, { onConflict: 'tenant_id' })

  if (flagsError) {
    console.error('Error updating feature flags:', flagsError)
    return { error: flagsError.message }
  }

  revalidatePath('/dashboard/admin/tenants')
  return { success: true }
}
