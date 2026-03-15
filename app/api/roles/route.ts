// PASO 4 — API de catálogo y creación de roles por tenant/negocio
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/api.ts
// Es importado por: dashboard de roles

import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { canAccessBusinessByPermission, getApiUserId } from '@/lib/rbac/api'

type CreateRolePayload = {
  businessId?: string
  name?: string
  permissionIds?: string[]
  scope?: 'tenant' | 'business'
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
    codename: 'roles.ver',
  })

  if (!authz.authorized) {
    return NextResponse.json({ error: 'Sin permisos para ver roles' }, { status: 403 })
  }

  const admin = createServiceClient()
  const { data: business, error: businessError } = await admin
    .from('businesses')
    .select('tenant_id')
    .eq('id', businessId)
    .maybeSingle()

  if (businessError || !business) {
    return NextResponse.json({ error: 'Negocio no encontrado' }, { status: 404 })
  }

  const { data: roles, error } = await admin
    .from('roles')
    .select(`
      id,
      tenant_id,
      business_id,
      name,
      is_system_default,
      created_at,
      role_permissions(permission_id)
    `)
    .eq('tenant_id', business.tenant_id)
    .or(`business_id.is.null,business_id.eq.${businessId}`)
    .order('created_at', { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ data: roles })
}

export async function POST(request: Request) {
  const body = (await request.json()) as CreateRolePayload
  const businessId = body.businessId
  const name = body.name?.trim()
  const permissionIds = body.permissionIds ?? []
  const scope = body.scope ?? 'business'

  if (!businessId || !name) {
    return NextResponse.json({ error: 'businessId y name son obligatorios' }, { status: 400 })
  }

  const userId = await getApiUserId()
  if (!userId) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
  }

  const authz = await canAccessBusinessByPermission({
    userId,
    businessId,
    codename: 'roles.crear',
  })

  if (!authz.authorized) {
    return NextResponse.json({ error: 'Sin permisos para crear roles' }, { status: 403 })
  }

  const admin = createServiceClient()
  const { data: business, error: businessError } = await admin
    .from('businesses')
    .select('tenant_id')
    .eq('id', businessId)
    .maybeSingle()

  if (businessError || !business) {
    return NextResponse.json({ error: 'Negocio no encontrado' }, { status: 404 })
  }

  const { data: role, error: roleError } = await admin
    .from('roles')
    .insert({
      tenant_id: business.tenant_id,
      business_id: scope === 'tenant' ? null : businessId,
      name,
      is_system_default: false,
    })
    .select('id')
    .single()

  if (roleError || !role) {
    return NextResponse.json({ error: roleError?.message ?? 'No fue posible crear el rol' }, { status: 500 })
  }

  if (permissionIds.length > 0) {
    const rows = permissionIds.map((permissionId) => ({
      role_id: role.id,
      permission_id: permissionId,
    }))

    const { error: rpError } = await admin.from('role_permissions').insert(rows)
    if (rpError) {
      await admin.from('roles').delete().eq('id', role.id)
      return NextResponse.json({ error: rpError.message }, { status: 500 })
    }
  }

  return NextResponse.json({ data: { id: role.id } })
}
