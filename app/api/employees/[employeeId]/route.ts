// PASO 4 — API de edición y desvinculación/eliminación de empleados
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/api.ts
// Es importado por: dashboard de empleados

import { NextResponse } from 'next/server'
import { createAuthAdminClient, createServiceClient } from '@/lib/supabase/admin'
import { canAccessBusinessByPermission, getApiUserId } from '@/lib/rbac/api'

type UpdateEmployeePayload = {
  businessId?: string
  name?: string
  username?: string
  status?: 'active' | 'suspended'
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ employeeId: string }> }
) {
  const { employeeId } = await params
  const body = (await request.json()) as UpdateEmployeePayload
  const businessId = body.businessId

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
    codename: 'employees.editar',
  })

  if (!authz.authorized) {
    return NextResponse.json({ error: 'Sin permisos para editar empleados' }, { status: 403 })
  }

  const updateData: Record<string, string> = {}
  if (body.name) updateData.name = body.name.trim()
  if (body.username) updateData.username = body.username.trim().toLowerCase()
  if (body.status) updateData.status = body.status

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json({ error: 'No hay datos para actualizar' }, { status: 400 })
  }

  const admin = createServiceClient()

  const { data: link } = await admin
    .from('business_employees')
    .select('id')
    .eq('business_id', businessId)
    .eq('employee_id', employeeId)
    .maybeSingle()

  if (!link) {
    return NextResponse.json({ error: 'Empleado no pertenece al negocio' }, { status: 404 })
  }

  const { error } = await admin
    .from('employees')
    .update(updateData)
    .eq('id', employeeId)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ employeeId: string }> }
) {
  const { employeeId } = await params
  const url = new URL(request.url)
  const businessId = url.searchParams.get('businessId')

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
    codename: 'employees.eliminar',
  })

  if (!authz.authorized) {
    return NextResponse.json({ error: 'Sin permisos para eliminar empleados' }, { status: 403 })
  }

  const admin = createServiceClient()

  const { error: unlinkError } = await admin
    .from('business_employees')
    .delete()
    .eq('business_id', businessId)
    .eq('employee_id', employeeId)

  if (unlinkError) {
    return NextResponse.json({ error: unlinkError.message }, { status: 500 })
  }

  const { data: remainingLinks, error: remainingError } = await admin
    .from('business_employees')
    .select('id')
    .eq('employee_id', employeeId)
    .limit(1)

  if (remainingError) {
    return NextResponse.json({ error: remainingError.message }, { status: 500 })
  }

  if (!remainingLinks || remainingLinks.length === 0) {
    const authAdmin = await createAuthAdminClient()
    await admin.from('employees').delete().eq('id', employeeId)
    await authAdmin.auth.admin.deleteUser(employeeId)
  }

  return NextResponse.json({ ok: true })
}
