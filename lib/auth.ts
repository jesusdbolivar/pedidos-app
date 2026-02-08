import { createClient as createBrowserClient } from '@/lib/supabase/client'
import { createClient as createServerClient } from '@/lib/supabase/server'

// ============================================
// FUNCIONES DE AUTENTICACIÓN (Cliente)
// ============================================

export async function signUp(email: string, password: string, name: string) {
  const supabase = createBrowserClient()

  // 1. Crear usuario en auth
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email,
    password,
  })

  if (authError) {
    throw new Error(authError.message)
  }

  if (!authData.user) {
    throw new Error('Error al crear usuario')
  }

  // 2. Crear tenant
  const { error: tenantError } = await supabase
    .from('tenants')
    .insert({
      id: authData.user.id,
      email,
      name,
    })

  if (tenantError) {
    throw new Error(tenantError.message)
  }

  return { user: authData.user }
}

export async function signIn(email: string, password: string) {
  const supabase = createBrowserClient()

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    throw new Error(error.message)
  }

  return { user: data.user }
}

export async function signOut() {
  const supabase = createBrowserClient()

  const { error } = await supabase.auth.signOut()

  if (error) {
    throw new Error(error.message)
  }
}

// ============================================
// FUNCIONES DE AUTENTICACIÓN (Servidor)
// ============================================

export async function getUser() {
  const supabase = await createServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  return user
}

export async function getTenant(userId: string) {
  const supabase = await createServerClient()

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
  const supabase = await createServerClient()

  const { data } = await supabase
    .from('admin_users')
    .select('is_super_admin')
    .eq('user_id', userId)
    .single()

  return data?.is_super_admin ?? false
}
