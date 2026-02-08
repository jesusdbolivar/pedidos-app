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

  // Obtener clientes únicos del negocio
  const { data: orders } = await supabase
    .from('orders')
    .select('customer_data, created_at')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })

  // Agrupar y crear lista de clientes únicos
  const customersMap = new Map()
  orders?.forEach((order) => {
    const email = order.customer_data?.email || order.customer_data?.correo
    const name = order.customer_data?.nombre_completo ||
                 order.customer_data?.nombre ||
                 order.customer_data?.name ||
                 'Sin nombre'
    
    if (email) {
      if (!customersMap.has(email)) {
        customersMap.set(email, {
          email,
          name,
          phone: order.customer_data?.telefono || order.customer_data?.phone || null,
          address: order.customer_data?.direccion || order.customer_data?.address || null,
          firstOrder: order.created_at,
          lastOrder: order.created_at,
          totalOrders: 1,
          data: order.customer_data,
        })
      } else {
        const customer = customersMap.get(email)
        customer.totalOrders++
        customer.lastOrder = order.created_at
      }
    }
  })

  const customers = Array.from(customersMap.values())

  // Obtener conteo de pedidos por cliente
  for (const customer of customers) {
    const { count } = await supabase
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .eq('business_id', businessId)
      .contains('customer_data', { email: customer.email })

    customer.totalOrders = count || 0
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/dashboard/businesses">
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
