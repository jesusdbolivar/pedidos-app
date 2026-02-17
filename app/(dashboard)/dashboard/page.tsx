import { getUser, getTenant } from '@/lib/auth-server'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import Link from 'next/link'
import { Building2, Package, ShoppingCart, Users } from 'lucide-react'

export default async function DashboardPage() {
  const user = await getUser()
  const tenant = user ? await getTenant(user.id) : null
  const supabase = await createClient()

  // Business Count
  const { count: businessCount } = await supabase
    .from('businesses')
    .select('*', { count: 'exact', head: true })
    .eq('tenant_id', user?.id)
    .is('deleted_at', null)

  // Products Count (across all businesses of tenant, only active products)
  const { count: productCount } = await supabase
    .from('products')
    .select('*', { count: 'exact', head: true })
    .in(
      'business_id',
      (
        await supabase
          .from('businesses')
          .select('id')
          .eq('tenant_id', user?.id)
          .is('deleted_at', null)
      ).data?.map((b) => b.id) || []
    )
    .eq('is_active', true)
    .is('deleted_at', null)

  // Orders Count (This month, excluding deleted orders)
  const startOfMonth = new Date()
  startOfMonth.setDate(1)
  startOfMonth.setHours(0, 0, 0, 0)
  
  const { count: ordersCount } = await supabase
    .from('orders')
    .select('*', { count: 'exact', head: true })
    .in(
      'form_template_id',
       (
        await supabase
          .from('form_templates')
          .select('id')
          .in('business_id', (
              await supabase
              .from('businesses')
              .select('id')
              .eq('tenant_id', user?.id)
              .is('deleted_at', null)
          ).data?.map(b => b.id) || [])
          .is('deleted_at', null)
       ).data?.map(f => f.id) || []
    )
    .gte('created_at', startOfMonth.toISOString())
    .is('deleted_at', null)

  // Customers Count (Total unique customers, excluding deleted)
  const { count: customersCount } = await supabase
    .from('customers')
    .select('*', { count: 'exact', head: true })
    .in(
      'business_id',
      (
        await supabase
          .from('businesses')
          .select('id')
          .eq('tenant_id', user?.id)
          .is('deleted_at', null)
      ).data?.map((b) => b.id) || []
    )
    .is('deleted_at', null)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">
          Bienvenido, {tenant?.name || 'Usuario'}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link href="/dashboard/businesses" className="block">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Negocios
            </CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{businessCount || 0}</div>
            <p className="text-xs text-muted-foreground">
              Negocios registrados
            </p>
          </CardContent>
        </Card>
        </Link>

        <Link href="/dashboard/businesses" className="block">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Productos
            </CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{productCount || 0}</div>
            <p className="text-xs text-muted-foreground">
              Total de productos
            </p>
          </CardContent>
        </Card>
        </Link>

        <Link href="/dashboard/businesses" className="block">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Pedidos
            </CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{ordersCount || 0}</div>
            <p className="text-xs text-muted-foreground">
              Este mes
            </p>
          </CardContent>
        </Card>
        </Link>

        <Link href="/dashboard/businesses" className="block">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Clientes
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{customersCount || 0}</div>
            <p className="text-xs text-muted-foreground">
              Total de clientes
            </p>
          </CardContent>
        </Card>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Comenzar</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <h3 className="font-semibold">1. Crea tu primer negocio</h3>
            <p className="text-sm text-muted-foreground">
              Ve a la sección de Negocios y crea tu primer negocio para comenzar a gestionar pedidos.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold">2. Agrega productos</h3>
            <p className="text-sm text-muted-foreground">
              Una vez creado el negocio, agrega los productos que vas a ofrecer con sus precios.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold">3. Crea un formulario</h3>
            <p className="text-sm text-muted-foreground">
              Diseña un formulario personalizado para recibir pedidos de tus clientes.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
