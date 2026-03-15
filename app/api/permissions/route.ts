// PASO 5 — API de catálogo de permisos por módulos
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/api.ts
// Es importado por: dashboard de roles

import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { canAccessBusinessByPermission, getApiUserId } from '@/lib/rbac/api'
import { ensureOrdersPermissionsSeeded } from '@/lib/rbac/seed-orders-permissions'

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
    codename: 'roles.ver',
  })

  if (!authz.authorized) {
    return NextResponse.json({ error: 'Sin permisos para ver catálogo de permisos' }, { status: 403 })
  }

  const admin = createServiceClient()
  await ensureOrdersPermissionsSeeded()

  const { data, error } = await admin
    .from('permissions')
    .select('id, action, codename, description, module:sys_modules(id, name, description)')
    .order('codename', { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ data })
}
