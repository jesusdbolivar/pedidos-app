// PASO 3 — Middleware de sesión para owner/employee con negocio activo
// Depende de: @supabase/ssr
// Es importado por: /workspaces/devcontainers/pedidos-app/middleware.ts

import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Rutas de autenticación (solo para usuarios NO logueados)
const AUTH_ROUTES = ['/login', '/register', '/forgot-password']
const ACTIVE_BUSINESS_COOKIE = 'active_business_id'

function extractBusinessIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/dashboard\/businesses\/([^/]+)/)
  return match?.[1] ?? null
}

export async function updateSession(request: NextRequest) {
  const supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value)
            supabaseResponse.cookies.set(name, value, options)
          })
        },
      },
    }
  )

  // IMPORTANT: Avoid writing any logic between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname

  // --- Usuarios NO autenticados ---
  if (!user) {
    // Proteger todas las rutas del dashboard
    if (pathname.startsWith('/dashboard')) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }
    // Permitir acceso a rutas públicas y de auth
    return supabaseResponse
  }

  const { data: employeeUser } = await supabase
    .from('employees')
    .select('id, status')
    .eq('id', user.id)
    .maybeSingle()

  const isActiveEmployee = Boolean(employeeUser && employeeUser.status === 'active')

  // --- Usuarios autenticados ---

  // Redirigir fuera de rutas de auth (ya están logueados)
  if (AUTH_ROUTES.some(route => pathname === route || pathname.startsWith(route + '/'))) {
    const url = request.nextUrl.clone()
    url.pathname = isActiveEmployee ? '/employee' : '/dashboard'
    return NextResponse.redirect(url)
  }

  if (pathname.startsWith('/dashboard') && isActiveEmployee) {
    const url = request.nextUrl.clone()
    url.pathname = '/employee'
    return NextResponse.redirect(url)
  }

  // Proteger rutas de admin - solo superadmins pueden acceder
  if (pathname.startsWith('/dashboard/admin')) {
    const { data: adminUser } = await supabase
      .from('admin_users')
      .select('is_super_admin')
      .eq('user_id', user.id)
      .single()

    if (!adminUser?.is_super_admin) {
      const url = request.nextUrl.clone()
      url.pathname = '/dashboard'
      return NextResponse.redirect(url)
    }
  }

  // Verificar estado del tenant para cualquier usuario en dashboard
  if (pathname.startsWith('/dashboard')) {
    const { data: tenant } = await supabase
      .from('tenants')
      .select('status')
      .eq('id', user.id)
      .maybeSingle()

    if (tenant && tenant.status !== 'active') {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('error', 'suspended')
      return NextResponse.redirect(url)
    }

    if (!tenant && !isActiveEmployee) {
      if (!employeeUser || employeeUser.status !== 'active') {
        const url = request.nextUrl.clone()
        url.pathname = '/login'
        url.searchParams.set('error', 'forbidden')
        return NextResponse.redirect(url)
      }
    }

    const pathBusinessId = extractBusinessIdFromPath(pathname)
    const cookieBusinessId = request.cookies.get(ACTIVE_BUSINESS_COOKIE)?.value ?? null
    const candidateBusinessId = pathBusinessId ?? cookieBusinessId

    if (candidateBusinessId) {
      const { data: business } = await supabase
        .from('businesses')
        .select('id, tenant_id')
        .eq('id', candidateBusinessId)
        .maybeSingle()

      if (business) {
        const isOwner = business.tenant_id === user.id

        if (isOwner) {
          supabaseResponse.cookies.set(ACTIVE_BUSINESS_COOKIE, business.id, {
            httpOnly: true,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
            path: '/',
            maxAge: 60 * 60 * 24 * 30,
          })
        } else {
          const { data: employeeLink } = await supabase
            .from('business_employees')
            .select('id')
            .eq('business_id', business.id)
            .eq('employee_id', user.id)
            .eq('status', 'active')
            .maybeSingle()

          if (employeeLink) {
            supabaseResponse.cookies.set(ACTIVE_BUSINESS_COOKIE, business.id, {
              httpOnly: true,
              sameSite: 'lax',
              secure: process.env.NODE_ENV === 'production',
              path: '/',
              maxAge: 60 * 60 * 24 * 30,
            })
          }
        }
      }
    }
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is. If you're
  // creating a new response object with NextResponse.next() make sure to:
  // 1. Pass the request in it, like so:
  //    const myNewResponse = NextResponse.next({ request })
  // 2. Copy over the cookies, like so:
  //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
  // 3. Change the myNewResponse object to fit your needs, but avoid changing
  //    the cookies!
  // 4. Finally:
  //    return myNewResponse
  // If this is not done, you may be causing the browser and server to go out
  // of sync and terminate the user's session prematurely!

  return supabaseResponse
}
