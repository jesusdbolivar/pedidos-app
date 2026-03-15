// PASO 3 — Login multi-tenant para empleados (slug + username + password)
// Depende de: /workspaces/devcontainers/pedidos-app/lib/supabase/admin.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/lib/auth.ts

import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'

type EmployeeLoginPayload = {
  slug?: string
  username?: string
  password?: string
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as EmployeeLoginPayload
    const slug = body.slug?.trim().toLowerCase()
    const username = body.username?.trim().toLowerCase()
    const password = body.password

    if (!slug || !username || !password) {
      return NextResponse.json(
        { error: 'slug, username y password son obligatorios' },
        { status: 400 }
      )
    }

    const admin = createServiceClient()

    const { data: business, error: businessError } = await admin
      .from('businesses')
      .select('id, tenant_id')
      .eq('slug', slug)
      .maybeSingle()

    if (businessError || !business) {
      return NextResponse.json({ error: 'Credenciales inválidas' }, { status: 401 })
    }

    const { data: employee, error: employeeError } = await admin
      .from('employees')
      .select('id, tenant_id, status')
      .eq('tenant_id', business.tenant_id)
      .eq('username', username)
      .maybeSingle()

    if (employeeError || !employee) {
      return NextResponse.json({ error: 'Credenciales inválidas' }, { status: 401 })
    }

    if (employee.status !== 'active') {
      return NextResponse.json({ error: 'Usuario suspendido' }, { status: 403 })
    }

    const { data: membership, error: membershipError } = await admin
      .from('business_employees')
      .select('id, status')
      .eq('business_id', business.id)
      .eq('employee_id', employee.id)
      .maybeSingle()

    if (membershipError || !membership || membership.status !== 'active') {
      return NextResponse.json({ error: 'Sin acceso a este negocio' }, { status: 403 })
    }

    const generatedEmail = `emp_${employee.id}@internal.${employee.tenant_id}.local`

    const supabase = await createClient()
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: generatedEmail,
      password,
    })

    if (signInError) {
      return NextResponse.json({ error: 'Credenciales inválidas' }, { status: 401 })
    }

    const cookieStore = await cookies()
    cookieStore.set('active_business_id', business.id, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    })

    return NextResponse.json({
      success: true,
      businessId: business.id,
    })
  } catch {
    return NextResponse.json({ error: 'Error interno en login de empleado' }, { status: 500 })
  }
}
