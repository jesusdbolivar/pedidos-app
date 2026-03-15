// PASO 5 — Server Actions de gestión de roles por negocio
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/require-permission.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/components/roles/business-roles-manager.tsx

'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { requirePermission } from '@/lib/rbac/require-permission'

type ActionResult = {
  success: boolean
  error?: string
  fieldErrors?: Record<string, string>
}

const businessIdSchema = z.string().uuid('Negocio inválido')

const createRoleSchema = z.object({
  businessId: z.string().uuid('Negocio inválido'),
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(100, 'Nombre demasiado largo'),
  scope: z.enum(['tenant', 'business']),
  permissionIds: z.array(z.string().uuid('Permiso inválido')),
})

const updateRoleSchema = z.object({
  businessId: z.string().uuid('Negocio inválido'),
  roleId: z.string().uuid('Rol inválido'),
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(100, 'Nombre demasiado largo'),
  permissionIds: z.array(z.string().uuid('Permiso inválido')),
})

const deleteRoleSchema = z.object({
  businessId: z.string().uuid('Negocio inválido'),
  roleId: z.string().uuid('Rol inválido'),
})

async function authorizeRoleAction(businessId: string, codename: string): Promise<
  | { ok: true; tenantId: string }
  | { ok: false; error: string }
> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, error: 'No autenticado' }
  }

  const authz = await requirePermission({
    userId: user.id,
    businessId,
    codename,
  })

  if (!authz.authorized) {
    return { ok: false, error: 'No autorizado' }
  }

  const admin = createServiceClient()
  const { data: business, error } = await admin
    .from('businesses')
    .select('tenant_id')
    .eq('id', businessId)
    .maybeSingle()

  if (error || !business) {
    return { ok: false, error: 'Negocio no encontrado' }
  }

  return { ok: true, tenantId: business.tenant_id }
}

async function validatePermissionIds(permissionIds: string[]): Promise<{ ok: true } | { ok: false; error: string }> {
  if (permissionIds.length === 0) {
    return { ok: true }
  }

  const admin = createServiceClient()
  const { data: rows, error } = await admin
    .from('permissions')
    .select('id')
    .in('id', permissionIds)

  if (error) {
    return { ok: false, error: error.message }
  }

  const validIds = new Set((rows ?? []).map((row) => row.id))
  const invalid = permissionIds.find((id) => !validIds.has(id))
  if (invalid) {
    return { ok: false, error: 'Uno o más permisos no son válidos' }
  }

  return { ok: true }
}

type RoleAssignmentRow = {
  role_id: string
  business_employee: {
    status: string
    business: { name: string } | { name: string }[] | null
    employee: { status: string } | { status: string }[] | null
  } | {
    status: string
    business: { name: string } | { name: string }[] | null
    employee: { status: string } | { status: string }[] | null
  }[] | null
}

async function getRoleActiveAssignments(roleId: string): Promise<{
  count: number
  businessNames: string[]
}> {
  const admin = createServiceClient()
  const { data, error } = await admin
    .from('business_employee_roles')
    .select(`
      role_id,
      business_employee:business_employees!inner(
        status,
        business:businesses!inner(name),
        employee:employees!inner(status)
      )
    `)
    .eq('role_id', roleId)

  if (error) {
    return { count: 0, businessNames: [] }
  }

  let count = 0
  const businessNames = new Set<string>()
  const rows = (data ?? []) as RoleAssignmentRow[]

  for (const row of rows) {
    const linked = row.business_employee
    const businessEmployees = Array.isArray(linked) ? linked : linked ? [linked] : []

    for (const be of businessEmployees) {
      if (be.status !== 'active') continue

      const employee = Array.isArray(be.employee) ? be.employee[0] : be.employee
      if (!employee || employee.status !== 'active') continue

      count += 1
      const business = Array.isArray(be.business) ? be.business[0] : be.business
      if (business?.name) {
        businessNames.add(business.name)
      }
    }
  }

  return { count, businessNames: Array.from(businessNames).sort((a, b) => a.localeCompare(b)) }
}

