// PASO 5 — Listado operativo de pedidos para empleado
// Depende de: /workspaces/devcontainers/pedidos-app/app/api/employee/orders/route.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(employee)/employee/businesses/[businessId]/orders/page.tsx

'use client'

import { useCallback, useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ORDER_STATUS_LABELS, ORDER_STATUS_COLORS } from '@/lib/constants'
import { FormattedDate } from '@/components/ui/formatted-date'
import { Banknote, DollarSign, FileText, MessageCircle, Motorbike, Package, RefreshCw, SmartphoneNfc } from 'lucide-react'
import { Pagination } from '@/components/ui/pagination'

type EmployeeOrderItem = {
  id: string
  orderNumber: number | null
  status: string
  createdAt: string
  deliveryDate: string
  deliveryDateType: string
  totalAmount: number
  totalItems: number
  customerName: string
  formName: string
  paymentProofUrl: string | null
  gdriveFileUrl: string | null
  formData: Record<string, any>
  whatsappMessageTemplate?: string | null
}

type EmployeeOrdersListProps = {
  businessId: string
  forms: Array<{ id: string; name: string }>
  canEditStatus: boolean
}

const STATUS_OPTIONS = ['pending', 'confirmed', 'preparing', 'ready', 'delivered', 'completed', 'cancelled']

const ACTOR_TYPE_BADGES: Record<string, { label: string; className: string }> = {
  employee: { label: 'Empleado', className: 'bg-sky-100 text-sky-800' },
  owner: { label: 'Owner', className: 'bg-amber-100 text-amber-800' },
  super_admin: { label: 'Super Admin', className: 'bg-fuchsia-100 text-fuchsia-800' },
}

