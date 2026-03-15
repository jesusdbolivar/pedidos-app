// PASO 4 — API de actualización/eliminación de roles
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/api.ts
// Es importado por: dashboard de roles

import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { canAccessBusinessByPermission, getApiUserId } from '@/lib/rbac/api'

type UpdateRolePayload = {
  businessId?: string
  name?: string
  permissionIds?: string[]
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ roleId: string }> }
) {
  const { roleId } = await params
  const body = (await request.json()) as UpdateRolePayload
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
    codename: 'roles.editar',
  })

  if (!authz.authorized) {
    return NextResponse.json({ error: 'Sin permisos para editar roles' }, { status: 403 })
  }

  const admin = createServiceClient()

  if (body.name?.trim()) {
    const { error: roleUpdateError } = await admin
      .from('roles')
      .update({ name: body.name.trim() })
      .eq('id', roleId)

    if (roleUpdateError) {
      return NextResponse.json({ error: roleUpdateError.message }, { status: 500 })
    }
  }

  if (body.permissionIds) {
    const { error: deleteError } = await admin
      .from('role_permissions')
      .delete()
      .eq('role_id', roleId)

    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 500 })
    }

    if (body.permissionIds.length > 0) {
      const rows = body.permissionIds.map((permissionId) => ({
        role_id: roleId,
        permission_id: permissionId,
      }))

      const { error: insertError } = await admin.from('role_permissions').insert(rows)
      if (insertError) {
        return NextResponse.json({ error: insertError.message }, { status: 500 })
      }
    }
  }

  return NextResponse.json({ ok: true })
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ roleId: string }> }
) {
  const { roleId } = await params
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
    codename: 'roles.eliminar',
  })

  if (!authz.authorized) {
    return NextResponse.json({ error: 'Sin permisos para eliminar roles' }, { status: 403 })
  }

  const admin = createServiceClient()
  const { error } = await admin.from('roles').delete().eq('id', roleId)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
