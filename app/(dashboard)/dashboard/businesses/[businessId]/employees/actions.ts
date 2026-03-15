// PASO 3 — Server Actions de gestión de empleados por negocio
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/require-permission.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/components/employees/business-employees-manager.tsx

'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAuthAdminClient, createServiceClient } from '@/lib/supabase/admin'
import { requirePermission } from '@/lib/rbac/require-permission'

type ActionResult = {
  success: boolean
  error?: string
  fieldErrors?: Record<string, string>
}

const createEmployeeSchema = z.object({
  businessId: z.string().uuid('Negocio inválido'),
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(255, 'Nombre demasiado largo'),
  username: z
    .string()
    .min(3, 'El username debe tener al menos 3 caracteres')
    .max(50, 'El username no puede superar 50 caracteres')
    .regex(/^[a-z0-9._-]+$/, 'Solo letras minúsculas, números, punto, guion y guion bajo'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
})

const inheritEmployeesSchema = z.object({
  businessId: z.string().uuid('Negocio inválido'),
  employeeIds: z.array(z.string().uuid('Empleado inválido')).min(1, 'Selecciona al menos un empleado'),
})

const updateEmployeeNameSchema = z.object({
  businessId: z.string().uuid('Negocio inválido'),
  employeeId: z.string().uuid('Empleado inválido'),
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(255, 'Nombre demasiado largo'),
})

const updateEmployeeStatusSchema = z.object({
  businessId: z.string().uuid('Negocio inválido'),
  employeeId: z.string().uuid('Empleado inválido'),
  status: z.enum(['active', 'suspended']),
})

const setEmployeeRolesSchema = z.object({
  businessId: z.string().uuid('Negocio inválido'),
  employeeId: z.string().uuid('Empleado inválido'),
  roleIds: z.array(z.string().uuid('Rol inválido')),
})

const setPermissionOverrideSchema = z.object({
  businessId: z.string().uuid('Negocio inválido'),
  employeeId: z.string().uuid('Empleado inválido'),
  permissionId: z.string().uuid('Permiso inválido'),
  mode: z.enum(['grant', 'revoke', 'clear']),
})

const removeEmployeeSchema = z.object({
  businessId: z.string().uuid('Negocio inválido'),
  employeeId: z.string().uuid('Empleado inválido'),
})

async function authorizeBusinessAction(businessId: string, codename: string): Promise<
  | {
      ok: true
      userId: string
      business: { id: string; tenant_id: string }
    }
  | {
      ok: false
      error: string
    }
> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, error: 'No autenticado' }
  }

  const permissionCheck = await requirePermission({
    userId: user.id,
    businessId,
    codename,
  })

  if (!permissionCheck.authorized) {
    return { ok: false, error: 'No autorizado' }
  }

  const { data: business, error } = await supabase
    .from('businesses')
    .select('id, tenant_id')
    .eq('id', businessId)
    .maybeSingle()

  if (error || !business) {
    return { ok: false, error: 'Negocio no encontrado' }
  }

  return {
    ok: true,
    userId: user.id,
    business,
  }
}

async function getBusinessEmployeeId(admin: ReturnType<typeof createServiceClient>, businessId: string, employeeId: string) {
  const { data: be, error } = await admin
    .from('business_employees')
    .select('id, is_owner_created')
    .eq('business_id', businessId)
    .eq('employee_id', employeeId)
    .maybeSingle()

  if (error || !be) {
    return null
  }

  return be
}