export function EmployeeOrdersList({ businessId, forms, canEditStatus }: EmployeeOrdersListProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [orders, setOrders] = useState<EmployeeOrderItem[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('')
  const [filterForm, setFilterForm] = useState('all')
  const [filterStatus, setFilterStatus] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [totalCount, setTotalCount] = useState(0)

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm)
    }, 300)

    return () => clearTimeout(timeout)
  }, [searchTerm])

  const fetchOrders = useCallback(async (page = currentPage, size = pageSize) => {
    try {
      setIsLoading(true)
      const params = new URLSearchParams({
        businessId,
        page: String(page),
        pageSize: String(size),
        formId: filterForm,
        status: filterStatus,
        search: debouncedSearchTerm.trim(),
      })

      const response = await fetch(`/api/employee/orders?${params.toString()}`, {
        method: 'GET',
      })

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string
        orders?: EmployeeOrderItem[]
        totalCount?: number
      }

      if (!response.ok) {
        throw new Error(payload.error || 'No fue posible cargar pedidos')
      }

      setOrders(payload.orders || [])
      setTotalCount(Number(payload.totalCount || 0))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No fue posible cargar pedidos')
      setOrders([])
      setTotalCount(0)
    } finally {
      setIsLoading(false)
    }
  }, [businessId, currentPage, debouncedSearchTerm, filterForm, filterStatus, pageSize])

  useEffect(() => {
    fetchOrders(currentPage, pageSize)
  }, [fetchOrders, currentPage, pageSize])

  const handleSearchChange = (value: string) => {
    setSearchTerm(value)
    setCurrentPage(1)
  }

  const handleFilterFormChange = (value: string) => {
    setFilterForm(value)
    setCurrentPage(1)
  }

  const handleFilterStatusChange = (value: string) => {
    setFilterStatus(value)
    setCurrentPage(1)
  }

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handlePageSizeChange = (size: number) => {
    setPageSize(size)
    setCurrentPage(1)
  }

  const handleReload = () => {
    startTransition(async () => {
      await fetchOrders(currentPage, pageSize)
    })
  }

  const handleStatusChange = (orderId: string, status: string) => {
    startTransition(async () => {
      const response = await fetch('/api/orders/update-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status, forceNegative: false }),
      })

      const payload = (await response.json().catch(() => ({}))) as { error?: string; message?: string }
      if (!response.ok) {
        toast.error(payload.message || payload.error || 'No fue posible actualizar estado')
        return
      }

      toast.success('Estado actualizado')
      setOrders((prev) => prev.map((order) => (order.id === orderId ? { ...order, status } : order)))
    })
  }

  const totalPages = Math.ceil(totalCount / pageSize)

  const isUpdating = isPending || isLoading

  if (orders.length === 0 && !isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-4">
          <Input
            value={searchTerm}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Buscar por # orden, nombre o celular"
            className="w-full sm:w-[320px]"
          />

          <Select value={filterForm} onValueChange={handleFilterFormChange}>
            <SelectTrigger className="w-full sm:w-[220px]">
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

          <Select value={filterStatus} onValueChange={handleFilterStatusChange}>
            <SelectTrigger className="w-full sm:w-[200px]">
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

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle>Historial de pedidos</CardTitle>
              <Button variant="outline" size="sm" onClick={handleReload} disabled={isUpdating}>
                <RefreshCw className={`h-4 w-4 mr-2 ${isUpdating ? 'animate-spin' : ''}`} />
                {isUpdating ? 'Actualizando...' : 'Actualizar listado'}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">No hay pedidos con los filtros actuales.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-4">
        <Input
          value={searchTerm}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder="Buscar por # orden, nombre o celular"
          className="w-full sm:w-[320px]"
        />

        <Select value={filterForm} onValueChange={handleFilterFormChange}>
          <SelectTrigger className="w-full sm:w-[220px]">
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

        <Select value={filterStatus} onValueChange={handleFilterStatusChange}>
          <SelectTrigger className="w-full sm:w-[200px]">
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

      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">Historial de pedidos</h3>
        <Button variant="outline" size="sm" onClick={handleReload} disabled={isUpdating}>
          <RefreshCw className={`h-4 w-4 mr-2 ${isUpdating ? 'animate-spin' : ''}`} />
          {isUpdating ? 'Actualizando...' : 'Actualizar listado'}
        </Button>
      </div>

      {isLoading && (
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Cargando pedidos...</p>
          </CardContent>
        </Card>
      )}

      {orders.map((order) => (
        <Card key={order.id}>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-lg font-bold">
                    <Link
                      href={`/track/${order.orderNumber}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline"
                    >
                      #{order.orderNumber ?? 'N/A'}
                    </Link>
                  </p>
                  {(() => {
                    const raw = order.formData?.forma_de_pago || order.formData?.payment_method || order.formData?.paymentMethod || ''
                    const paymentMethod = typeof raw === 'string' ? raw : String(raw || '')
                    if (!paymentMethod) return null
                    const pmLower = paymentMethod.toLowerCase()
                    const paymentBadgeClass = pmLower === 'transferencia'
                      ? 'bg-blue-50 text-blue-800'
                      : pmLower === 'efectivo'
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-gray-100 text-gray-800'
                    return <Badge className={paymentBadgeClass}>{paymentMethod}</Badge>
                  })()}
                  {(() => {
                    const cData = order.formData?.customer_data || {}
                    const deliveryMode = cData.fulfillment_type || order.formData?.fulfillment_type || ''
                    if (!deliveryMode) return null
                    const label = deliveryMode === 'delivery'
                      ? 'Domicilio'
                      : deliveryMode === 'pickup'
                        ? 'Recogida'
                        : deliveryMode === 'takeaway'
                          ? 'Para llevar'
                          : deliveryMode === 'dine_in'
                            ? 'Mesa'
                            : deliveryMode
                    return <Badge variant="secondary">{label}</Badge>
                  })()}
                  <Badge className={ORDER_STATUS_COLORS[(order.status as keyof typeof ORDER_STATUS_COLORS)] || 'bg-gray-100 text-gray-700'}>
                    {ORDER_STATUS_LABELS[(order.status as keyof typeof ORDER_STATUS_LABELS)] || order.status}
                  </Badge>
                  <Badge variant="outline">{order.formName}</Badge>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <FormattedDate date={order.deliveryDate} formatStr="d MMM" />
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Package className="h-4 w-4" />
                    <span>{order.totalItems} prod</span>
                  </div>
                  <div className="flex items-center gap-2 font-semibold">
                    <DollarSign className="h-4 w-4" />
                    <span>${Number(order.totalAmount || 0).toLocaleString('es-CO')}</span>
                  </div>
                </div>

                <div className="border-t pt-2">
                  <p className="font-medium">
                    {order.customerName}
                    <span className="text-muted-foreground font-normal ml-2 text-xs">
                      (<FormattedDate date={order.createdAt} formatStr="d MMM, yyyy" />)
                    </span>
                  </p>
                  {order.formData?.audit?.actor_label ? (
                    <div className="mt-1 flex items-center gap-2 flex-wrap">
                      <p className="text-xs text-muted-foreground">
                        Creada por: <span className="font-medium">{String(order.formData.audit.actor_label)}</span>
                      </p>
                      {(() => {
                        const actorType = String(order.formData?.audit?.actor_type || '')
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
                  {(() => {
                    const cData = order.formData?.customer_data || {}
                    const address = cData.contact_direccion || cData.direccion || order.formData?.direccion || ''
                    const neighborhood = cData.neighborhood || cData.barrio || order.formData?.neighborhood || ''
                    const notes = cData.observaciones || order.formData?.observaciones || ''
                    if (!address && !notes) return null

                    return (
                      <div className="text-xs text-muted-foreground mt-1 space-y-1">
                        {address ? (
                          <div className="flex items-center gap-1">
                            <Motorbike className="h-3 w-3" />
                            <span className="font-medium">{address}</span>
                            {neighborhood ? <span className="opacity-75">- {neighborhood}</span> : null}
                          </div>
                        ) : null}
                        {notes ? (
                          <div className="p-1 bg-yellow-50 text-yellow-800 rounded border border-yellow-100 italic">
                            &ldquo;{String(notes)}&rdquo;
                          </div>
                        ) : null}
                      </div>
                    )
                  })()}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {(() => {
                  const raw = order.formData?.forma_de_pago || order.formData?.payment_method || order.formData?.paymentMethod || ''
                  const paymentMethod = typeof raw === 'string' ? raw : String(raw || '')
                  if (!paymentMethod) return null
                  const pmLower = paymentMethod.toLowerCase()
                  return (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground bg-muted/10 hover:bg-muted"
                      title={`Forma de pago: ${paymentMethod}`}
                    >
                      {pmLower === 'transferencia' ? (
                        <SmartphoneNfc className="h-4 w-4" />
                      ) : (
                        <Banknote className="h-4 w-4" />
                      )}
                    </Button>
                  )
                })()}

                {(() => {
                  const requiresDelivery = order.formData?.requiere_domicilio || order.formData?.contact_requiere_domicilio === 'Si'
                  if (!requiresDelivery) return null
                  return (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-orange-600 bg-orange-50 hover:bg-orange-100 hover:text-orange-700"
                      title="Requiere domicilio"
                    >
                      <Motorbike className="h-4 w-4" />
                    </Button>
                  )
                })()}

                {(() => {
                  const whatsapp = order.formData?.whatsapp || order.formData?.contact_whatsapp || order.formData?.telefono || ''
                  if (!whatsapp) return null

                  const defaultTemplate = 'Hola {customer_name}, te contactamos sobre tu pedido #{order_number}. Puedes ver el estado aqui: {tracking_link}'
                  const template = order.whatsappMessageTemplate || defaultTemplate
                  const trackingLink = `${window.location.origin}/track/${order.orderNumber}`
                  const message = encodeURIComponent(
                    template
                      .replace('{customer_name}', order.customerName)
                      .replace('{order_number}', String(order.orderNumber ?? ''))
                      .replace('{delivery_date}', order.deliveryDate)
                      .replace('{tracking_link}', trackingLink)
                  )

                  return (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-green-600 bg-green-50 hover:bg-green-100 hover:text-green-700"
                      title={`WhatsApp: ${whatsapp}`}
                      onClick={() => window.open(`https://wa.me/57${String(whatsapp).replace(/\D/g, '')}?text=${message}`, '_blank')}
                    >
                      <MessageCircle className="h-4 w-4" />
                    </Button>
                  )
                })()}

                {(order.paymentProofUrl || order.gdriveFileUrl) ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-blue-600 bg-blue-50 hover:bg-blue-100 hover:text-blue-700"
                    title="Ver comprobante"
                    onClick={() => window.open(order.paymentProofUrl || order.gdriveFileUrl || '', '_blank')}
                  >
                    <FileText className="h-4 w-4" />
                  </Button>
                ) : null}

              {canEditStatus ? (
                <div className="min-w-[180px]">
                  <Select
                    value={order.status}
                    onValueChange={(value) => handleStatusChange(order.id, value)}
                    disabled={isUpdating}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Cambiar estado" />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((status) => (
                        <SelectItem key={status} value={status}>
                          {ORDER_STATUS_LABELS[(status as keyof typeof ORDER_STATUS_LABELS)] || status}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Sin permiso para editar estado</p>
              )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}

      {totalCount > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={totalCount}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
        />
      )}
    </div>
  )
}
