import { createClient as createBrowserClient } from '@/lib/supabase/client'

// ============================================
// FUNCIONES DE AUTENTICACIÓN (Cliente)
// ============================================

export async function signUp(email: string, password: string, name: string) {
  const supabase = createBrowserClient()

  console.log('1. Iniciando registro...', { email, name })

  // 1. Crear usuario en auth
  const emailRedirectTo =
    process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://example.com')

  const { data: authData, error: authError } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo,
      data: {
        full_name: name,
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

  console.log('3. Usuario creado exitosamente')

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
  // Verificar estado del usuario
  if (data.user) {
    const { data: tenant, error: tenantError } = await supabase
      .from('tenants')
      .select('status')
      .eq('id', data.user.id)
      .maybeSingle()

    if (tenantError) {
      // Mejor detalle de logging para facilitar debug (puede venir como objeto vacío)
      try {
        console.error(
          'Error verificando estado del usuario:',
          JSON.stringify(tenantError, Object.getOwnPropertyNames(tenantError))
        )
      } catch (e) {
        console.error('Error verificando estado del usuario (no serializable):', tenantError)
      }
    }

    if (tenant && tenant.status !== 'active') {
      await supabase.auth.signOut()
      if (tenant.status === 'suspended') {
        throw new Error('Tu cuenta ha sido suspendida. Contacta al soporte.')
      } else {
        throw new Error('Tu cuenta está inactiva.')
      }
    }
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
