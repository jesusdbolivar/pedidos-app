// PASO 2 — Layout operativo por negocio para empleado
// Depende de: /workspaces/devcontainers/pedidos-app/components/employee/employee-dashboard-nav.tsx
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(employee)/employee/businesses/[businessId]/page.tsx

import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getUser } from '@/lib/auth-server'
import { createClient } from '@/lib/supabase/server'
import { EmployeeDashboardNav } from '@/components/employee/employee-dashboard-nav'
import { getBusinessActorContext } from '@/lib/rbac/context'

export default async function EmployeeBusinessLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ businessId: string }>
}) {
  const { businessId } = await params
  const user = await getUser()
  if (!user) redirect('/login')

  const supabase = await createClient()
  const { data: business } = await supabase
    .from('businesses')
    .select('id, name, slug')
    .eq('id', businessId)
    .maybeSingle()

  if (!business) notFound()

  const actor = await getBusinessActorContext(user.id, businessId)
  if (!actor) {
    return (
      <div className="container mx-auto px-4 py-8 space-y-4">
        <h1 className="text-2xl font-bold">No tienes acceso a este negocio</h1>
        <Link href="/employee" className="text-primary underline">
          Volver al selector de negocios
        </Link>
      </div>
    )
  }

  if (actor.actorType === 'owner' || actor.actorType === 'super_admin') {
    redirect(`/dashboard/businesses/${businessId}`)
  }

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">{business.name}</h1>
        <p className="text-sm text-muted-foreground">/{business.slug}</p>
      </div>

      <EmployeeDashboardNav businessId={businessId} />

      <div>{children}</div>
    </div>
  )
}
