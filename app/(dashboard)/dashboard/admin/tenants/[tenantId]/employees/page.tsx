// PASO 4 — Pestaña empleados por negocio en detalle tenant super admin
// Depende de: /workspaces/devcontainers/pedidos-app/components/admin/tenant-employees-by-business.tsx
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/admin/tenants/[tenantId]/layout.tsx

import { createServiceClient } from '@/lib/supabase/admin'
import { TenantEmployeesByBusiness } from '@/components/admin/tenant-employees-by-business'

type BusinessRow = {
  id: string
  name: string
  slug: string
}

type RoleRow = {
  id: string
  name: string
  business_id: string | null
}

type PermissionRow = {
  id: string
  codename: string
  module: { name?: string } | null
}

type BusinessEmployeeRow = {
  business_id: string
  employee: {
    id: string
    name: string
    username: string
    status: 'active' | 'suspended'
  }
  business_employee_roles: Array<{ role_id: string }>
  business_employee_permissions: Array<{ permission_id: string; is_revoked: boolean }>
}

export default async function TenantEmployeesTabPage({
  params,
}: {
  params: Promise<{ tenantId: string }>
}) {
  const { tenantId } = await params
  const admin = createServiceClient()

  const [{ data: businesses }, { data: roles }, { data: permissions }] = await Promise.all([
    admin
      .from('businesses')
      .select('id, name, slug')
      .eq('tenant_id', tenantId)
      .is('deleted_at', null)
      .order('name', { ascending: true }),
    admin
      .from('roles')
      .select('id, name, business_id, tenant_id')
      .eq('tenant_id', tenantId)
      .order('name', { ascending: true }),
    admin
      .from('permissions')
      .select('id, codename, module:sys_modules(name)')
      .order('codename', { ascending: true }),
  ])

  const businessList = (businesses ?? []) as BusinessRow[]
  const roleList = (roles ?? []) as RoleRow[]
  const permissionsList = (permissions ?? []) as PermissionRow[]

  const businessIds = businessList.map((business) => business.id)

  const { data: businessEmployees } = businessIds.length
    ? await admin
        .from('business_employees')
        .select(`
          id,
          business_id,
          employee_id,
          employee:employees!inner(id, name, username, status),
          business_employee_roles(role_id),
          business_employee_permissions(permission_id, is_revoked)
        `)
        .in('business_id', businessIds)
    : { data: [] as BusinessEmployeeRow[] }

  const businessEmployeeList = (businessEmployees ?? []) as BusinessEmployeeRow[]

  const permissionList = permissionsList.map((permission) => ({
    id: permission.id,
    codename: permission.codename,
    moduleName: permission.module?.name ?? 'general',
  }))

  const blocks = businessList.map((business) => {
    const businessRoleList = roleList
      .filter((role) => role.business_id === null || role.business_id === business.id)
      .map((role) => ({
        id: role.id,
        name: role.name,
      }))

    const employeeRows = businessEmployeeList
      .filter((row) => row.business_id === business.id)
      .map((row) => {
        const roleIds = (row.business_employee_roles ?? []).map((item) => item.role_id)
        const roleNames = businessRoleList
          .filter((role) => roleIds.includes(role.id))
          .map((role) => role.name)

        const directPermissionOverrides: Record<string, 'grant' | 'revoke'> = {}
        for (const permissionOverride of row.business_employee_permissions ?? []) {
          directPermissionOverrides[permissionOverride.permission_id] =
            permissionOverride.is_revoked ? 'revoke' : 'grant'
        }

        return {
          employeeId: row.employee.id,
          name: row.employee.name,
          username: row.employee.username,
          status: row.employee.status,
          roleIds,
          roleNames,
          directPermissionOverrides,
        }
      })

    return {
      businessId: business.id,
      businessName: business.name,
      businessSlug: business.slug,
      roles: businessRoleList,
      permissions: permissionList,
      employees: employeeRows,
    }
  })

  return <TenantEmployeesByBusiness businesses={blocks} />
}