export async function createEmployeeAction(input: z.infer<typeof createEmployeeSchema>): Promise<ActionResult> {
  const authz = await authorizeBusinessAction(input.businessId, 'employees.crear')
  if (!authz.ok) {
    return { success: false, error: authz.error }
  }

  const parsed = createEmployeeSchema.safeParse(input)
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
  const admin = createServiceClient()

  const { data: duplicatedUser } = await admin
    .from('employees')
    .select('id')
    .eq('tenant_id', authz.business.tenant_id)
    .eq('username', data.username)
    .maybeSingle()

  if (duplicatedUser) {
    return {
      success: false,
      error: 'Username ya existe en este tenant',
      fieldErrors: { username: 'Este username ya está en uso dentro de tu cuenta' },
    }
  }

  const authAdmin = await createAuthAdminClient()
  const provisionalEmail = `emp_provisional_${crypto.randomUUID()}@internal.${authz.business.tenant_id}.local`

  const { data: createdAuth, error: createAuthError } = await authAdmin.auth.admin.createUser({
    email: provisionalEmail,
    password: data.password,
    email_confirm: true,
    user_metadata: {
      employee_username: data.username,
      employee_name: data.name,
      tenant_id: authz.business.tenant_id,
    },
  })

  if (createAuthError || !createdAuth.user) {
    return { success: false, error: createAuthError?.message ?? 'No fue posible crear el usuario de acceso' }
  }

  const employeeId = createdAuth.user.id
  const deterministicEmail = `emp_${employeeId}@internal.${authz.business.tenant_id}.local`

  const { error: updateAuthError } = await authAdmin.auth.admin.updateUserById(employeeId, {
    email: deterministicEmail,
  })

  if (updateAuthError) {
    await authAdmin.auth.admin.deleteUser(employeeId)
    return { success: false, error: updateAuthError.message }
  }

  const { error: employeeError } = await admin.from('employees').insert({
    id: employeeId,
    tenant_id: authz.business.tenant_id,
    name: data.name,
    username: data.username,
    created_by: authz.business.tenant_id,
    status: 'active',
  })

  if (employeeError) {
    await authAdmin.auth.admin.deleteUser(employeeId)
    return { success: false, error: employeeError.message }
  }

  const { error: relationError } = await admin.from('business_employees').insert({
    business_id: data.businessId,
    employee_id: employeeId,
    is_owner_created: true,
    status: 'active',
  })

  if (relationError) {
    await admin.from('employees').delete().eq('id', employeeId)
    await authAdmin.auth.admin.deleteUser(employeeId)
    return { success: false, error: relationError.message }
  }

  revalidatePath(`/dashboard/businesses/${data.businessId}/employees`)
  return { success: true }
}

export async function inheritEmployeesAction(input: z.infer<typeof inheritEmployeesSchema>): Promise<ActionResult> {
  const authz = await authorizeBusinessAction(input.businessId, 'employees.heredar')
  if (!authz.ok) {
    return { success: false, error: authz.error }
  }

  const parsed = inheritEmployeesSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const data = parsed.data
  const admin = createServiceClient()

  const { data: tenantEmployees, error: tenantEmployeesError } = await admin
    .from('employees')
    .select('id, tenant_id')
    .in('id', data.employeeIds)

  if (tenantEmployeesError) {
    return { success: false, error: tenantEmployeesError.message }
  }

  const validEmployeeIds = (tenantEmployees ?? [])
    .filter((employee) => employee.tenant_id === authz.business.tenant_id)
    .map((employee) => employee.id)

  if (validEmployeeIds.length === 0) {
    return { success: false, error: 'No hay empleados válidos para heredar en este negocio' }
  }

  const rows = validEmployeeIds.map((employeeId) => ({
    business_id: data.businessId,
    employee_id: employeeId,
    is_owner_created: false,
    status: 'active',
  }))

  const { error } = await admin.from('business_employees').upsert(rows, {
    onConflict: 'business_id,employee_id',
  })

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath(`/dashboard/businesses/${data.businessId}/employees`)
  return { success: true }
}

export async function updateEmployeeNameAction(input: z.infer<typeof updateEmployeeNameSchema>): Promise<ActionResult> {
  const authz = await authorizeBusinessAction(input.businessId, 'employees.editar')
  if (!authz.ok) {
    return { success: false, error: authz.error }
  }

  const parsed = updateEmployeeNameSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const data = parsed.data
  const admin = createServiceClient()

  const be = await getBusinessEmployeeId(admin, data.businessId, data.employeeId)
  if (!be) {
    return { success: false, error: 'Empleado no vinculado al negocio' }
  }

  const { error } = await admin
    .from('employees')
    .update({ name: data.name })
    .eq('id', data.employeeId)
    .eq('tenant_id', authz.business.tenant_id)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath(`/dashboard/businesses/${data.businessId}/employees`)
  return { success: true }
}

export async function updateEmployeeStatusAction(input: z.infer<typeof updateEmployeeStatusSchema>): Promise<ActionResult> {
  const authz = await authorizeBusinessAction(input.businessId, 'employees.editar')
  if (!authz.ok) {
    return { success: false, error: authz.error }
  }

  const parsed = updateEmployeeStatusSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const data = parsed.data
  const admin = createServiceClient()

  const be = await getBusinessEmployeeId(admin, data.businessId, data.employeeId)
  if (!be) {
    return { success: false, error: 'Empleado no vinculado al negocio' }
  }

  const { error } = await admin
    .from('employees')
    .update({ status: data.status })
    .eq('id', data.employeeId)
    .eq('tenant_id', authz.business.tenant_id)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath(`/dashboard/businesses/${data.businessId}/employees`)
  return { success: true }
}

