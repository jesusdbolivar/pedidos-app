// PASO 2 — Pantalla principal operativa de empleado por negocio
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/permissions.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(employee)/employee/businesses/[businessId]/layout.tsx

import Link from 'next/link'
import { getUser } from '@/lib/auth-server'
import { getEmployeePermissions } from '@/lib/rbac/permissions'

export default async function EmployeeBusinessHomePage({
  params,
}: {
  params: Promise<{ businessId: string }>
}) {
  const { businessId } = await params
  const user = await getUser()

  if (!user) {
    return null
  }

  const permissions = await getEmployeePermissions(user.id, businessId)

  if (permissions.size === 0) {
    return (
      <div className="rounded-lg border bg-white p-6">
        <h2 className="text-xl font-semibold">Sin acceso</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Tu cuenta puede ingresar a este negocio, pero no tiene permisos operativos asignados.
        </p>
        <Link href="/employee" className="mt-4 inline-block text-primary underline">
          Volver al selector de negocios
        </Link>
      </div>
    )
  }

  return (
    <div className="rounded-lg border bg-white p-6">
      <h2 className="text-xl font-semibold">Panel de empleado</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Usa la navegación superior para acceder a los módulos habilitados según tus permisos.
      </p>
    </div>
  )
}
