import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { 
  Building2, 
  Package, 
  FileText, 
  ShoppingCart, 
  Users,
  Calendar,
  Mail,
  Phone,
  Settings,
} from 'lucide-react'
import Link from 'next/link'
import { EditBusinessButton } from '@/components/businesses/edit-business-button'

interface BusinessDetailPageProps {
  params: Promise<{ businessId: string }>
}

export default async function BusinessDetailPage({ params }: BusinessDetailPageProps) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Await params
  const { businessId } = await params

  // Obtener datos del negocio
  const { data: business, error } = await supabase
    .from('businesses')
    .select('*')
    .eq('id', businessId)
    .eq('tenant_id', user.id)
    .single()

  if (error || !business) {
    notFound()
  }

  // Obtener estadísticas
  const [productsCount, formsCount, ordersCount, customersCount] = await Promise.all([
    supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('business_id', businessId)
      .is('deleted_at', null),
    supabase
      .from('form_templates')
      .select('id', { count: 'exact', head: true })
      .eq('business_id', businessId)
      .is('deleted_at', null),
    supabase
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .in(
        'form_template_id',
        (
          await supabase
            .from('form_templates')
            .select('id')
            .eq('business_id', businessId)
        ).data?.map(f => f.id) || []
      ),
    supabase
      .from('customers')
      .select('id', { count: 'exact', head: true })
      .eq('business_id', businessId),
  ])

  const stats = [
    {
      title: 'Productos',
      value: productsCount.count || 0,
      icon: Package,
      href: `/dashboard/businesses/${businessId}/products`,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
    },
    {
      title: 'Formularios',
      value: formsCount.count || 0,
      icon: FileText,
      href: `/dashboard/businesses/${businessId}/forms`,
      color: 'text-green-600',
      bgColor: 'bg-green-50',
    },
    {
      title: 'Pedidos',
      value: ordersCount.count || 0,
      icon: ShoppingCart,
      href: `/dashboard/businesses/${businessId}/orders`,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50',
    },
    {
      title: 'Clientes',
      value: customersCount.count || 0,
      icon: Users,
      href: `/dashboard/businesses/${businessId}/customers`,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50',
    },
  ]

  return (
    <div className="container mx-auto py-8">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center">
            <Building2 className="h-8 w-8 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold">{business.name}</h1>
            <p className="text-muted-foreground mt-1">
              {business.description || 'Sin descripción'}
            </p>
          </div>
        </div>
        <EditBusinessButton business={business} />
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <Link key={stat.title} href={stat.href}>
              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {stat.title}
                  </CardTitle>
                  <div className={`h-10 w-10 rounded-lg ${stat.bgColor} flex items-center justify-center`}>
                    <Icon className={`h-5 w-5 ${stat.color}`} />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{stat.value}</div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Ver todos →
                  </p>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>

      {/* Information */}
      <Card>
        <CardHeader>
          <CardTitle>Información del Negocio</CardTitle>
          <CardDescription>Detalles y configuración</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div>
                <div className="font-medium">Fecha de Creación</div>
                <div className="text-sm text-muted-foreground">
                  {new Date(business.created_at).toLocaleDateString('es-ES', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </div>
              </div>
            </div>

            {business.contact_email && (
              <div className="flex items-start gap-3">
                <Mail className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <div className="font-medium">Email de Contacto</div>
                  <div className="text-sm text-muted-foreground">
                    {business.contact_email}
                  </div>
                </div>
              </div>
            )}

            {business.contact_phone && (
              <div className="flex items-start gap-3">
                <Phone className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <div className="font-medium">Teléfono de Contacto</div>
                  <div className="text-sm text-muted-foreground">
                    {business.contact_phone}
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Acciones Rápidas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Link href={`/dashboard/businesses/${businessId}/products`}>
              <Button variant="outline" className="w-full justify-start">
                <Package className="mr-2 h-4 w-4" />
                Gestionar Productos
              </Button>
            </Link>
            <Link href={`/dashboard/businesses/${businessId}/forms`}>
              <Button variant="outline" className="w-full justify-start mt-2">
                <FileText className="mr-2 h-4 w-4" />
                Gestionar Formularios
              </Button>
            </Link>
            <Link href={`/dashboard/businesses/${businessId}/orders`}>
              <Button variant="outline" className="w-full justify-start mt-2">
                <ShoppingCart className="mr-2 h-4 w-4" />
                Ver Pedidos
              </Button>
            </Link>
            <Link href={`/dashboard/businesses/${businessId}/customers`}>
              <Button variant="outline" className="w-full justify-start mt-2">
                <Users className="mr-2 h-4 w-4" />
                Ver Clientes
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Configuración</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Link href={`/dashboard/businesses/${businessId}/notifications`}>
              <Button variant="outline" className="w-full justify-start mt-2">
                <Mail className="mr-2 h-4 w-4" />
                Configurar Notificaciones
              </Button>
            </Link>
            <Link href={`/dashboard/businesses/${businessId}/settings/smtp`}>
              <Button variant="outline" className="w-full justify-start mt-2">
                <Settings className="mr-2 h-4 w-4" />
                Configuración SMTP (Email)
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