export async function setEmployeeRolesAction(input: z.infer<typeof setEmployeeRolesSchema>): Promise<ActionResult> {
  const authz = await authorizeBusinessAction(input.businessId, 'roles.asignar')
  if (!authz.ok) {
    return { success: false, error: authz.error }
  }

  const parsed = setEmployeeRolesSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const data = parsed.data
  const admin = createServiceClient()

  const be = await getBusinessEmployeeId(admin, data.businessId, data.employeeId)
  if (!be) {
    return { success: false, error: 'Empleado no vinculado al negocio' }
  }

  if (data.roleIds.length > 0) {
    const { data: validRoles, error: validRolesError } = await admin
      .from('roles')
      .select('id')
      .eq('tenant_id', authz.business.tenant_id)
      .in('id', data.roleIds)
      .or(`business_id.is.null,business_id.eq.${data.businessId}`)

    if (validRolesError) {
      return { success: false, error: validRolesError.message }
    }

    const validIds = new Set((validRoles ?? []).map((role) => role.id))
    const invalidRole = data.roleIds.find((id) => !validIds.has(id))
    if (invalidRole) {
      return { success: false, error: 'Uno o más roles no son válidos para este negocio' }
    }
  }

  const { error: deleteError } = await admin
    .from('business_employee_roles')
    .delete()
    .eq('business_employee_id', be.id)

  if (deleteError) {
    return { success: false, error: deleteError.message }
  }

  if (data.roleIds.length > 0) {
    const rows = data.roleIds.map((roleId) => ({
      business_employee_id: be.id,
      role_id: roleId,
    }))

    const { error: insertError } = await admin.from('business_employee_roles').insert(rows)
    if (insertError) {
      return { success: false, error: insertError.message }
    }
  }

  revalidatePath(`/dashboard/businesses/${data.businessId}/employees`)
  return { success: true }
}

export async function setEmployeePermissionOverrideAction(
  input: z.infer<typeof setPermissionOverrideSchema>
): Promise<ActionResult> {
  const authz = await authorizeBusinessAction(input.businessId, 'roles.asignar')
  if (!authz.ok) {
    return { success: false, error: authz.error }
  }

  const parsed = setPermissionOverrideSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const data = parsed.data
  const admin = createServiceClient()

  const be = await getBusinessEmployeeId(admin, data.businessId, data.employeeId)
  if (!be) {
    return { success: false, error: 'Empleado no vinculado al negocio' }
  }

  if (data.mode === 'clear') {
    const { error } = await admin
      .from('business_employee_permissions')
      .delete()
      .eq('business_employee_id', be.id)
      .eq('permission_id', data.permissionId)

    if (error) {
      return { success: false, error: error.message }
    }
  } else {
    const { error } = await admin.from('business_employee_permissions').upsert(
      {
        business_employee_id: be.id,
        permission_id: data.permissionId,
        is_revoked: data.mode === 'revoke',
      },
      { onConflict: 'business_employee_id,permission_id' }
    )

    if (error) {
      return { success: false, error: error.message }
    }
  }

  revalidatePath(`/dashboard/businesses/${data.businessId}/employees`)
  return { success: true }
}

export async function unlinkInheritedEmployeeAction(input: z.infer<typeof removeEmployeeSchema>): Promise<ActionResult> {
  const authz = await authorizeBusinessAction(input.businessId, 'employees.eliminar')
  if (!authz.ok) {
    return { success: false, error: authz.error }
  }

  const parsed = removeEmployeeSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const data = parsed.data
  const admin = createServiceClient()

  const be = await getBusinessEmployeeId(admin, data.businessId, data.employeeId)
  if (!be) {
    return { success: false, error: 'Empleado no vinculado al negocio' }
  }

  if (be.is_owner_created) {
    return { success: false, error: 'Solo se puede desvincular empleados heredados en esta acción' }
  }

  const { error } = await admin
    .from('business_employees')
    .delete()
    .eq('id', be.id)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath(`/dashboard/businesses/${data.businessId}/employees`)
  return { success: true }
}

export async function deleteNativeEmployeeAction(input: z.infer<typeof removeEmployeeSchema>): Promise<ActionResult> {
  const authz = await authorizeBusinessAction(input.businessId, 'employees.eliminar')
  if (!authz.ok) {
    return { success: false, error: authz.error }
  }

  const parsed = removeEmployeeSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const data = parsed.data
  const admin = createServiceClient()

  const be = await getBusinessEmployeeId(admin, data.businessId, data.employeeId)
  if (!be) {
    return { success: false, error: 'Empleado no vinculado al negocio' }
  }

  if (!be.is_owner_created) {
    return { success: false, error: 'Este empleado es heredado, usa desvincular en su lugar' }
  }

  const authAdmin = await createAuthAdminClient()
  const { error: deleteAuthError } = await authAdmin.auth.admin.deleteUser(data.employeeId)
  if (deleteAuthError) {
    return { success: false, error: deleteAuthError.message }
  }

  revalidatePath(`/dashboard/businesses/${data.businessId}/employees`)
  return { success: true }
}
