import { createClient } from '@/lib/supabase/server'

// ============================================
// FUNCIONES DE AUTENTICACIÓN (Servidor)
// ============================================

export async function getUser() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  return user
}

export async function getTenant(userId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('tenants')
    .select('*')
    .eq('id', userId)
    .single()

  if (error) {
    return null
  }

  return data
}

export async function isAdmin(userId: string) {
  const supabase = await createClient()

  const { data } = await supabase
    .from('admin_users')
    .select('is_super_admin')
    .eq('user_id', userId)
    .single()

  return data?.is_super_admin ?? false
}

export async function getCurrentUser() {
  const user = await getUser()
  if (!user) {
    return { user: null, tenant: null }
  }

  const tenant = await getTenant(user.id)
  return { user, tenant }
}
