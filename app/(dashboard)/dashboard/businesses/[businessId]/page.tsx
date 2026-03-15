// PASO 4 — Restaurar detalle general del negocio sin dashboard de inventario embebido
// Depende de: app/(dashboard)/dashboard/businesses/[businessId]/inventory/page.tsx
// Es importado por: navegación de dashboard de negocio

import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  Package,
  FileText,
  ShoppingCart,
  Users,
  Calendar,
  Mail,
  Phone,
  Settings,
  Boxes,
  Youtube,
  ShieldCheck,
} from 'lucide-react'
import Link from 'next/link'
import { FormattedDate } from '@/components/ui/formatted-date'
import { EditBusinessButton } from '@/components/businesses/edit-business-button'
import { countUserBusinessImages } from '@/lib/supabase/business-image-quota'
import { BusinessAvatar } from '@/components/businesses/business-avatar'

interface BusinessDetailPageProps {
  params: Promise<{ businessId: string }>
}

export default async function BusinessDetailPage({ params }: BusinessDetailPageProps) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { businessId } = await params

  const { data: business, error } = await supabase
    .from('businesses')
    .select('*')
    .eq('id', businessId)
    .eq('tenant_id', user.id)
    .single()

  if (error || !business) {
    notFound()
  }

  const { data: features } = await supabase
    .from('feature_flags')
    .select('max_business_images')
    .eq('tenant_id', user.id)
    .single()

  const currentImagesInBucket = await countUserBusinessImages(user.id)

  const [productsCount, formsCount, ordersResult] = await Promise.all([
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
      .select('form_data, form_template_id')
      .in(
        'form_template_id',
        (
          await supabase
            .from('form_templates')
            .select('id')
            .eq('business_id', businessId)
        ).data?.map((f) => f.id) || []
      )
      .is('deleted_at', null),
  ])

  const ordersData = ordersResult.data || []
  const uniqueCustomers = new Set<string>()
  ordersData.forEach((order: { form_data: Record<string, unknown> | null }) => {
    const fd = order.form_data
    const phone =
      (typeof fd?.contact_whatsapp === 'string' && fd.contact_whatsapp) ||
      (typeof fd?.phone === 'string' && fd.phone) ||
      (typeof fd?.telefono === 'string' && fd.telefono)
    const email =
      (typeof fd?.contact_email === 'string' && fd.contact_email) ||
      (typeof fd?.email === 'string' && fd.email) ||
      (typeof fd?.correo === 'string' && fd.correo)

    if (phone) uniqueCustomers.add(phone)
    else if (email) uniqueCustomers.add(email.toLowerCase())
  })

  const maxBusinessImages = features?.max_business_images ?? 3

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
      value: ordersData.length,
      icon: ShoppingCart,
      href: `/dashboard/businesses/${businessId}/orders`,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50',
    },
    {
      title: 'Clientes',
      value: uniqueCustomers.size,
      icon: Users,
      href: `/dashboard/businesses/${businessId}/customers`,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50',
    },
  ]

  return (
    <div className="container mx-auto py-4 md:py-8 px-4 md:px-0">
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6 md:mb-8">
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          <BusinessAvatar
            logoPath={business.images?.logo}
            updatedAt={business.updated_at ?? undefined}
            name={business.name}
            size="lg"
          />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl md:text-3xl font-bold wrap-break-word">{business.name}</h1>
            <p className="text-sm md:text-base text-muted-foreground mt-1 line-clamp-2">
              {business.description || 'Sin descripción'}
            </p>
          </div>
        </div>
        <div className="w-full md:w-auto">
          <EditBusinessButton
            business={business}
            maxBusinessImages={maxBusinessImages}
            currentBusinessImagesCount={currentImagesInBucket}
          />
        </div>
      </div>

      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 mb-6 md:mb-8">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <Link key={stat.title} href={stat.href}>
              <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground truncate">
                    {stat.title}
                  </CardTitle>
                  <div className={`h-10 w-10 rounded-lg ${stat.bgColor} flex items-center justify-center shrink-0`}>
                    <Icon className={`h-5 w-5 ${stat.color}`} />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl md:text-3xl font-bold">{stat.value}</div>
                  <p className="text-xs text-muted-foreground mt-1">Ver todos →</p>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>

      <Card className="mb-6 md:mb-8">
        <CardHeader>
          <CardTitle className="text-lg md:text-xl">Información del Negocio</CardTitle>
          <CardDescription>Detalles y configuración</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Calendar className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="font-medium text-sm md:text-base">Fecha de Creación</div>
                <div className="text-xs md:text-sm text-muted-foreground">
                  <FormattedDate date={business.created_at} formatStr="d 'de' MMMM, yyyy" />
                </div>
              </div>
            </div>

            {business.contact_email && (
              <div className="flex items-start gap-3">
                <Mail className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-sm md:text-base">Email de Contacto</div>
                  <div className="text-xs md:text-sm text-muted-foreground truncate">
                    {business.contact_email}
                  </div>
                </div>
              </div>
            )}

            {business.contact_phone && (
              <div className="flex items-start gap-3">
                <Phone className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="font-medium text-sm md:text-base">Teléfono de Contacto</div>
                  <div className="text-xs md:text-sm text-muted-foreground">
                    {business.contact_phone}
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base md:text-lg">Acciones Rápidas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Link href={`/dashboard/businesses/${businessId}/products`}>
              <Button variant="outline" className="w-full justify-start text-sm md:text-base">
                <Package className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Gestionar Productos</span>
                <span className="sm:hidden">Productos</span>
              </Button>
            </Link>
            <Link href={`/dashboard/businesses/${businessId}/forms`}>
              <Button variant="outline" className="w-full justify-start text-sm md:text-base mt-2">
                <FileText className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Gestionar Formularios</span>
                <span className="sm:hidden">Formularios</span>
              </Button>
            </Link>
            <Link href={`/dashboard/businesses/${businessId}/orders`}>
              <Button variant="outline" className="w-full justify-start text-sm md:text-base mt-2">
                <ShoppingCart className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Ver Pedidos</span>
                <span className="sm:hidden">Pedidos</span>
              </Button>
            </Link>
            <Link href={`/dashboard/businesses/${businessId}/customers`}>
              <Button variant="outline" className="w-full justify-start text-sm md:text-base mt-2">
                <Users className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Ver Clientes</span>
                <span className="sm:hidden">Clientes</span>
              </Button>
            </Link>
            <Link href={`/dashboard/businesses/${businessId}/employees`}>
              <Button variant="outline" className="w-full justify-start text-sm md:text-base mt-2">
                <Users className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Gestionar Empleados</span>
                <span className="sm:hidden">Empleados</span>
              </Button>
            </Link>
            <Link href={`/dashboard/businesses/${businessId}/roles`}>
              <Button variant="outline" className="w-full justify-start text-sm md:text-base mt-2">
                <ShieldCheck className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Gestionar Roles</span>
                <span className="sm:hidden">Roles</span>
              </Button>
            </Link>
            <Link href={`/dashboard/businesses/${businessId}/inventory`}>
              <Button variant="outline" className="w-full justify-start text-sm md:text-base mt-2 border-rose-200 text-rose-700 hover:bg-rose-50">
                <Boxes className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Centro de Inventario</span>
                <span className="sm:hidden">Inventario</span>
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CardTitle className="text-base md:text-lg">Configuración</CardTitle>
              <Link href="https://youtu.be/hPROgD-9QwA?t=2351" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                <Youtube className="h-5 w-5 text-red-600" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <Link href={`/dashboard/businesses/${businessId}/notifications`}>
              <Button variant="outline" className="w-full justify-start text-sm md:text-base mt-2">
                <Mail className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Configurar Notificaciones</span>
                <span className="sm:hidden">Notificaciones</span>
              </Button>
            </Link>
            <Link href={`/dashboard/businesses/${businessId}/settings/smtp`}>
              <Button variant="outline" className="w-full justify-start text-sm md:text-base mt-2">
                <Settings className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Configuración SMTP</span>
                <span className="sm:hidden">SMTP</span>
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
