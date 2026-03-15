// PASO 4 — Resumen de cuenta y permisos del tenant
// Depende de: /workspaces/devcontainers/pedidos-app/components/ui/card.tsx
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/admin/tenants/[tenantId]/account/page.tsx

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

type TenantAccountSummaryProps = {
  tenant: {
    id: string
    email: string
    name: string
    status: string
    createdAt: string
  }
  featureFlags: {
    maxBusinesses: number
    maxProductsPerBusiness: number
    maxFormsPerBusiness: number
    maxOrdersPerMonth: number
    additionalOrders: number
    featureCustomFormBuilder: boolean
    featureMultipleBusinesses: boolean
    featureRealtimeEnabled: boolean
  } | null
}

export function TenantAccountSummary({ tenant, featureFlags }: TenantAccountSummaryProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Cuenta</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p><strong>Email:</strong> {tenant.email}</p>
          <p><strong>Nombre:</strong> {tenant.name}</p>
          <p className="flex items-center gap-2">
            <strong>Estado:</strong>
            <Badge variant={tenant.status === 'active' ? 'default' : 'destructive'}>{tenant.status}</Badge>
          </p>
          <p><strong>Fecha de creación:</strong> {new Date(tenant.createdAt).toLocaleString()}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Permisos y límites</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {featureFlags ? (
            <>
              <p><strong>Máx. negocios:</strong> {featureFlags.maxBusinesses}</p>
              <p><strong>Máx. productos/negocio:</strong> {featureFlags.maxProductsPerBusiness}</p>
              <p><strong>Máx. formularios/negocio:</strong> {featureFlags.maxFormsPerBusiness}</p>
              <p><strong>Máx. pedidos/mes:</strong> {featureFlags.maxOrdersPerMonth}</p>
              <p><strong>Pedidos adicionales:</strong> {featureFlags.additionalOrders}</p>
              <p><strong>Form Builder:</strong> {featureFlags.featureCustomFormBuilder ? 'ON' : 'OFF'}</p>
              <p><strong>Múltiples negocios:</strong> {featureFlags.featureMultipleBusinesses ? 'ON' : 'OFF'}</p>
              <p><strong>Realtime:</strong> {featureFlags.featureRealtimeEnabled ? 'ON' : 'OFF'}</p>
            </>
          ) : (
            <p className="text-muted-foreground">Sin configuración de feature flags.</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
