// PASO 5 — Panel operativo de pedidos para empleado
// Depende de: /workspaces/devcontainers/pedidos-app/components/orders/quick-order-dialog.tsx
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(employee)/employee/businesses/[businessId]/orders/page.tsx

'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { FormTemplate } from '@/types/database'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { QuickOrderDialog } from '@/components/orders/quick-order-dialog'

type EmployeeOrdersPanelProps = {
  businessId: string
  forms: FormTemplate[]
  canCreateOrders: boolean
}

export function EmployeeOrdersPanel({ businessId, forms, canCreateOrders }: EmployeeOrdersPanelProps) {
  const router = useRouter()
  const [quickOrderOpen, setQuickOrderOpen] = useState(false)

  if (forms.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Pedidos</CardTitle>
          <CardDescription>No hay formularios activos para generar pedidos.</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Pedidos</CardTitle>
          <CardDescription>
            Crea pedidos operativos para el negocio desde formularios habilitados.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => setQuickOrderOpen(true)} disabled={!canCreateOrders}>
            Nueva orden rápida
          </Button>
          {!canCreateOrders ? (
            <p className="text-sm text-muted-foreground mt-3">
              Tu rol actual no tiene permiso `orders.crear` para generar pedidos.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <QuickOrderDialog
        open={quickOrderOpen}
        onOpenChange={setQuickOrderOpen}
        businessId={businessId}
        forms={forms.map((form) => ({ id: form.id, name: form.name }))}
        prefetchedForms={forms}
        onOrderCreated={() => {
          setQuickOrderOpen(false)
          router.refresh()
        }}
      />
    </div>
  )
}
