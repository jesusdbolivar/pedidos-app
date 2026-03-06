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

  // Obtener formularios del negocio
  const { data: forms } = await supabase
    .from('form_templates')
    .select('id')
    .eq('business_id', businessId)

  const formIds = forms?.map(f => f.id) || []

  // Derivar clientes únicos de orders.form_data
  const { data: ordersData } = formIds.length > 0
    ? await supabase
        .from('orders')
        .select('form_data, created_at')
        .in('form_template_id', formIds)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
    : { data: [] }

  // Agrupar por teléfono para obtener clientes únicos
  const customerMap = new Map<string, {
    email: string
    name: string
    phone: string | null
    address: string | null
    firstOrder: string
    lastOrder: string
    totalOrders: number
    data: Record<string, any>
  }>()

  for (const order of ordersData || []) {
    const fd = order.form_data as any
    if (!fd) continue

    const email = fd.contact_email || fd.email || fd.correo || ''
    const phone = fd.contact_whatsapp || fd.phone || fd.telefono || ''
    const key = phone || email.toLowerCase()
    if (!key) continue

    const name = fd.contact_nombre || fd.nombre || fd.nombre_completo || fd.name || 'Sin Nombre'
    const address = fd.contact_direccion || fd.direccion || fd.address || ''

    const existing = customerMap.get(key)
    if (existing) {
      existing.totalOrders += 1
      // firstOrder es el más antiguo (como ordenamos desc, el último procesado es el más antiguo)
      existing.firstOrder = order.created_at
    } else {
      customerMap.set(key, {
        email: email || '',
        name,
        phone: phone || null,
        address: address || null,
        firstOrder: order.created_at,
        lastOrder: order.created_at,
        totalOrders: 1,
        data: fd,
      })
    }
  }

  const customers = Array.from(customerMap.values())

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
              Los clientes aparecerán automáticamente cuando realicen pedidos
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Cada vez que un cliente completa un pedido, sus datos se guardan automáticamente en el pedido.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
