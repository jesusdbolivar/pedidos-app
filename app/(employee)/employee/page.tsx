// PASO 2 — Entrada del empleado con selector de negocios activos
// Depende de: /workspaces/devcontainers/pedidos-app/components/employee/employee-business-selector.tsx
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(employee)/layout.tsx

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { getUser } from '@/lib/auth-server'
import { EmployeeBusinessSelector } from '@/components/employee/employee-business-selector'

type BusinessEmployeeRow = {
  business_id: string
  status: string
  business: {
    id: string
    name: string
    slug: string
    images: {
      logo?: string
    } | null
  }
}

export default async function EmployeeLandingPage() {
  const user = await getUser()
  if (!user) redirect('/login')

  const supabase = await createClient()
  const admin = createServiceClient()

  const { data: employeeUser } = await supabase
    .from('employees')
    .select('id, status')
    .eq('id', user.id)
    .maybeSingle()

  if (!employeeUser || employeeUser.status !== 'active') {
    redirect('/dashboard')
  }

  const { data: rows, error } = await admin
    .from('business_employees')
    .select('business_id, status, business:businesses!inner(id, name, slug, images), employee:employees!inner(status)')
    .eq('employee_id', user.id)
    .eq('status', 'active')
    .eq('employee.status', 'active')

  if (error) {
    return (
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold">No fue posible cargar tus negocios</h1>
        <p className="text-muted-foreground mt-2">Intenta de nuevo más tarde.</p>
      </div>
    )
  }

  const businesses = ((rows ?? []) as unknown as BusinessEmployeeRow[])
    .filter((row) => row.status === 'active')
    .map((row) => ({
      businessId: row.business.id,
      businessName: row.business.name,
      businessSlug: row.business.slug,
      logoPath: row.business.images?.logo ?? null,
    }))

  if (businesses.length === 0) {
    return (
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold">No tienes negocios activos</h1>
        <p className="text-muted-foreground mt-2">
          Tu usuario no tiene asignaciones activas en este momento. Contacta al administrador.
        </p>
      </div>
    )
  }

  if (businesses.length === 1) {
    redirect(`/employee/businesses/${businesses[0].businessId}`)
  }

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Selecciona un negocio</h1>
        <p className="text-muted-foreground mt-2">
          Solo verás los negocios donde tienes acceso activo.
        </p>
      </div>

      <EmployeeBusinessSelector businesses={businesses} />
    </div>
  )
}
