// PASO 5 — Vista operativa de pedidos para empleado con orden rápida
// Depende de: /workspaces/devcontainers/pedidos-app/components/orders/employee-orders-panel.tsx
// Es importado por: /workspaces/devcontainers/pedidos-app/components/employee/employee-dashboard-nav.tsx

import Link from 'next/link'
import { getUser } from '@/lib/auth-server'
import { requirePermission } from '@/lib/rbac/require-permission'
import { createServiceClient } from '@/lib/supabase/admin'
import { EmployeeOrdersPanel } from '@/components/orders/employee-orders-panel'
import { EmployeeOrdersList } from '@/components/orders/employee-orders-list'
import type { FormTemplate } from '@/types/database'

export default async function EmployeeOrdersPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params
  const user = await getUser()
  if (!user) return null

  const authz = await requirePermission({ userId: user.id, businessId, codename: 'orders.ver' })
  if (!authz.authorized) {
    return (
      <div className="rounded-lg border bg-white p-6">
        <h2 className="text-xl font-semibold">Sin acceso a pedidos</h2>
        <Link href={`/employee/businesses/${businessId}`} className="mt-3 inline-block text-primary underline">
          Volver al panel
        </Link>
      </div>
    )
  }

  const canCreate = await requirePermission({ userId: user.id, businessId, codename: 'orders.crear' })
  const canEditStatus = await requirePermission({ userId: user.id, businessId, codename: 'orders.editar_estado' })

  const admin = createServiceClient()
  const { data: forms } = await admin
    .from('form_templates')
    .select('*')
    .eq('business_id', businessId)
    .is('deleted_at', null)
    .order('name', { ascending: true })

  const formList = (forms ?? []) as FormTemplate[]

  return (
    <div className="space-y-6">
      <EmployeeOrdersPanel
        businessId={businessId}
        forms={formList}
        canCreateOrders={canCreate.authorized}
      />
      <EmployeeOrdersList
        businessId={businessId}
        forms={formList.map((form) => ({ id: form.id, name: form.name }))}
        canEditStatus={canEditStatus.authorized}
      />
    </div>
  )
}
