// PASO 5 — Layout detalle tenant con tabs super admin
// Depende de: /workspaces/devcontainers/pedidos-app/lib/auth-server.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/admin/tenants/[tenantId]/**

import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getUser, isAdmin } from '@/lib/auth-server'
import { Button } from '@/components/ui/button'

export default async function TenantDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ tenantId: string }>
}) {
  const { tenantId } = await params
  const user = await getUser()
  if (!user) {
    redirect('/login')
  }

  const admin = await isAdmin(user.id)
  if (!admin) {
    redirect('/dashboard')
  }

  const supabase = await createClient()
  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, email, name, status')
    .eq('id', tenantId)
    .maybeSingle()

  if (!tenant) {
    notFound()
  }

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Detalle de Tenant</h1>
          <p className="text-muted-foreground mt-1">{tenant.email} · {tenant.name}</p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/dashboard/admin/tenants">Volver al listado</Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2 border-b pb-3">
        <Button variant="outline" size="sm" asChild>
          <Link href={`/dashboard/admin/tenants/${tenantId}/account`}>Cuenta y Permisos</Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href={`/dashboard/admin/tenants/${tenantId}/employees`}>Empleados por Negocio</Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href={`/dashboard/admin/tenants/${tenantId}/roles`}>Roles por Negocio</Link>
        </Button>
      </div>

      {children}
    </div>
  )
}
