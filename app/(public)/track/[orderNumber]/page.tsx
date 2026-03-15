import { createClient } from '@/lib/supabase/server'
import Image from 'next/image'
import { getCurrentUser } from '@/lib/auth-server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { OrderStatusTimeline } from '@/components/orders/order-status-timeline'
import { Package, Calendar, MapPin, Phone, Mail, FileText, Building2, PlusCircle, CreditCard } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import OrderStatusAdmin from '@/components/orders/order-status-admin'
import { resolveProductImageUrl } from '@/lib/storage-utils'

// ── Helper functions for snapshot fallback ──
interface OrderItemWithSnapshot {
  product_id: string | null
  quantity: number
  unit_price: number
  subtotal: number
  snapshot_product_name: string | null
  snapshot_product_price: number | null
  product: {
    name: string
    image_urls: string[] | null
  } | null
}

function getItemDisplayName(item: OrderItemWithSnapshot): string {
  return item.product?.name ?? item.snapshot_product_name ?? '[Producto eliminado]'
}

function getItemDisplayImage(item: OrderItemWithSnapshot): string | null {
  return item.product?.image_urls?.[0] ?? null
}

function isProductDeleted(item: OrderItemWithSnapshot): boolean {
  return item.product_id === null || item.product === null
}

interface PageProps {
  params: Promise<{ orderNumber: string }>
}

