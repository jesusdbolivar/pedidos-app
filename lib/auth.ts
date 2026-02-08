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
