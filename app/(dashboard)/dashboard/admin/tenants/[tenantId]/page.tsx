// PASO 4 — Redirect default a pestaña cuenta y permisos
// Depende de: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/admin/tenants/[tenantId]/account/page.tsx
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/admin/tenants/[tenantId]/layout.tsx

import { redirect } from 'next/navigation'

export default async function TenantDetailIndexPage({
  params,
}: {
  params: Promise<{ tenantId: string }>
}) {
  const { tenantId } = await params
  redirect(`/dashboard/admin/tenants/${tenantId}/account`)
}
