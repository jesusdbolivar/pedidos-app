'use client'

// PASO 6 — Búsqueda en módulo de órdenes
// Depende de: types/database.ts
// Es importado por: app/(dashboard)/dashboard/businesses/[businessId]/orders/page.tsx

import { useState, useMemo, useEffect, useRef, useCallback } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import { MoreVertical, Eye, Calendar, Clock, DollarSign, Package, ExternalLink, FileText, MessageCircle, ShoppingCart, RefreshCw, Banknote, SmartphoneNfc, Motorbike } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { toBogotaDate } from '@/lib/fecha'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { OrderDetailsDialog } from './order-details-dialog'
import { ORDER_STATUS_LABELS, ORDER_STATUS_COLORS } from '@/lib/constants'
import { OrderStatus } from '@/types/database'
import { Pagination } from '@/components/ui/pagination'
import { FormattedDate } from '@/components/ui/formatted-date'
import Link from 'next/link'
import { QuickOrderDialog } from './quick-order-dialog'

interface OrdersListProps {
  forms: { id: string; name: string }[]
  businessId: string
  initialForm?: string
  initialStatus?: string
}

const ACTOR_TYPE_BADGES: Record<string, { label: string; className: string }> = {
  employee: { label: 'Empleado', className: 'bg-sky-100 text-sky-800' },
  owner: { label: 'Owner', className: 'bg-amber-100 text-amber-800' },
  super_admin: { label: 'Super Admin', className: 'bg-fuchsia-100 text-fuchsia-800' },
}

