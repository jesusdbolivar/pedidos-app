import { getUser } from '@/lib/auth-server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { CustomersList } from '@/components/customers/customers-list'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Users, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

interface CustomersPageProps {
  params: Promise<{
    businessId: string
  }>
}

export default async function CustomersPage({ params }: CustomersPageProps) {
  const { businessId } = await params
  const user = await getUser()
  if (!user) redirect('/login')

  const supabase = await createClient()

  // Verificar que el negocio pertenece al usuario
  const { data: business } = await supabase
    .from('businesses')
    .select('*')
    .eq('id', businessId)
    .eq('tenant_id', user.id)
    .single()

  if (!business) redirect('/dashboard/businesses')

  // Obtener clientes de la tabla customers
  const { data: customersData } = await supabase
    .from('customers')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })

  const customers = customersData?.map(customer => {
    const data = customer.custom_data || {}
    const name = data.nombre || data.name || data.nombre_completo || 'Sin Nombre'
    const address = data.address || data.direccion || ''
    
    return {
      email: customer.email || '',
      name,
      phone: customer.phone,
      address,
      firstOrder: customer.created_at,
      lastOrder: customer.updated_at, // Idealmente traer la última orden real
      totalOrders: 1, // Por ahora placeholder, idealmente hacer count de orders
      data
    }
  }) || []

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/dashboard/businesses/${businessId}`}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-3xl font-bold">{business.name} - Clientes</h1>
        <p className="text-muted-foreground">
          Base de datos de clientes que han realizado pedidos
        </p>
      </div>

      {customers.length > 0 ? (
        <CustomersList customers={customers} businessId={businessId} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              No hay clientes registrados aún
            </CardTitle>
            <CardDescription>
              Los clientes se registrarán automáticamente cuando realicen pedidos
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Cada vez que un cliente completa un pedido, sus datos se guardan automáticamente en tu base de clientes.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
