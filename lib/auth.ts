// PASO 3 — Auth cliente con soporte de login de empleados
// Depende de: /workspaces/devcontainers/pedidos-app/app/api/auth/employee-login/route.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(auth)/login/page.tsx

import { createClient as createBrowserClient } from '@/lib/supabase/client'

// ============================================
// FUNCIONES DE AUTENTICACIÓN (Cliente)
// ============================================

export async function signUp(email: string, password: string, name: string) {
  const supabase = createBrowserClient()

  

  // 1. Crear usuario en auth
  const origin =
    process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://example.com')
  const emailRedirectTo = `${origin}/auth/callback?next=/dashboard`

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

  

  if (authError) {
    console.error('Error en auth.signUp:', authError)
    throw new Error(authError.message)
  }

  if (!authData.user) {
    console.error('No se obtuvo usuario de auth.signUp')
    throw new Error('Error al crear usuario')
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
      } catch (_e) {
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

export async function signInEmployee(slug: string, username: string, password: string) {
  const response = await fetch('/api/auth/employee-login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ slug, username, password }),
  })

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string }
    throw new Error(payload.error ?? 'No fue posible iniciar sesión como empleado')
  }

  return response.json()
}

export async function signOut() {
  const supabase = createBrowserClient()

  const { error } = await supabase.auth.signOut()

  if (error) {
    throw new Error(error.message)
  }
}