export function OrdersList({ forms, businessId, initialForm, initialStatus }: OrdersListProps) {
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null)
  const [filterForm, setFilterForm] = useState<string>(initialForm || 'all')
  const [filterStatus, setFilterStatus] = useState<string>(initialStatus || 'all')
  const [searchTerm, setSearchTerm] = useState('')
  const filterFormRef = useRef(filterForm)
  const filterStatusRef = useRef(filterStatus)
  const searchTermRef = useRef(searchTerm)

  useEffect(() => { filterFormRef.current = filterForm }, [filterForm])
  useEffect(() => { filterStatusRef.current = filterStatus }, [filterStatus])
  useEffect(() => { searchTermRef.current = searchTerm }, [searchTerm])
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const currentPageRef = useRef(currentPage)
  const pageSizeRef = useRef(pageSize)

  useEffect(() => { currentPageRef.current = currentPage }, [currentPage])
  useEffect(() => { pageSizeRef.current = pageSize }, [pageSize])
  const [orderPage, setOrderPage] = useState<any[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [quickOrderOpen, setQuickOrderOpen] = useState(false)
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
          form_template:form_templates(id, name, type, business_id, delivery_price, whatsapp_message_template),
          items:order_items(
            *,
            snapshot_product_name,
            snapshot_product_price,
            variant_name_snapshot,
            product:products(name, image_urls, price_normal, price_wholesale),
            variant:product_variants(name)
          )
        `)
        .eq('id', orderId)
        .single()

      if (error) throw error
      return data
    } catch (_e) {
      console.error('Error fetching full order:', _e)
      return null
    }
  }

  const fetchOrders = useCallback(async (page = currentPage, size = pageSize) => {
    try {
      setIsRefreshing(true)
      const formIds = (forms || []).map((f) => f.id)
      if (formIds.length === 0) {
        setOrderPage([])
        setTotalCount(0)
        return
      }

      let query = supabase
        .from('orders')
        .select(`
          *,
          form_template:form_templates(id, name, type, business_id, delivery_price, whatsapp_message_template),
          items:order_items(
            *,
            snapshot_product_name,
            snapshot_product_price,
            variant_name_snapshot,
            product:products(name, image_urls, price_normal, price_wholesale),
            variant:product_variants(name)
          )
        `, { count: 'exact' })
        .in('form_template_id', formIds)
        .order('created_at', { ascending: false })
        .range((page - 1) * size, page * size - 1)

      const appliedForm = filterFormRef.current
      const appliedStatus = filterStatusRef.current
      const appliedSearch = searchTermRef.current.trim()
      if (appliedForm !== 'all') {
        query = query.eq('form_template_id', appliedForm)
      }
      if (appliedStatus !== 'all') {
        query = query.eq('status', appliedStatus)
      }
      if (appliedSearch) {
        const safeSearch = appliedSearch.replace(/,/g, ' ').replace(/%/g, '').replace(/\*/g, '').trim()
        const phoneDigits = safeSearch.replace(/\D/g, '')
        const orFilters = [
          `order_number.ilike.%${safeSearch}%`,
          `form_data->>nombre_completo.ilike.%${safeSearch}%`,
          `form_data->>nombre.ilike.%${safeSearch}%`,
          `form_data->>name.ilike.%${safeSearch}%`,
          `form_data->>whatsapp.ilike.%${safeSearch}%`,
          `form_data->>contact_whatsapp.ilike.%${safeSearch}%`,
          `form_data->>telefono.ilike.%${safeSearch}%`,
          `form_data->customer_data->>contact_whatsapp.ilike.%${safeSearch}%`,
          `form_data->customer_data->>telefono.ilike.%${safeSearch}%`,
        ]

        if (phoneDigits) {
          orFilters.push(
            `form_data->>whatsapp.ilike.%${phoneDigits}%`,
            `form_data->>contact_whatsapp.ilike.%${phoneDigits}%`,
            `form_data->>telefono.ilike.%${phoneDigits}%`,
            `form_data->customer_data->>contact_whatsapp.ilike.%${phoneDigits}%`,
            `form_data->customer_data->>telefono.ilike.%${phoneDigits}%`
          )
        }

        query = query.or(orFilters.join(','))
      }

      const { data, error, count } = await query
      if (error) throw error
      setOrderPage(data || [])
      setTotalCount(count || 0)
    } catch (_e) {
      console.error('Error fetching orders:', _e)
      toast.error('Error al obtener pedidos')
    } finally {
      setIsRefreshing(false)
    }
  }, [forms, supabase, currentPage, pageSize])

  // initial load triggered by page/effects below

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
        } catch (_e) {
          console.error('[OrdersList] error reading feature_flags:', _e)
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
          } catch (_e) {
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
            if (formIds.includes(newOrder.form_template_id) || newOrder.business_id === businessId) {
              const id = newOrder.id
              // highlight regardless (may or may not be on current page)
              setHighlightedIds((prev) => (prev.includes(id) ? prev : [id, ...prev]))
              const t = window.setTimeout(() => setHighlightedIds((p) => p.filter((x) => x !== id)), 4000)
              highlightTimersRef.current[id] = t
              // refresh current visible page using refs to ensure latest values
              fetchOrders(currentPageRef.current, pageSizeRef.current)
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
            const id = updated.id
            setHighlightedIds((prev) => (prev.includes(id) ? prev : [id, ...prev]))
            const t = window.setTimeout(() => setHighlightedIds((p) => p.filter((x) => x !== id)), 3000)
            highlightTimersRef.current[id] = t
            fetchOrders(currentPageRef.current, pageSizeRef.current)
          }
        )

        // Subscribe and handle errors
        channel.subscribe()
        
        channel.on('error', (err: any) => {
          console.error('[OrdersList] Realtime subscribe error:', err)
        })
      } catch (_e) {
        console.error('[OrdersList] Error setting up realtime:', _e)
      }
    }

    setupRealtime()

    return () => {
      mounted = false
      try {
        if (channel) {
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
  }, [forms, businessId, supabase, fetchOrders])

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (process.env.NODE_ENV !== 'production') {
        headers['x-debug'] = '1'
      }

      let res = await fetch('/api/orders/update-status', {
        method: 'POST',
        headers,
        body: JSON.stringify({ orderId, status: newStatus, forceNegative: false }),
      })

      let body = await res.json()

      if (res.status === 409 && body?.error === 'INSUFFICIENT_STOCK') {
        const preview = Array.isArray(body?.shortages)
          ? body.shortages.slice(0, 3).map((s: any) => `${s.itemName} (${s.required}${s.unit} vs ${s.available}${s.unit})`).join(', ')
          : 'Insumos insuficientes'
        const proceed = confirm(`Hay faltantes: ${preview}. ¿Deseas proceder quedando en negativo?`)
        if (!proceed) return

        res = await fetch('/api/orders/update-status', {
          method: 'POST',
          headers,
          body: JSON.stringify({ orderId, status: newStatus, forceNegative: true }),
        })
        body = await res.json()
      }

      if (!res.ok) {
        throw new Error(body?.error || 'Error al actualizar estado')
      }

      // update current page if necessary
      setOrderPage((prev) => prev.map((o) => o.id === orderId ? { ...o, status: newStatus } : o))
      toast.success('Estado actualizado')
    } catch (_error) {
      toast.error('Error al actualizar estado')
    }
  }

  // total pages computed from count returned by server
  const totalPages = Math.ceil(totalCount / pageSize)

  // we already fetch current page, so just use orderPage
  const paginatedOrders = orderPage

  // insert separators based on creation date for visual grouping
  const ordersWithSeparators = useMemo(() => {
    const list: Array<{ type: 'separator'; date: string } | { type: 'order'; order: any }> = []
    let lastDate: string | null = null
    paginatedOrders.forEach((order) => {
      const dateStr = format(toBogotaDate(order.created_at), "d MMM yyyy", { locale: es })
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

  // refetch when filters or page size change
  useEffect(() => {
    setCurrentPage(1)
    fetchOrders(1, pageSize)
  }, [filterForm, filterStatus, searchTerm, pageSize, fetchOrders])

  // refetch when page changes
  useEffect(() => {
    fetchOrders(currentPage, pageSize)
  }, [currentPage, fetchOrders, pageSize])

  return (
    <>
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 mb-4 sm:mb-6">
        <Input
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Buscar por # orden, nombre o celular"
          className="w-full sm:w-[320px]"
        />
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
            <div className="flex items-center gap-2">
              <Button onClick={() => setQuickOrderOpen(true)} size="sm" variant="outline">
                Nueva orden rápida
              </Button>
              <Button onClick={() => fetchOrders()} size="sm" className="mr-2">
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
          const paymentMethodRaw = (data.forma_de_pago || data.payment_method || data.paymentMethod || '')
          const paymentMethod = typeof paymentMethodRaw === 'string' ? paymentMethodRaw : String(paymentMethodRaw || '')
          const pmLower = paymentMethod.toLowerCase()
          const paymentBadgeClass = pmLower === 'transferencia'
            ? 'bg-blue-50 text-blue-800'
            : pmLower === 'efectivo'
              ? 'bg-emerald-50 text-emerald-800'
              : 'bg-gray-100 text-gray-800'
          const customerName = data.nombre_completo ||
                              data.nombre ||
                              data.name ||
                              'Cliente'
          
          const status = order.status as OrderStatus
          const requiresDelivery = data.requiere_domicilio || data.contact_requiere_domicilio === 'Si'
          const whatsapp = data.whatsapp || data.contact_whatsapp || data.telefono
          
          // Helper to get address/neighborhood similar to dialog
          const cData = data.customer_data || {}
          const customerAddress = cData.contact_direccion || cData.direccion || data.direccion || ''
          const customerNeighborhood = cData.neighborhood || cData.barrio || data.neighborhood || ''
          const customerNotes = cData.observaciones || data.observaciones || ''
          const deliveryMode = cData.fulfillment_type || data.fulfillment_type || ''
          const deliveryDateRaw = typeof order.delivery_date === 'string' ? order.delivery_date : ''
          const deliveryDateForDisplay =
            order.delivery_date_type === 'date' && deliveryDateRaw
              ? deliveryDateRaw.slice(0, 10)
              : order.delivery_date
          const deliveryTimeForDisplay =
            order.delivery_date_type !== 'date' && deliveryDateRaw.includes('T')
              ? deliveryDateRaw.slice(11, 16)
              : null

          // Mensaje de WhatsApp usando template personalizado o el predeterminado
          const messageTemplate = order.form_template?.whatsapp_message_template || 
            'Hola {customer_name}, \n\nTe contactamos sobre tu pedido #{order_number} programado para el {delivery_date}.\n\nPuedes ver el estado de tu pedido aquí: {tracking_link}\n\n¿Tienes alguna pregunta?'
          
          const trackingLink = `${typeof window !== 'undefined' ? window.location.origin : ''}/track/${order.order_number}`
          
          const whatsappMessage = encodeURIComponent(
            messageTemplate
              .replace('{customer_name}', customerName)
              .replace('{order_number}', order.order_number)
              .replace('{delivery_date}', format(toBogotaDate(order.delivery_date), "d 'de' MMMM", { locale: es }))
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
                        {paymentMethod && (
                          <Badge className={`${paymentBadgeClass} text-xs sm:text-sm`}>{paymentMethod}</Badge>
                        )}
                        {deliveryMode && (
                          <Badge variant="secondary" className="text-xs sm:text-sm capitalize">
                            {deliveryMode === 'delivery' ? 'Domicilio' : 
                             deliveryMode === 'pickup' ? 'Recogida' : 
                             deliveryMode === 'takeaway' ? 'Para llevar' :
                             deliveryMode === 'dine_in' ? 'Mesa' : deliveryMode}
                          </Badge>
                        )}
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
                        <FormattedDate date={deliveryDateForDisplay} formatStr="d MMM" />
                      </div>
                      {order.delivery_date_type !== 'date' && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Clock className="h-4 w-4 flex-shrink-0" />
                          <span>{deliveryTimeForDisplay || '--:--'}</span>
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
                        <p className="font-semibold truncate text-sm sm:text-base">
                          {customerName}
                          <span className="text-muted-foreground font-normal ml-2 text-xs">
                           (<FormattedDate date={order.created_at} formatStr="d MMM, yyyy" />)
                          </span>
                        </p>
                        {data?.audit?.actor_label ? (
                          <div className="mt-1 flex items-center gap-2 flex-wrap">
                            <p className="text-xs text-muted-foreground">
                              Creada por: <span className="font-medium">{String(data.audit.actor_label)}</span>
                            </p>
                            {(() => {
                              const actorType = String(data?.audit?.actor_type || '')
                              const actorMeta = ACTOR_TYPE_BADGES[actorType]
                              if (!actorMeta) return null
                              return (
                                <Badge className={`text-[10px] ${actorMeta.className}`}>
                                  {actorMeta.label}
                                </Badge>
                              )
                            })()}
                          </div>
                        ) : null}
                        <div className="text-xs text-muted-foreground space-y-0.5 mt-1">
                          {customerAddress && (
                            <div className="flex items-center gap-1">
                                <Motorbike className="h-3 w-3 inline" /> 
                                <span className="font-medium">{customerAddress}</span> 
                                {customerNeighborhood && <span className="opacity-75">- {customerNeighborhood}</span>}
                            </div>
                          )}
                          {customerNotes && (
                            <div className="mt-1 p-1 bg-yellow-50 text-yellow-800 rounded border border-yellow-100 italic">
                              &ldquo;{customerNotes}&rdquo;
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Botones de acción e Select de estado */}
                      <div className="flex flex-row gap-1.5 sm:gap-2 items-center flex-shrink-0 self-start sm:self-center mt-2 sm:mt-0">
                        {/* Botones de acción */}
                        <div className="flex gap-1">
                          {paymentMethod && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 sm:h-9 sm:w-9 text-muted-foreground bg-muted/10 hover:bg-muted"
                              title={`Forma de pago: ${paymentMethod}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {pmLower === 'transferencia' ? (
                                <SmartphoneNfc className="h-4 w-4" />
                              ) : (
                                <Banknote className="h-4 w-4" />
                              )}
                            </Button>
                          )}

                          {requiresDelivery && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 sm:h-9 sm:w-9 text-orange-600 bg-orange-50 hover:bg-orange-100 hover:text-orange-700"
                              title="Requiere domicilio"
                            >
                              <Motorbike className="h-4 w-4" />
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

          {totalCount > pageSize && (
            <div className="mt-6 sm:mt-8 flex justify-center">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                pageSize={pageSize}
                totalItems={totalCount}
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
        businessId={businessId}
        onOrderUpdated={async () => {
          fetchOrders(currentPage, pageSize)
          if (selectedOrder) {
            const full = await fetchFullOrder(selectedOrder.id)
            if (full) setSelectedOrder(full)
          }
        }}
      />

      <QuickOrderDialog
        open={quickOrderOpen}
        onOpenChange={setQuickOrderOpen}
        businessId={businessId}
        forms={forms}
        onOrderCreated={() => fetchOrders(currentPageRef.current, pageSizeRef.current)}
      />
    </>
  )
}
