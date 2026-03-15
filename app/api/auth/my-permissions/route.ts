// PASO 4 — Endpoint de permisos efectivos para dashboard
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/permissions.ts
// Es importado por: dashboard (cliente RBAC)

import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { getBusinessActorContext } from '@/lib/rbac/context'
import { getAllPermissionCodenames, getEmployeePermissions } from '@/lib/rbac/permissions'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const businessIdFromQuery = url.searchParams.get('businessId')
  const cookieStore = await cookies()
  const businessIdFromCookie = cookieStore.get('active_business_id')?.value ?? null
  const businessId = businessIdFromQuery ?? businessIdFromCookie

  if (!businessId) {
    return NextResponse.json({ error: 'businessId es requerido' }, { status: 400 })
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
  }

  const actor = await getBusinessActorContext(user.id, businessId)
  if (!actor) {
    return NextResponse.json({ error: 'Sin acceso al negocio' }, { status: 403 })
  }

  const permissions =
    actor.actorType === 'super_admin' || actor.actorType === 'owner'
      ? await getAllPermissionCodenames()
      : await getEmployeePermissions(user.id, businessId)

  return NextResponse.json({
    businessId,
    actorType: actor.actorType,
    permissions: Array.from(permissions).sort(),
  })
}
