// PASO 4 — API de listado y creación de empleados por negocio
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/api.ts
// Es importado por: dashboard de empleados

import { NextResponse } from 'next/server'
import { createAuthAdminClient, createServiceClient } from '@/lib/supabase/admin'
import { canAccessBusinessByPermission, getApiUserId } from '@/lib/rbac/api'

type CreateEmployeePayload = {
  businessId?: string
  name?: string
  username?: string
  password?: string
}

export async function GET(request: Request) {
  const businessId = new URL(request.url).searchParams.get('businessId')
  if (!businessId) {
    return NextResponse.json({ error: 'businessId es requerido' }, { status: 400 })
  }

  const userId = await getApiUserId()
  if (!userId) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
  }

  const authz = await canAccessBusinessByPermission({
    userId,
    businessId,
    codename: 'employees.ver',
  })

  if (!authz.authorized) {
    return NextResponse.json({ error: 'Sin permisos para ver empleados' }, { status: 403 })
  }

  const admin = createServiceClient()
  const { data, error } = await admin
    .from('business_employees')
    .select(`
      id,
      business_id,
      employee_id,
      is_owner_created,
      status,
      created_at,
      employee:employees!inner(id, tenant_id, name, username, status, created_at)
    `)
    .eq('business_id', businessId)
    .order('created_at', { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ data })
}

export async function POST(request: Request) {
  const body = (await request.json()) as CreateEmployeePayload
  const businessId = body.businessId
  const name = body.name?.trim()
  const username = body.username?.trim().toLowerCase()
  const password = body.password

  if (!businessId || !name || !username || !password) {
    return NextResponse.json(
      { error: 'businessId, name, username y password son obligatorios' },
      { status: 400 }
    )
  }

  if (password.length < 6) {
    return NextResponse.json(
      { error: 'La contraseña debe tener al menos 6 caracteres' },
      { status: 400 }
    )
  }

  const userId = await getApiUserId()
  if (!userId) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
  }

  const authz = await canAccessBusinessByPermission({
    userId,
    businessId,
    codename: 'employees.crear',
  })

  if (!authz.authorized) {
    return NextResponse.json({ error: 'Sin permisos para crear empleados' }, { status: 403 })
  }

  const admin = createServiceClient()

  const { data: business, error: businessError } = await admin
    .from('businesses')
    .select('id, tenant_id')
    .eq('id', businessId)
    .maybeSingle()

  if (businessError || !business) {
    return NextResponse.json({ error: 'Negocio no encontrado' }, { status: 404 })
  }

  const provisionalEmail = `emp_provisional_${crypto.randomUUID()}@internal.${business.tenant_id}.local`
  const authAdmin = await createAuthAdminClient()

  const { data: createdAuth, error: createAuthError } = await authAdmin.auth.admin.createUser({
    email: provisionalEmail,
    password,
    email_confirm: true,
    user_metadata: {
      employee_username: username,
      employee_name: name,
    },
  })

  if (createAuthError || !createdAuth.user) {
    return NextResponse.json({ error: createAuthError?.message ?? 'No fue posible crear usuario auth' }, { status: 500 })
  }

  const employeeId = createdAuth.user.id
  const deterministicEmail = `emp_${employeeId}@internal.${business.tenant_id}.local`

  const { error: updateAuthError } = await authAdmin.auth.admin.updateUserById(employeeId, {
    email: deterministicEmail,
    user_metadata: {
      employee_username: username,
      employee_name: name,
      tenant_id: business.tenant_id,
    },
  })

  if (updateAuthError) {
    await authAdmin.auth.admin.deleteUser(employeeId)
    return NextResponse.json({ error: updateAuthError.message }, { status: 500 })
  }

  const { error: employeeError } = await admin.from('employees').insert({
    id: employeeId,
    tenant_id: business.tenant_id,
    name,
    username,
    created_by: business.tenant_id,
    status: 'active',
  })

  if (employeeError) {
    await authAdmin.auth.admin.deleteUser(employeeId)
    return NextResponse.json({ error: employeeError.message }, { status: 500 })
  }

  const { error: relationError } = await admin.from('business_employees').insert({
    business_id: businessId,
    employee_id: employeeId,
    is_owner_created: true,
    status: 'active',
  })

  if (relationError) {
    await admin.from('employees').delete().eq('id', employeeId)
    await authAdmin.auth.admin.deleteUser(employeeId)
    return NextResponse.json({ error: relationError.message }, { status: 500 })
  }

  return NextResponse.json({
    data: {
      id: employeeId,
      businessId,
      tenantId: business.tenant_id,
      generatedEmail: deterministicEmail,
    },
  })
}
