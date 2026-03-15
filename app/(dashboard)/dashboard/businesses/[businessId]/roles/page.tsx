// PASO 5 — Página de gestión de roles por negocio (tenant)
// Depende de: /workspaces/devcontainers/pedidos-app/components/roles/business-roles-manager.tsx
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/businesses/[businessId]/page.tsx

import Link from 'next/link'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { notFound, redirect } from 'next/navigation'
import { getUser } from '@/lib/auth-server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { ensureOrdersPermissionsSeeded } from '@/lib/rbac/seed-orders-permissions'
import { Button } from '@/components/ui/button'
import { BusinessRolesManager } from '@/components/roles/business-roles-manager'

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

export default async function BusinessRolesPage({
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
  await ensureOrdersPermissionsSeeded()

  const [rolesRes, permissionsRes] = await Promise.all([
    admin
      .from('roles')
      .select('id, name, business_id, is_system_default, role_permissions(permission_id)')
      .eq('tenant_id', business.tenant_id)
      .or(`business_id.is.null,business_id.eq.${businessId}`)
      .order('name', { ascending: true }),
    admin
      .from('permissions')
      .select('id, codename, action, module:sys_modules(name)')
      .order('codename', { ascending: true }),
  ])

  const roleRows = (rolesRes.data ?? []) as RoleRow[]
  const roleIds = roleRows.map((role) => role.id)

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

  const roles = roleRows.map((role) => {
    const usage = usageByRole.get(role.id)
    return {
    id: role.id,
    name: role.name,
    businessId: role.business_id,
    isSystemDefault: role.is_system_default,
    permissionIds: (role.role_permissions ?? []).map((link) => link.permission_id),
    activeAssignmentsCount: usage?.count ?? 0,
    activeAssignmentBusinessNames: usage ? Array.from(usage.businessNames).sort((a, b) => a.localeCompare(b)) : [],
  }
  })

  const permissions = (permissionsRes.data ?? []).map((permission) => ({
    id: permission.id,
    codename: permission.codename,
    action: permission.action,
    moduleName: (permission.module as { name?: string } | null)?.name ?? 'general',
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
          <ShieldCheck className="h-7 w-7" />
          Roles de {business.name}
        </h1>
        <p className="text-muted-foreground mt-1">
          Define roles del negocio o del tenant y asigna permisos atómicos a cada rol.
        </p>
      </div>

      <BusinessRolesManager
        businessId={businessId}
        roles={roles}
        permissions={permissions}
      />
    </div>
  )
}
