// PASO 4 — API para asignar roles a un empleado en un negocio
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/api.ts
// Es importado por: dashboard de roles/empleados

import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { canAccessBusinessByPermission, getApiUserId } from '@/lib/rbac/api'

type AssignRolePayload = {
  businessId?: string
  employeeId?: string
  roleIds?: string[]
}

export async function POST(request: Request) {
  const body = (await request.json()) as AssignRolePayload
  const businessId = body.businessId
  const employeeId = body.employeeId
  const roleIds = body.roleIds ?? []

  if (!businessId || !employeeId) {
    return NextResponse.json({ error: 'businessId y employeeId son obligatorios' }, { status: 400 })
  }

  const userId = await getApiUserId()
  if (!userId) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
  }

  const authz = await canAccessBusinessByPermission({
    userId,
    businessId,
    codename: 'roles.asignar',
  })

  if (!authz.authorized) {
    return NextResponse.json({ error: 'Sin permisos para asignar roles' }, { status: 403 })
  }

  const admin = createServiceClient()

  const { data: businessEmployee, error: beError } = await admin
    .from('business_employees')
    .select('id')
    .eq('business_id', businessId)
    .eq('employee_id', employeeId)
    .maybeSingle()

  if (beError || !businessEmployee) {
    return NextResponse.json({ error: 'Empleado no vinculado al negocio' }, { status: 404 })
  }

  const { error: clearError } = await admin
    .from('business_employee_roles')
    .delete()
    .eq('business_employee_id', businessEmployee.id)

  if (clearError) {
    return NextResponse.json({ error: clearError.message }, { status: 500 })
  }

  if (roleIds.length > 0) {
    const rows = roleIds.map((roleId) => ({
      business_employee_id: businessEmployee.id,
      role_id: roleId,
    }))

    const { error: insertError } = await admin
      .from('business_employee_roles')
      .insert(rows)

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }
  }

  return NextResponse.json({ ok: true })
}
