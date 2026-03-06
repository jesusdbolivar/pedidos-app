'use client'

import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Mail, Phone, MapPin, Calendar, ShoppingCart, ExternalLink } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { FormattedDate } from '@/components/ui/formatted-date'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

interface Customer {
  email: string
  name: string
  phone: string | null
  address: string | null
  firstOrder: string
  lastOrder: string
  totalOrders: number
  data: Record<string, any>
}

interface CustomerDetailsDialogProps {
  customer: Customer | null
  open: boolean
  onOpenChange: (open: boolean) => void
  businessId: string
}

export function CustomerDetailsDialog({
  customer,
  open,
  onOpenChange,
  businessId,
}: CustomerDetailsDialogProps) {
  const [orders, setOrders] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const supabase = createClient()

  useEffect(() => {
    if (customer && open) {
      loadOrders()
    }
  }, [customer, open])

  const loadOrders = async () => {
    if (!customer) return

    setIsLoading(true)
    try {
      // Obtener formularios del negocio para filtrar pedidos
      const { data: forms } = await supabase
        .from('form_templates')
        .select('id')
        .eq('business_id', businessId)

      const formIds = forms?.map((f: any) => f.id) || []
      if (formIds.length === 0) {
        setOrders([])
        return
      }

      const { data } = await supabase
        .from('orders')
        .select(`
          *,
          form_template:form_templates(name),
          items:order_items(
            *,
            product:products(name)
          )
        `)
        .in('form_template_id', formIds)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })

      // Filtrar por teléfono del cliente en form_data (prioridad), fallback a email
      const customerOrders = (data || []).filter((order: any) => {
        const fd = order.form_data
        const orderPhone = fd?.contact_whatsapp || fd?.phone || fd?.telefono || ''
        const orderEmail = fd?.contact_email || fd?.email || fd?.correo || ''
        if (customer.phone && orderPhone) {
          return orderPhone === customer.phone
        }
        if (customer.email && orderEmail) {
          return orderEmail.toLowerCase() === customer.email.toLowerCase()
        }
        return false
      })

      setOrders(customerOrders)
    } catch (error) {
      console.error('Error cargando pedidos:', error)
    } finally {
      setIsLoading(false)
    }
  }

  if (!customer) return null

  const totalSpent = orders.reduce((sum, order) => sum + order.total_amount, 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{customer.name}</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Información de Contacto</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Mail className="h-4 w-4" />
                  <span>{customer.email}</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.location.href = `mailto:${customer.email}`}
                >
                  Enviar Email
                </Button>
              </div>
              {customer.phone && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="h-4 w-4" />
                    <span>{customer.phone}</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.location.href = `tel:${customer.phone}`}
                  >
                    Llamar
                  </Button>
                </div>
              )}
              {customer.address && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="h-4 w-4" />
                  <span>{customer.address}</span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Estadísticas</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-4">
              <div className="text-center">
                <p className="text-3xl font-bold text-primary">{customer.totalOrders}</p>
                <p className="text-sm text-muted-foreground">Pedidos</p>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-primary">${totalSpent.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</div>
                <p className="text-sm text-muted-foreground">Total Gastado</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold text-primary">
                  ${customer.totalOrders > 0 ? (totalSpent / customer.totalOrders).toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : '0'}
                </p>
                <p className="text-sm text-muted-foreground">Ticket Promedio</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Historial de Pedidos</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <p className="text-center text-muted-foreground py-4">Cargando...</p>
              ) : orders.length > 0 ? (
                <div className="space-y-3">
                  {orders.map((order) => (
                    <div
                      key={order.id}
                      className="flex items-center justify-between border-b pb-3 last:border-0"
                    >
                      <div>
                        <p className="font-medium">#{order.order_number}</p>
                        <p className="text-sm text-muted-foreground">
                          <FormattedDate date={order.created_at} formatStr="d 'de' MMMM, yyyy" />
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {order.items.length} productos
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-primary">${order.total_amount.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
                        <Button
                          variant="ghost"
                          size="sm"
                          asChild
                        >
                          <Link href={`/track/${order.order_number}`} target="_blank">
                            Ver
                          </Link>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-4">
                  No hay pedidos registrados
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Datos Adicionales</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {Object.entries(customer.data)
                .filter(([key]) => !['nombre', 'name', 'nombre_completo', 'email', 'correo', 'telefono', 'phone', 'direccion', 'address'].includes(key))
                .map(([key, value]) => (
                  <div key={key} className="flex justify-between">
                    <span className="text-muted-foreground capitalize">
                      {key.replace(/_/g, ' ')}:
                    </span>
                    <span className="font-medium text-right">{String(value)}</span>
                  </div>
                ))}
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  )
}