export async function createRoleAction(input: z.infer<typeof createRoleSchema>): Promise<ActionResult> {
  const businessIdParsed = businessIdSchema.safeParse(input.businessId)
  if (!businessIdParsed.success) {
    return { success: false, error: 'Negocio inválido' }
  }

  const authz = await authorizeRoleAction(businessIdParsed.data, 'roles.crear')
  if (!authz.ok) {
    return { success: false, error: authz.error }
  }

  const parsed = createRoleSchema.safeParse(input)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const key = issue.path[0]
      if (typeof key === 'string' && !fieldErrors[key]) {
        fieldErrors[key] = issue.message
      }
    }
    return { success: false, error: 'Datos inválidos', fieldErrors }
  }

  const data = parsed.data

  const permissionsValidation = await validatePermissionIds(data.permissionIds)
  if (!permissionsValidation.ok) {
    return { success: false, error: permissionsValidation.error }
  }

  const admin = createServiceClient()

  const { data: role, error: roleError } = await admin
    .from('roles')
    .insert({
      tenant_id: authz.tenantId,
      business_id: data.scope === 'tenant' ? null : data.businessId,
      name: data.name.trim(),
      is_system_default: false,
    })
    .select('id')
    .single()

  if (roleError || !role) {
    return { success: false, error: roleError?.message ?? 'No fue posible crear el rol' }
  }

  if (data.permissionIds.length > 0) {
    const rows = data.permissionIds.map((permissionId) => ({
      role_id: role.id,
      permission_id: permissionId,
    }))

    const { error: rpError } = await admin.from('role_permissions').insert(rows)
    if (rpError) {
      await admin.from('roles').delete().eq('id', role.id)
      return { success: false, error: rpError.message }
    }
  }

  revalidatePath(`/dashboard/businesses/${data.businessId}/roles`)
  revalidatePath(`/dashboard/businesses/${data.businessId}/employees`)
  return { success: true }
}

export async function updateRoleAction(input: z.infer<typeof updateRoleSchema>): Promise<ActionResult> {
  const businessIdParsed = businessIdSchema.safeParse(input.businessId)
  if (!businessIdParsed.success) {
    return { success: false, error: 'Negocio inválido' }
  }

  const authz = await authorizeRoleAction(businessIdParsed.data, 'roles.editar')
  if (!authz.ok) {
    return { success: false, error: authz.error }
  }

  const parsed = updateRoleSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const data = parsed.data

  const permissionsValidation = await validatePermissionIds(data.permissionIds)
  if (!permissionsValidation.ok) {
    return { success: false, error: permissionsValidation.error }
  }

  const admin = createServiceClient()
  const { data: role, error: roleError } = await admin
    .from('roles')
    .select('id, is_system_default, business_id, tenant_id')
    .eq('id', data.roleId)
    .eq('tenant_id', authz.tenantId)
    .maybeSingle()

  if (roleError || !role) {
    return { success: false, error: 'Rol no encontrado' }
  }

  const validScope = role.business_id === null || role.business_id === data.businessId
  if (!validScope) {
    return { success: false, error: 'El rol no pertenece al alcance de este negocio' }
  }

  if (role.is_system_default) {
    return { success: false, error: 'No se puede editar un rol de sistema' }
  }

  const { error: updateError } = await admin
    .from('roles')
    .update({ name: data.name.trim() })
    .eq('id', data.roleId)

  if (updateError) {
    return { success: false, error: updateError.message }
  }

  const { error: deleteError } = await admin
    .from('role_permissions')
    .delete()
    .eq('role_id', data.roleId)

  if (deleteError) {
    return { success: false, error: deleteError.message }
  }

  if (data.permissionIds.length > 0) {
    const rows = data.permissionIds.map((permissionId) => ({
      role_id: data.roleId,
      permission_id: permissionId,
    }))

    const { error: insertError } = await admin.from('role_permissions').insert(rows)
    if (insertError) {
      return { success: false, error: insertError.message }
    }
  }

  revalidatePath(`/dashboard/businesses/${data.businessId}/roles`)
  revalidatePath(`/dashboard/businesses/${data.businessId}/employees`)
  return { success: true }
}

export async function deleteRoleAction(input: z.infer<typeof deleteRoleSchema>): Promise<ActionResult> {
  const businessIdParsed = businessIdSchema.safeParse(input.businessId)
  if (!businessIdParsed.success) {
    return { success: false, error: 'Negocio inválido' }
  }

  const authz = await authorizeRoleAction(businessIdParsed.data, 'roles.eliminar')
  if (!authz.ok) {
    return { success: false, error: authz.error }
  }

  const parsed = deleteRoleSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const data = parsed.data

  const admin = createServiceClient()
  const { data: role, error: roleError } = await admin
    .from('roles')
    .select('id, is_system_default, business_id, tenant_id')
    .eq('id', data.roleId)
    .eq('tenant_id', authz.tenantId)
    .maybeSingle()

  if (roleError || !role) {
    return { success: false, error: 'Rol no encontrado' }
  }

  const validScope = role.business_id === null || role.business_id === data.businessId
  if (!validScope) {
    return { success: false, error: 'El rol no pertenece al alcance de este negocio' }
  }

  if (role.is_system_default) {
    return { success: false, error: 'No se puede eliminar un rol de sistema' }
  }

  const usage = await getRoleActiveAssignments(data.roleId)
  if (usage.count > 0) {
    const scope = usage.businessNames.length > 0 ? ` Negocios: ${usage.businessNames.join(', ')}.` : ''
    return {
      success: false,
      error: `No se puede eliminar el rol porque ${usage.count} empleado(s) activo(s) lo tienen asignado.${scope}`,
    }
  }

  const { error } = await admin.from('roles').delete().eq('id', data.roleId)
  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath(`/dashboard/businesses/${data.businessId}/roles`)
  revalidatePath(`/dashboard/businesses/${data.businessId}/employees`)
  return { success: true }
}
