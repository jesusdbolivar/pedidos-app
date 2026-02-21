import { getUser } from '@/lib/auth-server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { OrdersList } from '@/components/orders/orders-list'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ShoppingCart, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

interface OrdersPageProps {
  params: Promise<{
    businessId: string
  }>
  searchParams: Promise<{
    form?: string
    status?: string
  }>
}

export default async function OrdersPage({ params, searchParams }: OrdersPageProps) {
  const { businessId } = await params
  const { form: formId, status } = await searchParams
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

  // Construir query de pedidos
  // Obtener formularios del negocio para filtros (primero)
  const { data: forms } = await supabase
    .from('form_templates')
    .select('id, name')
    .eq('business_id', businessId)
    .order('name')

  // Construir query de pedidos usando los IDs de los formularios del negocio
  const formIds = (forms || []).map((f: any) => f.id)
  let orders: any[] = []

  if (formIds.length > 0) {
    let query = supabase
      .from('orders')
      .select(`
        *,
        form_template:form_templates!inner(id, name, type, business_id, whatsapp_message_template),
        items:order_items(
          *,
          product:products(name, image_url)
        )
      `)
      .in('form_template_id', formIds)
      .order('created_at', { ascending: false })

    if (formId) {
      query = query.eq('form_template_id', formId)
    }

    if (status) {
      query = query.eq('status', status)
    }

    const { data } = await query
    orders = data || []
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild className="text-xs sm:text-sm">
          <Link href={`/dashboard/businesses/${businessId}`}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            <span className="hidden sm:inline">Volver</span>
          </Link>
        </Button>
      </div>

      <div className="px-0 sm:px-0">
        <h1 className="text-2xl sm:text-3xl font-bold break-words">{business.name} - Pedidos</h1>
        <p className="text-sm sm:text-base text-muted-foreground mt-1">
          Gestiona y da seguimiento a los pedidos
        </p>
      </div>

      {orders && orders.length > 0 ? (
        <OrdersList
          orders={orders}
          forms={forms || []}
          businessId={businessId}
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
              <ShoppingCart className="h-5 w-5" />
              No hay pedidos aún
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              Los pedidos aparecerán aquí cuando tus clientes completen un formulario
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-xs sm:text-sm text-muted-foreground mb-4">
              Comparte el link de tu formulario para empezar a recibir pedidos.
            </p>
            <Button asChild className="text-xs sm:text-sm">
              <Link href={`/dashboard/businesses/${businessId}/forms`}>
                Ver Formularios
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
