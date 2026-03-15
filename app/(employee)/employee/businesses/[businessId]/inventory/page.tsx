// PASO 2 — Vista operativa de inventario para empleado
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/require-permission.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/components/employee/employee-dashboard-nav.tsx

import Link from 'next/link'
import { getUser } from '@/lib/auth-server'
import { requirePermission } from '@/lib/rbac/require-permission'

export default async function EmployeeInventoryPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params
  const user = await getUser()
  if (!user) return null

  const authz = await requirePermission({ userId: user.id, businessId, codename: 'inventory.ver' })
  if (!authz.authorized) {
    return (
      <div className="rounded-lg border bg-white p-6">
        <h2 className="text-xl font-semibold">Sin acceso a inventario</h2>
        <Link href={`/employee/businesses/${businessId}`} className="mt-3 inline-block text-primary underline">
          Volver al panel
        </Link>
      </div>
    )
  }

  return (
    <div className="rounded-lg border bg-white p-6">
      <h2 className="text-xl font-semibold">Inventario</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Módulo habilitado para empleado. La integración operativa completa se conectará en las siguientes fases.
      </p>
    </div>
  )
}
