// PASO 5 — Pestaña roles por negocio en detalle tenant super admin
// Depende de: /workspaces/devcontainers/pedidos-app/components/admin/tenant-roles-by-business.tsx
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/admin/tenants/[tenantId]/layout.tsx

import { createServiceClient } from '@/lib/supabase/admin'
import { TenantRolesByBusiness } from '@/components/admin/tenant-roles-by-business'
import { ensureOrdersPermissionsSeeded } from '@/lib/rbac/seed-orders-permissions'

type BusinessRow = {
  id: string
  name: string
  slug: string
}

type RoleRow = {
  id: string
  name: string
  business_id: string | null
  is_system_default: boolean
  role_permissions: Array<{ permission_id: string }>
}

type RoleAssignmentRow = {
  role_id: string
  business_employee: {
    status: string
    business: { name: string } | { name: string }[] | null
    employee: { status: string } | { status: string }[] | null
  } | null
}

type PermissionRow = {
  id: string
  codename: string
  action: string
  module: { name?: string } | null
}

export default async function TenantRolesTabPage({
  params,
}: {
  params: Promise<{ tenantId: string }>
}) {
  const { tenantId } = await params
  const admin = createServiceClient()
  await ensureOrdersPermissionsSeeded()

  const [{ data: businesses }, { data: roles }, { data: permissions }] = await Promise.all([
    admin
      .from('businesses')
      .select('id, name, slug')
      .eq('tenant_id', tenantId)
      .is('deleted_at', null)
      .order('name', { ascending: true }),
    admin
      .from('roles')
      .select('id, name, business_id, is_system_default, role_permissions(permission_id)')
      .eq('tenant_id', tenantId)
      .order('name', { ascending: true }),
    admin
      .from('permissions')
      .select('id, codename, action, module:sys_modules(name)')
      .order('codename', { ascending: true }),
  ])

  const businessList = (businesses ?? []) as BusinessRow[]
  const roleList = (roles ?? []) as RoleRow[]
  const permissionsList = (permissions ?? []) as PermissionRow[]

  const roleIds = roleList.map((role) => role.id)
  const { data: assignmentRes } = roleIds.length
    ? await admin
        .from('business_employee_roles')
        .select(`
          role_id,
          business_employee:business_employees!inner(
            status,
            business:businesses!inner(name),
            employee:employees!inner(status)
          )
        `)
        .in('role_id', roleIds)
    : { data: [] as RoleAssignmentRow[] }

  const usageByRole = new Map<string, { count: number; businessNames: Set<string> }>()
  for (const row of ((assignmentRes ?? []) as RoleAssignmentRow[])) {
    const be = row.business_employee
    if (!be || be.status !== 'active') continue

    const employee = Array.isArray(be.employee) ? be.employee[0] : be.employee
    if (!employee || employee.status !== 'active') continue

    const entry = usageByRole.get(row.role_id) ?? { count: 0, businessNames: new Set<string>() }
    entry.count += 1

    const business = Array.isArray(be.business) ? be.business[0] : be.business
    if (business?.name) entry.businessNames.add(business.name)
    usageByRole.set(row.role_id, entry)
  }

  const blocks = businessList.map((business) => ({
    businessId: business.id,
    businessName: business.name,
    businessSlug: business.slug,
    roles: roleList
      .filter((role) => role.business_id === null || role.business_id === business.id)
      .map((role) => ({
        id: role.id,
        name: role.name,
        businessId: role.business_id,
        isSystemDefault: role.is_system_default,
        permissionIds: (role.role_permissions ?? []).map((link) => link.permission_id),
        activeAssignmentsCount: usageByRole.get(role.id)?.count ?? 0,
        activeAssignmentBusinessNames: usageByRole.get(role.id)
          ? Array.from(usageByRole.get(role.id)!.businessNames).sort((a, b) => a.localeCompare(b))
          : [],
      })),
  }))

  const permissionData = permissionsList.map((permission) => ({
    id: permission.id,
    codename: permission.codename,
    action: permission.action,
    moduleName: permission.module?.name ?? 'general',
  }))

  return <TenantRolesByBusiness businesses={blocks} permissions={permissionData} />
}