export default async function TrackOrderDetailsPage({ params }: PageProps) {
  const { orderNumber } = await params
  const supabase = await createClient()

  const { data: order, error } = await supabase
    .from('orders')
    .select(`
      *,
      form_template:form_templates(
        name,
        business:businesses(
          id,
          name,
          contact_email,
          contact_phone,
          tenant_id
        )
      ),
      items:order_items(
        *,
        snapshot_product_name,
        snapshot_product_price,
        product:products(
          name,
          image_urls
        )
      )
    `)
    .eq('order_number', orderNumber)
    .single()

  if (error || !order) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center">
            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
              <Package className="w-8 h-8 text-red-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Pedido no encontrado
            </h2>
            <p className="text-gray-600 mb-4">
              No pudimos encontrar un pedido con el número <strong>{orderNumber}</strong>
            </p>
            <Link
              href="/track"
              className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2"
            >
              Volver a buscar
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  const formData = order.form_data as any
  const customerData = formData?.customer_data || {}
  const contactData = formData?.contact || {}
  const business = order.form_template?.business
  const deliveryDate = new Date(order.delivery_date)

  const resolvedAddress =
    customerData?.contact_direccion ||
    customerData?.direccion ||
    contactData?.direccion ||
    formData?.contact_direccion ||
    formData?.direccion ||
    ''

  const resolvedName =
    customerData?.nombre ||
    customerData?.name ||
    contactData?.nombre ||
    formData?.nombre ||
    formData?.nombre_completo ||
    ''

  const resolvedWhatsapp =
    customerData?.whatsapp ||
    customerData?.phone ||
    contactData?.whatsapp ||
    formData?.whatsapp ||
    formData?.contact_whatsapp ||
    ''

  const resolvedEmail =
    customerData?.contact_email ||
    formData?.email ||
    formData?.contact_email ||
    ''

  const resolvedPaymentMethod =
    customerData?.forma_de_pago ||
    customerData?.payment_method ||
    formData?.forma_de_pago ||
    formData?.payment_method ||
    formData?.contact_forma_de_pago ||
    ''

  const resolvedNotes =
    customerData?.observaciones ||
    formData?.observaciones ||
    ''

  // Check ownership: only the tenant who owns the business can manage status
  const { tenant } = await getCurrentUser()
  const isOwner = Boolean(tenant && business && tenant.id === business.tenant_id)

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-blue-600 to-purple-600 mb-4">
            <Package className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Pedido #{order.order_number}
          </h1>
          {business && (
            <div className="flex items-center justify-center gap-2 text-gray-600">
              <Building2 className="w-4 h-4" />
              <span className="font-medium">{business.name}</span>
              {order.form_template?.name && (
                <>
                  <span>•</span>
                  <span>{order.form_template.name}</span>
                </>
              )}
            </div>
          )}

          <div className="mt-4 flex justify-center">
            <Link href="/track">
              <Button variant="outline" className="text-sm">
                Buscar otro pedido
              </Button>
            </Link>
          </div>
        </div>

        {isOwner && (
            <div>
              <OrderStatusAdmin orderId={order.id} currentStatus={order.status} businessId={business?.id} />
            </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Estado del Pedido</CardTitle>
          </CardHeader>
          <CardContent>
            <OrderStatusTimeline currentStatus={order.status} orderId={order.id} />
          </CardContent>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="w-5 h-5" />
                Productos
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {order.items?.map((item: any) => {
                  const displayName = getItemDisplayName(item)
                  const displayImage = getItemDisplayImage(item)
                  const isDeleted = isProductDeleted(item)
                  
                  return (
                    <div key={item.id} className="flex items-center gap-4 pb-4 border-b last:border-0">
                      {displayImage ? (
                        <Image
                          src={resolveProductImageUrl(displayImage)}
                          alt={displayName}
                          width={64}
                          height={64}
                          className="object-cover rounded-lg"
                        />
                      ) : (
                        <div className="w-16 h-16 bg-muted rounded-lg flex items-center justify-center">
                          <span className="text-muted-foreground text-xs">—</span>
                        </div>
                      )}
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">
                          {displayName}
                          {isDeleted && (
                            <span className="ml-2 text-xs text-muted-foreground">
                              (eliminado)
                            </span>
                          )}
                        </p>
                        <p className="text-sm text-gray-500">
                          Cantidad: {item.quantity} × ${item.unit_price.toLocaleString('es-CO')}
                        </p>
                      </div>
                      <p className="font-semibold text-gray-900">
                        ${item.subtotal.toLocaleString('es-CO')}
                      </p>
                    </div>
                  )
                })}
                
                {/* Subtotales y costos */}
                <div className="space-y-2 pt-4 border-t">
                  {formData?.costs?.subtotal && (
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-600">Subtotal:</span>
                      <span className="font-medium text-gray-900">
                        ${formData.costs.subtotal.toLocaleString('es-CO')}
                      </span>
                    </div>
                  )}
                  
                  {formData?.costs?.delivery_cost && formData.costs.delivery_cost > 0 && (
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-600">Domicilio:</span>
                      <span className="font-medium text-gray-900">
                        ${formData.costs.delivery_cost.toLocaleString('es-CO')}
                      </span>
                    </div>
                  )}
                </div>
                
                <div className="flex justify-between items-center pt-4 border-t-2 border-blue-600">
                  <span className="text-lg font-bold text-gray-900">Total:</span>
                  <span className="text-2xl font-bold text-blue-600">
                    ${order.total_amount.toLocaleString('es-CO')}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                Información de Entrega
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-sm text-gray-500 uppercase tracking-wide mb-1">
                  Fecha y Hora
                </p>
                <p className="font-medium text-gray-900">
                  {format(deliveryDate, "EEEE, d 'de' MMMM 'de' yyyy", { locale: es })}
                </p>
                {order.delivery_date_type !== 'date' && (
                  <p className="text-sm text-gray-600">
                    {format(deliveryDate, 'h:mm a', { locale: es })}
                  </p>
                )}
              </div>
              {resolvedAddress && (
                <div>
                  <p className="text-sm text-gray-500 uppercase tracking-wide mb-1 flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    Dirección
                  </p>
                  <p className="font-medium text-gray-900">
                    {resolvedAddress}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Información del Cliente
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {resolvedName && (
                <div>
                  <p className="text-sm text-gray-500 uppercase tracking-wide mb-1">
                    Nombre
                  </p>
                  <p className="font-medium text-gray-900">
                    {resolvedName}
                  </p>
                </div>
              )}
              {resolvedWhatsapp && (
                <div>
                  <p className="text-sm text-gray-500 uppercase tracking-wide mb-1 flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    WhatsApp
                  </p>
                  <p className="font-medium text-gray-900">
                    {resolvedWhatsapp}
                  </p>
                </div>
              )}
              {resolvedEmail && (
                <div>
                  <p className="text-sm text-gray-500 uppercase tracking-wide mb-1 flex items-center gap-1">
                    <Mail className="w-3 h-3" />
                    Email
                  </p>
                  <p className="font-medium text-gray-900">
                    {resolvedEmail}
                  </p>
                </div>
              )}
              {resolvedPaymentMethod && (
                <div>
                  <p className="text-sm text-gray-500 uppercase tracking-wide mb-1 flex items-center gap-1">
                    <CreditCard className="w-3 h-3" />
                    Forma de pago
                  </p>
                  <p className="font-medium text-gray-900">
                    {resolvedPaymentMethod}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {resolvedNotes && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Observaciones
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded max-h-48 overflow-auto">
                <p className="text-yellow-800 whitespace-pre-line break-words">
                  {resolvedNotes}
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {business && (business.contact_email || business.contact_phone) && (
          <Card className="bg-blue-50 border-blue-200">
            <CardContent className="pt-6">
              <p className="text-sm text-gray-700 mb-3">
                <strong>¿Tienes preguntas sobre tu pedido?</strong> Contáctanos:
              </p>
              <div className="flex flex-wrap gap-4 text-sm">
                {business.contact_email && (
                  <a
                    href={`mailto:${business.contact_email}`}
                    className="flex items-center gap-2 text-blue-700 hover:text-blue-900"
                  >
                    <Mail className="w-4 h-4" />
                    {business.contact_email}
                  </a>
                )}
                {business.contact_phone && (
                  <a
                    href={`tel:${business.contact_phone}`}
                    className="flex items-center gap-2 text-blue-700 hover:text-blue-900"
                  >
                    <Phone className="w-4 h-4" />
                    {business.contact_phone}
                  </a>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        <div className="mt-6">
          <Card>
            <CardContent className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="text-left">
                <h3 className="text-lg font-semibold">¿Eres un negocio o emprendedor?</h3>
                <p className="text-sm text-muted-foreground">Crea tu propio formulario de pedidos gratis y recibe pedidos directamente.</p>
              </div>
              <div className="w-full md:w-auto">
                <Link href="/register">
                  <Button className="w-full md:w-auto" variant="default">
                    <PlusCircle className="mr-2 h-4 w-4" /> Crear mi formulario gratis
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
