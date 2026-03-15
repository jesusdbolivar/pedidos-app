// PASO 2 — Vista operativa de empleados para empleado con permiso explícito
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/require-permission.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/components/employee/employee-dashboard-nav.tsx

import Link from 'next/link'
import { getUser } from '@/lib/auth-server'
import { requirePermission } from '@/lib/rbac/require-permission'

export default async function EmployeeEmployeesPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params
  const user = await getUser()
  if (!user) return null

  const authz = await requirePermission({ userId: user.id, businessId, codename: 'employees.ver' })
  if (!authz.authorized) {
    return (
      <div className="rounded-lg border bg-white p-6">
        <h2 className="text-xl font-semibold">Sin acceso a gestión de empleados</h2>
        <Link href={`/employee/businesses/${businessId}`} className="mt-3 inline-block text-primary underline">
          Volver al panel
        </Link>
      </div>
    )
  }

  return (
    <div className="rounded-lg border bg-white p-6">
      <h2 className="text-xl font-semibold">Empleados</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Vista permitida por permiso explícito. La gestión detallada llegará en las fases de administración.
      </p>
    </div>
  )
}
