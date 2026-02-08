import { createClient as createBrowserClient } from '@/lib/supabase/client'

// ============================================
// FUNCIONES DE AUTENTICACIÓN (Cliente)
// ============================================

export async function signUp(email: string, password: string, name: string) {
  const supabase = createBrowserClient()

  console.log('1. Iniciando registro...', { email, name })

  // 1. Crear usuario en auth
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        name,
      },
    },
  })

  console.log('2. Resultado auth.signUp:', { authData, authError })

  if (authError) {
    console.error('Error en auth.signUp:', authError)
    throw new Error(authError.message)
  }

  if (!authData.user) {
    console.error('No se obtuvo usuario de auth.signUp')
    throw new Error('Error al crear usuario')
  }

  console.log('3. Usuario creado en auth, ahora creando tenant...', authData.user.id)

  // 2. Crear tenant
  const { data: tenantData, error: tenantError } = await supabase
    .from('tenants')
    .insert({
      id: authData.user.id,
      email,
      name,
    })
    .select()

  console.log('4. Resultado insert tenant:', { tenantData, tenantError })

  if (tenantError) {
    console.error('Error al crear tenant:', tenantError)
    throw new Error(tenantError.message)
  }

  console.log('5. Registro completado exitosamente')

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
