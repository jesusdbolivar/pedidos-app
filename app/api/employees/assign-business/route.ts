// PASO 4 — API para heredar empleado a otro negocio del mismo tenant
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/api.ts
// Es importado por: dashboard de empleados

import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { canAccessBusinessByPermission, getApiUserId } from '@/lib/rbac/api'

type AssignBusinessPayload = {
  sourceBusinessId?: string
  targetBusinessId?: string
  employeeId?: string
}

export async function POST(request: Request) {
  const body = (await request.json()) as AssignBusinessPayload
  const sourceBusinessId = body.sourceBusinessId
  const targetBusinessId = body.targetBusinessId
  const employeeId = body.employeeId

  if (!sourceBusinessId || !targetBusinessId || !employeeId) {
    return NextResponse.json(
      { error: 'sourceBusinessId, targetBusinessId y employeeId son obligatorios' },
      { status: 400 }
    )
  }

  const userId = await getApiUserId()
  if (!userId) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
  }

  const authz = await canAccessBusinessByPermission({
    userId,
    businessId: sourceBusinessId,
    codename: 'employees.heredar',
  })

  if (!authz.authorized) {
    return NextResponse.json({ error: 'Sin permisos para heredar empleados' }, { status: 403 })
  }

  const admin = createServiceClient()

  const { data: source, error: sourceError } = await admin
    .from('businesses')
    .select('id, tenant_id')
    .eq('id', sourceBusinessId)
    .maybeSingle()

  const { data: target, error: targetError } = await admin
    .from('businesses')
    .select('id, tenant_id')
    .eq('id', targetBusinessId)
    .maybeSingle()

  if (sourceError || targetError || !source || !target) {
    return NextResponse.json({ error: 'Negocio origen o destino no encontrado' }, { status: 404 })
  }

  if (source.tenant_id !== target.tenant_id) {
    return NextResponse.json({ error: 'Los negocios deben pertenecer al mismo tenant' }, { status: 400 })
  }

  const { data: employee, error: employeeError } = await admin
    .from('employees')
    .select('id, tenant_id')
    .eq('id', employeeId)
    .maybeSingle()

  if (employeeError || !employee) {
    return NextResponse.json({ error: 'Empleado no encontrado' }, { status: 404 })
  }

  if (employee.tenant_id !== source.tenant_id) {
    return NextResponse.json({ error: 'Empleado no pertenece al tenant del negocio' }, { status: 400 })
  }

  const { error } = await admin
    .from('business_employees')
    .upsert(
      {
        business_id: targetBusinessId,
        employee_id: employeeId,
        is_owner_created: false,
        status: 'active',
      },
      { onConflict: 'business_id,employee_id' }
    )

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
