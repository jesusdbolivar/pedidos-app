'use client'

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Calendar, Clock, DollarSign, ExternalLink, User } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { FormattedDate } from '@/components/ui/formatted-date'
import { ORDER_STATUS_LABELS } from '@/lib/constants'
import { OrderStatus } from '@/types/database'

interface OrderDetailsDialogProps {
  order: any | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function OrderDetailsDialog({ order, open, onOpenChange }: OrderDetailsDialogProps) {
  if (!order) return null

  const data = order.form_data || {}
  const customerName = data.nombre_completo ||
                      data.nombre ||
                      data.name ||
                      'Cliente'
  const deliveryTimeSlot = data.delivery_time_slot || ''
  const status = order.status as OrderStatus

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle>Pedido #{order.order_number}</DialogTitle>
            <Badge>{ORDER_STATUS_LABELS[status]}</Badge>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Información del Pedido
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Fecha de creación:</span>
                <span className="font-medium">
                  <FormattedDate date={order.created_at} formatStr="d 'de' MMMM, yyyy HH:mm" />
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Fecha de entrega:</span>
                <span className="font-medium">
                  <FormattedDate date={order.delivery_date} formatStr="d 'de' MMMM, yyyy" />
                  {order.delivery_date_type !== 'date' && (
                    <span className="ml-2">
                      a las {format(new Date(order.delivery_date), 'h:mm a', { locale: es })}
                    </span>
                  )}
                </span>
              </div>
              {order.delivery_date_type !== 'date' && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Horario de entrega:</span>
                  <span className="font-medium">
                    {format(new Date(order.delivery_date), 'h:mm a', { locale: es })}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Formulario:</span>
                <span className="font-medium">{order.form_template.name}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <User className="h-5 w-5" />
                Datos del Cliente
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {Object.entries(data).map(([key, value]) => {
                if (key === 'delivery_time_slot') return null // Skip internal field
                
                // Handle object values specially
                let displayValue: React.ReactNode = String(value ?? '')
                if (typeof value === 'object' && value !== null) {
                  if (key === 'costs' && 'subtotal' in value) {
                    const costs = value as { subtotal?: number; delivery_cost?: number; total?: number }
                    displayValue = `Subtotal: $${(costs.subtotal || 0).toLocaleString('es-CO')}, Domicilio: $${(costs.delivery_cost || 0).toLocaleString('es-CO')}, Total: $${(costs.total || 0).toLocaleString('es-CO')}`
                  } else if (key === 'contact' && 'nombre' in value) {
                    const contact = value as { nombre?: string; whatsapp?: string; direccion?: string }
                    displayValue = `${contact.nombre || ''} - ${contact.whatsapp || ''} - ${contact.direccion || ''}`
                  } else {
                    displayValue = JSON.stringify(value)
                  }
                } else {
                  displayValue = String(value)
                }
                
                return (
                  <div key={key} className="flex justify-between">
                    <span className="text-muted-foreground capitalize">
                      {key.replace(/_/g, ' ')}:
                    </span>
                    {key === 'observaciones' && typeof value === 'string' && value.length > 50 ? (
                      <div className="text-right max-w-xs">
                        <textarea
                          readOnly
                          value={value}
                          className="w-full text-sm bg-transparent border-none resize-none font-bold text-right"
                          rows={Math.min(Math.ceil(value.length / 40), 5)} // Dynamic rows based on content length
                        />
                      </div>
                    ) : (
                      <span className="font-bold text-right">{displayValue}</span>
                    )}
                  </div>
                )
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Productos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {order.items.map((item: any) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between border-b pb-3 last:border-0"
                  >
                    <div className="flex items-center gap-3">
                      {item.product.image_url && (
                        <img
                          src={item.product.image_url}
                          alt={item.product.name}
                          className="w-12 h-12 object-cover rounded"
                        />
                      )}
                      <div>
                        <p className="font-medium">{item.product.name}</p>
                        <p className="text-sm text-muted-foreground">
                          ${item.unit_price} x {item.quantity}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold">${item.subtotal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="mt-4 pt-4 border-t">
                <div className="flex justify-between items-center text-xl font-bold">
                  <span>Total:</span>
                  <span className="text-primary">${order.total_amount.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {(order.payment_proof_url || order.gdrive_file_url) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Comprobante de Pago</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {order.payment_proof_url && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => window.open(order.payment_proof_url, '_blank')}
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Ver en Supabase Storage
                  </Button>
                )}
                {order.gdrive_file_url && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => window.open(order.gdrive_file_url, '_blank')}
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Ver en Google Drive
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
