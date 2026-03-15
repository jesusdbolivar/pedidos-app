// PASO 3 — Página de gestión de empleados por negocio (tenant)
// Depende de: /workspaces/devcontainers/pedidos-app/components/employees/business-employees-manager.tsx
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/businesses/[businessId]/page.tsx

import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, Users } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { getUser } from '@/lib/auth-server'
import { Button } from '@/components/ui/button'
import { BusinessEmployeesManager } from '@/components/employees/business-employees-manager'

type BusinessEmployeeRow = {
  id: string
  employee_id: string
  is_owner_created: boolean
  status: string
  employee: {
    id: string
    name: string
    username: string
    status: 'active' | 'suspended'
  }
  business_employee_roles: Array<{
    role_id: string
    role: {
      id: string
      name: string
    } | null
  }>
  business_employee_permissions: Array<{
    permission_id: string
    is_revoked: boolean
  }>
}

export default async function BusinessEmployeesPage({
  params,
}: {
  params: Promise<{ businessId: string }>
}) {
  const { businessId } = await params
  const user = await getUser()
  if (!user) redirect('/login')

  const supabase = await createClient()

  const { data: business } = await supabase
    .from('businesses')
    .select('id, name, tenant_id')
    .eq('id', businessId)
    .eq('tenant_id', user.id)
    .maybeSingle()

  if (!business) {
    notFound()
  }

  const admin = createServiceClient()

  const [employeesRes, rolesRes, permissionsRes, tenantEmployeesRes] = await Promise.all([
    admin
      .from('business_employees')
      .select(`
        id,
        employee_id,
        is_owner_created,
        status,
        employee:employees!inner(id, name, username, status),
        business_employee_roles(role_id, role:roles(id, name)),
        business_employee_permissions(permission_id, is_revoked)
      `)
      .eq('business_id', businessId)
      .order('created_at', { ascending: true }),
    admin
      .from('roles')
      .select('id, name, business_id, is_system_default')
      .eq('tenant_id', business.tenant_id)
      .or(`business_id.is.null,business_id.eq.${businessId}`)
      .order('name', { ascending: true }),
    admin
      .from('permissions')
      .select('id, codename, action, module:sys_modules(name)')
      .order('codename', { ascending: true }),
    admin
      .from('employees')
      .select('id, name, username, status')
      .eq('tenant_id', business.tenant_id)
      .order('name', { ascending: true }),
  ])

  const linkedEmployeeIds = new Set(
    (((employeesRes.data ?? []) as unknown as BusinessEmployeeRow[]).map((item) => item.employee_id))
  )

  const employees = ((employeesRes.data ?? []) as unknown as BusinessEmployeeRow[]).map((item) => {
    const roleNames = item.business_employee_roles
      .map((roleLink) => roleLink.role?.name)
      .filter((name): name is string => Boolean(name))

    const directPermissionOverrides: Record<string, 'grant' | 'revoke'> = {}
    for (const permissionLink of item.business_employee_permissions ?? []) {
      directPermissionOverrides[permissionLink.permission_id] = permissionLink.is_revoked ? 'revoke' : 'grant'
    }

    return {
      businessEmployeeId: item.id,
      employeeId: item.employee.id,
      name: item.employee.name,
      username: item.employee.username,
      employeeStatus: item.employee.status,
      relationStatus: item.status,
      isOwnerCreated: item.is_owner_created,
      roleIds: (item.business_employee_roles ?? []).map((roleLink) => roleLink.role_id),
      roleNames,
      directPermissionOverrides,
    }
  })

  const roles = (rolesRes.data ?? []).map((role) => ({
    id: role.id,
    name: role.name,
    businessId: role.business_id,
    isSystemDefault: role.is_system_default,
  }))

  const permissions = (permissionsRes.data ?? []).map((permission) => ({
    id: permission.id,
    codename: permission.codename,
    action: permission.action,
    moduleName: (permission.module as { name?: string } | null)?.name ?? 'general',
  }))

  const inheritableEmployees = (tenantEmployeesRes.data ?? [])
    .filter((employee) => !linkedEmployeeIds.has(employee.id))
    .map((employee) => ({
      id: employee.id,
      name: employee.name,
      username: employee.username,
      status: employee.status as 'active' | 'suspended',
    }))

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/dashboard/businesses/${businessId}`}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Users className="h-7 w-7" />
          Empleados de {business.name}
        </h1>
        <p className="text-muted-foreground mt-1">
          Gestiona empleados nativos y heredados, roles por negocio y permisos directos.
        </p>
      </div>

      <BusinessEmployeesManager
        businessId={businessId}
        employees={employees}
        roles={roles}
        permissions={permissions}
        inheritableEmployees={inheritableEmployees}
      />
    </div>
  )
}
