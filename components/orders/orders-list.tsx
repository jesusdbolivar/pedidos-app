'use client'

import { useState, useMemo, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import type { Order } from '@/types/database'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { MoreVertical, Eye, Calendar, Clock, DollarSign, Package, ExternalLink, FileText, Truck, MessageCircle, ShoppingCart, RefreshCw } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { OrderDetailsDialog } from './order-details-dialog'
import { ORDER_STATUS_LABELS, ORDER_STATUS_COLORS } from '@/lib/constants'
import { OrderStatus } from '@/types/database'
import { Pagination } from '@/components/ui/pagination'
import { FormattedDate } from '@/components/ui/formatted-date'
import Link from 'next/link'

interface OrdersListProps {
  orders: any[]
  forms: { id: string; name: string }[]
  businessId: string
}

export function OrdersList({ orders, forms, businessId }: OrdersListProps) {
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null)
  const [filterForm, setFilterForm] = useState<string>('all')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [orderList, setOrderList] = useState<any[]>(orders)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const retryTimersRef = useRef<number[]>([])
  const highlightTimersRef = useRef<Record<string, number>>({})
  const [highlightedIds, setHighlightedIds] = useState<string[]>([])

  // Helper to fetch full order with related data
  const fetchFullOrder = async (orderId: string) => {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          form_template:form_templates(id, name, whatsapp_message_template),
          items:order_items(*, product:products(name, image_url))
        `)
        .eq('id', orderId)
        .single()

      if (error) throw error
      return data
    } catch (e) {
      console.error('Error fetching full order:', e)
      return null
    }
  }

  const delay = (ms: number) => new Promise<void>((res) => {
    const id = window.setTimeout(() => res(), ms)
    retryTimersRef.current.push(id)
  })

  const fetchFullOrderWithRetries = async (orderId: string, attempts = 3, initialDelay = 500) => {
    for (let i = 0; i < attempts; i++) {
      const full = await fetchFullOrder(orderId)
      if (full && Array.isArray(full.items) && full.items.length > 0) return full
      if (i < attempts - 1) await delay(initialDelay * Math.pow(1.5, i))
    }
    // final attempt: return whatever we have (might be null)
    return fetchFullOrder(orderId)
  }

  useEffect(() => {
    setOrderList(orders)
  }, [orders])

  // Realtime subscription: new orders (INSERT) and updates (UPDATE) for this business/forms
  useEffect(() => {
    let channel: any | null = null
    let mounted = true

    const setupRealtime = async () => {
      try {
        // Determine if realtime is enabled for the tenant associated with this business
        // First, attempt to resolve the tenant_id for the current businessId
        let enabled: boolean | undefined = undefined
        try {
          const { data: businessRow } = await supabase
            .from('businesses')
            .select('tenant_id')
            .eq('id', businessId)
            .single()

          const tenantId = businessRow?.tenant_id
          if (tenantId) {
            const { data: ff } = await supabase
              .from('feature_flags')
              .select('feature_realtime_enabled')
              .eq('tenant_id', tenantId)
              .single()
            enabled = ff?.feature_realtime_enabled
          }
        } catch (e) {
          console.error('[OrdersList] error reading feature_flags:', e)
        }

        // If tenant-level flag not found, fallback to system default
        if (enabled === undefined) {
          try {
            const { data: ss } = await supabase
              .from('system_settings')
              .select('value')
              .eq('key', 'default_feature_flags')
              .single()
            enabled = ss?.value?.feature_realtime_enabled ?? false
          } catch (e) {
            enabled = false
          }
        }

        

        if (!enabled || !mounted) {
          
          return
        }

        const formIds = (forms || []).map((f) => f.id)

        channel = supabase.channel('public:orders')

        // New orders
        channel.on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'orders' },
          (payload: any) => {
            const newOrder = payload.new
            
            if (!newOrder) return
            // Only add if it belongs to one of the current forms or the business
            if (formIds.includes(newOrder.form_template_id) || newOrder.business_id === businessId) {
              const normalized = {
                ...newOrder,
                items: newOrder.items || [],
                form_template: newOrder.form_template || null,
              }
              // Try to fetch full order (with retries) to include items
              fetchFullOrderWithRetries(normalized.id).then((full) => {
                if (full) {
                    setOrderList((prev) => [full, ...(prev || [])])
                    // highlight new order
                    setHighlightedIds((prev) => (prev.includes(full.id) ? prev : [full.id, ...prev]))
                    const t = window.setTimeout(() => setHighlightedIds((p) => p.filter((x) => x !== full.id)), 4000)
                    highlightTimersRef.current[full.id] = t
                  } else {
                    setOrderList((prev) => [normalized, ...(prev || [])])
                    setHighlightedIds((prev) => (prev.includes(normalized.id) ? prev : [normalized.id, ...prev]))
                    const t = window.setTimeout(() => setHighlightedIds((p) => p.filter((x) => x !== normalized.id)), 4000)
                    highlightTimersRef.current[normalized.id] = t
                  }
              })
            }
          }
        )

        // Updates
        channel.on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'orders' },
          (payload: any) => {
            
            const updated = payload.new
            if (!updated) return
            const normalized = { ...updated, items: updated.items || [] }
            // Fetch full updated order to include relations
            fetchFullOrder(normalized.id).then((full) => {
              const toUse = full || normalized
              setOrderList((prev) => (prev || []).map((o) => (o.id === toUse.id ? toUse : o)))
              // briefly highlight updated order
              if (toUse?.id) {
                setHighlightedIds((prev) => (prev.includes(toUse.id) ? prev : [toUse.id, ...prev]))
                const t = window.setTimeout(() => setHighlightedIds((p) => p.filter((x) => x !== toUse.id)), 3000)
                highlightTimersRef.current[toUse.id] = t
              }
            })
          }
        )

        // Subscribe and handle errors
        channel.subscribe()
        
        channel.on('error', (err: any) => {
          console.error('[OrdersList] Realtime subscribe error:', err)
        })
      } catch (e) {
        console.error('[OrdersList] Error setting up realtime:', e)
      }
    }

    setupRealtime()

    return () => {
      mounted = false
      try {
        if (channel) {
          // @ts-ignore
          channel.unsubscribe()
          supabase.removeChannel(channel)
        }
      } catch {}

      // cleanup highlight timers
      try {
        Object.values(highlightTimersRef.current).forEach((id) => window.clearTimeout(id))
        highlightTimersRef.current = {}
      } catch {}

      // cleanup any pending retry timers
      try {
        retryTimersRef.current.forEach((id) => window.clearTimeout(id))
        retryTimersRef.current = []
      } catch {}
    }
  }, [forms, businessId, supabase])

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('orders')
        .update({ status: newStatus as OrderStatus })
        .eq('id', orderId)
      if (error) throw error

      // Actualizar la lista local para evitar recarga de página
      setOrderList((prev) => prev.map((o) => o.id === orderId ? { ...o, status: newStatus } : o))
      toast.success('Estado actualizado')
    } catch (error) {
      toast.error('Error al actualizar estado')
    }
  }

  const fetchOrders = async () => {
    try {
      setIsRefreshing(true)
      const formIds = (forms || []).map((f) => f.id)
      if (formIds.length === 0) {
        setOrderList([])
        return
      }

      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          form_template:form_templates(id, name, whatsapp_message_template),
          items:order_items(*, product:products(name, image_url))
        `)
        .in('form_template_id', formIds)
        .order('created_at', { ascending: false })

      if (error) throw error
      setOrderList(data || [])
    } catch (e) {
      console.error('Error fetching orders:', e)
      toast.error('Error al obtener pedidos')
    } finally {
      setIsRefreshing(false)
    }
  }

  const filteredOrders = orderList.filter((order) => {
    if (filterForm !== 'all' && order.form_template_id !== filterForm) return false
    if (filterStatus !== 'all' && order.status !== filterStatus) return false
    return true
  })

  // Calcular paginación
  const totalPages = Math.ceil(filteredOrders.length / pageSize)
  const paginatedOrders = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize
    return filteredOrders.slice(startIndex, startIndex + pageSize)
  }, [filteredOrders, currentPage, pageSize])

  // insert separators based on creation date for visual grouping
  const ordersWithSeparators = useMemo(() => {
    const list: Array<{ type: 'separator'; date: string } | { type: 'order'; order: any }> = []
    let lastDate: string | null = null
    paginatedOrders.forEach((order) => {
      const dateStr = format(new Date(order.created_at), "d MMM yyyy", { locale: es })
      if (dateStr !== lastDate) {
        list.push({ type: 'separator', date: dateStr })
        lastDate = dateStr
      }
      list.push({ type: 'order', order })
    })
    return list
  }, [paginatedOrders])

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handlePageSizeChange = (newPageSize: number) => {
    setPageSize(newPageSize)
    setCurrentPage(1)
  }

  return (
    <>
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 mb-4 sm:mb-6">
        <Select value={filterForm} onValueChange={setFilterForm}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Todos los formularios" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los formularios</SelectItem>
            {forms.map((form) => (
              <SelectItem key={form.id} value={form.id}>
                {form.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Todos los estados" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los estados</SelectItem>
            {Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {ordersWithSeparators.filter(i => i.type === 'order').length === 0 ? (
        <div className="text-center py-12">
          <ShoppingCart className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">No hay pedidos registrados</p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between mb-3">
            <div />
            <div>
              <Button onClick={fetchOrders} size="sm" className="mr-2">
                <RefreshCw className="mr-2 h-4 w-4" />
                {isRefreshing ? 'Actualizando...' : 'Actualizar listado'}
              </Button>
            </div>
          </div>
          <div className="space-y-4">
            {ordersWithSeparators.map((item, idx) => {
              if (item.type === 'separator') {
                return (
                  <div key={`sep-${idx}`} className="py-1 px-2 bg-gray-100 text-sm font-semibold text-gray-600 rounded">
                    {item.date}
                  </div>
                )
              }
              const order = item.order
          const totalItems = Array.isArray(order.items)
            ? order.items.reduce((sum: number, item: any) => sum + (Number(item?.quantity) || 0), 0)
            : 0
          const data = order.form_data || {}
          const customerName = data.nombre_completo ||
                              data.nombre ||
                              data.name ||
                              'Cliente'
          
          const deliveryTimeSlot = data.delivery_time_slot || ''
          const status = order.status as OrderStatus
          const requiresDelivery = data.requiere_domicilio || data.contact_requiere_domicilio === 'Si'
          const whatsapp = data.whatsapp || data.contact_whatsapp || data.telefono
          
          // Mensaje de WhatsApp usando template personalizado o el predeterminado
          const messageTemplate = order.form_template?.whatsapp_message_template || 
            'Hola {customer_name}, \n\nTe contactamos sobre tu pedido #{order_number} programado para el {delivery_date}.\n\nPuedes ver el estado de tu pedido aquí: {tracking_link}\n\n¿Tienes alguna pregunta?'
          
          const trackingLink = `${typeof window !== 'undefined' ? window.location.origin : ''}/track/${order.order_number}`
          
          const whatsappMessage = encodeURIComponent(
            messageTemplate
              .replace('{customer_name}', customerName)
              .replace('{order_number}', order.order_number)
              .replace('{delivery_date}', format(new Date(order.delivery_date), "d 'de' MMMM", { locale: es }))
              .replace('{tracking_link}', trackingLink)
          )

          return (
            <Card 
              key={order.id} 
              className={`hover:shadow-lg transition-shadow cursor-pointer hover:bg-gray-50/50 ${highlightedIds.includes(order.id) ? 'order-new' : ''}`}
              onClick={async () => {
                const full = await fetchFullOrder(order.id)
                setSelectedOrder(full || order)
              }}
            >
              <CardContent className="p-3 sm:p-6 relative">
                {/* Menú en esquina superior derecha */}
                <div className="absolute top-2 sm:top-4 right-2 sm:right-4" onClick={(e) => e.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-8 w-8 sm:h-9 sm:w-9 p-0">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={async (e) => { e.stopPropagation(); const full = await fetchFullOrder(order.id); setSelectedOrder(full || order); }}>
                        <Eye className="mr-2 h-4 w-4" />
                        Ver Detalles
                      </DropdownMenuItem>
                      {order.payment_proof_url && (
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); window.open(order.payment_proof_url, '_blank'); }}>
                          <ExternalLink className="mr-2 h-4 w-4" />
                          Ver Comprobante
                        </DropdownMenuItem>
                      )}
                      {order.gdrive_file_url && (
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); window.open(order.gdrive_file_url, '_blank'); }}>
                          <ExternalLink className="mr-2 h-4 w-4" />
                          Ver en Drive
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
                  {/* Información Principal */}
                  <div className="space-y-2 sm:space-y-3 flex-1 min-w-0">
                    {/* Número, Estado y Formulario */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                      <h3 className="text-lg sm:text-xl font-bold truncate">
                        <Link 
                          href={`/track/${order.order_number}`} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          #{order.order_number}
                        </Link>
                      </h3>
                      <div className="flex gap-2 flex-wrap">
                        <Badge className={ORDER_STATUS_COLORS[status] || 'bg-gray-100 text-gray-800'}>
                          {ORDER_STATUS_LABELS[status] || status}
                        </Badge>
                        <Badge variant="outline" className="text-xs sm:text-sm truncate">
                          {order.form_template?.name || 'Sin formulario'}
                        </Badge>
                      </div>
                    </div>

                    {/* Grid de información - responsivo */}
                    <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3 text-xs sm:text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="h-4 w-4 flex-shrink-0" />
                        <FormattedDate date={order.delivery_date} formatStr="d MMM" />
                      </div>
                      {order.delivery_date_type !== 'date' && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Clock className="h-4 w-4 flex-shrink-0" />
                          
                          {(() => {
                            const date = new Date(order.delivery_date)
                            const hours = date.getUTCHours()
                            const minutes = date.getUTCMinutes()
                            const period = hours >= 12 ? 'p. m.' : 'a. m.'
                            const displayHours = hours % 12 || 12
                            return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`
                          })()}
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Package className="h-4 w-4 flex-shrink-0" />
                        <span>{totalItems} prod</span>
                      </div>
                      <div className="flex items-center gap-2 font-bold text-primary">
                        <DollarSign className="h-4 w-4 flex-shrink-0" />
                        <span>${order.total_amount.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                      </div>
                    </div>

                    {/* Cliente, Iconos y Estado */}
                    <div className="pt-1.5 sm:pt-2 border-t flex flex-row flex-wrap gap-2 sm:gap-3 items-center justify-between">
                      {/* Información del Cliente */}
                      <div className="text-xs sm:text-sm min-w-0 flex-1">
                        <p className="font-medium truncate">{customerName}</p>
                        <p className="text-xs text-muted-foreground">
                          Pedido realizado el: <FormattedDate date={order.created_at} formatStr="d MMM, yyyy" />
                        </p>
                      </div>

                      {/* Botones de acción e Select de estado */}
                      <div className="flex flex-row gap-1.5 sm:gap-2 items-center flex-shrink-0">
                        {/* Botones de acción */}
                        <div className="flex gap-1">
                          {requiresDelivery && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 sm:h-9 sm:w-9 text-orange-600 bg-orange-50 hover:bg-orange-100 hover:text-orange-700"
                              title="Requiere domicilio"
                            >
                              <Truck className="h-4 w-4" />
                            </Button>
                          )}

                          {whatsapp && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 sm:h-9 sm:w-9 text-green-600 bg-green-50 hover:bg-green-100 hover:text-green-700"
                              title={`WhatsApp: ${whatsapp}`}
                              onClick={(e) => { e.stopPropagation(); window.open(`https://wa.me/57${whatsapp.replace(/\D/g, '')}?text=${whatsappMessage}`, '_blank'); }}
                            >
                              <MessageCircle className="h-4 w-4" />
                            </Button>
                          )}

                          {(order.payment_proof_url || order.gdrive_file_url) && (
                            <Button
                              variant="ghost" 
                              size="icon"
                              className="h-8 w-8 sm:h-9 sm:w-9 text-blue-600 bg-blue-50 hover:bg-blue-100 hover:text-blue-700"
                              title="Ver comprobante"
                              onClick={(e) => { e.stopPropagation(); window.open(order.payment_proof_url || order.gdrive_file_url, '_blank'); }}
                            >
                              <FileText className="h-4 w-4" />
                            </Button>
                          )}
                        </div>

                        {/* Select de estado */}
                        <div onClick={(e) => e.stopPropagation()}>
                          <Select
                            value={order.status}
                            onValueChange={(value) => handleStatusChange(order.id, value)}
                          >
                            <SelectTrigger className="min-w-[100px] sm:w-[140px] h-8 sm:h-9 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => (
                                <SelectItem key={value} value={value}>
                                  {label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
          </div>

          {orderList.length > pageSize && (
            <div className="mt-6 sm:mt-8 flex justify-center">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                pageSize={pageSize}
                totalItems={orders.length}
                onPageChange={handlePageChange}
                onPageSizeChange={handlePageSizeChange}
              />
            </div>
          )}
        </>
      )}

      <OrderDetailsDialog
        order={selectedOrder}
        open={!!selectedOrder}
        onOpenChange={(open) => !open && setSelectedOrder(null)}
      />
    </>
  )
}
