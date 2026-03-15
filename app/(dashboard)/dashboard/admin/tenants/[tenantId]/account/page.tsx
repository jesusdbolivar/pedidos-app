// PASO 4 — Pestaña cuenta y permisos del tenant para super admin
// Depende de: /workspaces/devcontainers/pedidos-app/components/admin/tenant-account-summary.tsx
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/admin/tenants/[tenantId]/layout.tsx

import { notFound } from 'next/navigation'
import { createServiceClient } from '@/lib/supabase/admin'
import { TenantAccountSummary } from '@/components/admin/tenant-account-summary'

export default async function TenantAccountTabPage({
  params,
}: {
  params: Promise<{ tenantId: string }>
}) {
  const { tenantId } = await params
  const admin = createServiceClient()

  const [{ data: tenant }, { data: flags }] = await Promise.all([
    admin
      .from('tenants')
      .select('id, email, name, status, created_at')
      .eq('id', tenantId)
      .maybeSingle(),
    admin
      .from('feature_flags')
      .select(`
        max_businesses,
        max_products_per_business,
        max_forms_per_business,
        max_orders_per_month,
        additional_orders,
        feature_custom_form_builder,
        feature_multiple_businesses,
        feature_realtime_enabled
      `)
      .eq('tenant_id', tenantId)
      .maybeSingle(),
  ])

  if (!tenant) {
    notFound()
  }

  return (
    <TenantAccountSummary
      tenant={{
        id: tenant.id,
        email: tenant.email,
        name: tenant.name,
        status: tenant.status,
        createdAt: tenant.created_at,
      }}
      featureFlags={
        flags
          ? {
              maxBusinesses: flags.max_businesses,
              maxProductsPerBusiness: flags.max_products_per_business,
              maxFormsPerBusiness: flags.max_forms_per_business,
              maxOrdersPerMonth: flags.max_orders_per_month,
              additionalOrders: flags.additional_orders,
              featureCustomFormBuilder: flags.feature_custom_form_builder,
              featureMultipleBusinesses: flags.feature_multiple_businesses,
              featureRealtimeEnabled: Boolean(flags.feature_realtime_enabled),
            }
          : null
      }
    />
  )
}
