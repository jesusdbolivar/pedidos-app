import { getUser } from '@/lib/auth-server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { OrdersList } from '@/components/orders/orders-list'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ShoppingCart, ArrowLeft, Youtube } from 'lucide-react'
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

  // Obtener formularios del negocio para filtros
  const { data: forms } = await supabase
    .from('form_templates')
    .select('id, name')
    .eq('business_id', businessId)
    .order('name')

  // note: orders will be fetched client-side by OrdersList as pages are requested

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
        <div className="flex items-center gap-2">
          <h1 className="text-2xl sm:text-3xl font-bold break-words">{business.name} - Pedidos</h1>
          <Link href="https://youtu.be/S7xLzbA2hmo?t=1503" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
            <Youtube className="h-5 w-5 text-red-600" />
          </Link>
        </div>
        <p className="text-sm sm:text-base text-muted-foreground mt-1">
          Gestiona y da seguimiento a los pedidos
        </p>
      </div>

      {forms && forms.length > 0 ? (
        <OrdersList
          forms={forms || []}
          businessId={businessId}
          initialForm={formId ?? undefined}
          initialStatus={status ?? undefined}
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
