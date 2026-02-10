'use client'

import { useState, useMemo } from 'react'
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
import { MoreVertical, Eye, Calendar, Clock, DollarSign, Package, ExternalLink, FileText } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { OrderDetailsDialog } from './order-details-dialog'
import { ORDER_STATUS_LABELS, ORDER_STATUS_COLORS } from '@/lib/constants'
import { OrderStatus } from '@/types/database'
import { Pagination } from '@/components/ui/pagination'
import { FormattedDate } from '@/components/ui/formatted-date'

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
  const router = useRouter()
  const supabase = createClient()

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('orders')
        .update({ status: newStatus as OrderStatus })
        .eq('id', orderId)

      if (error) throw error

      toast.success('Estado actualizado')
      router.refresh()
    } catch (error) {
      toast.error('Error al actualizar estado')
    }
  }

  const filteredOrders = orders.filter((order) => {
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
      <div className="flex gap-4 mb-6">
        <Select value={filterForm} onValueChange={setFilterForm}>
          <SelectTrigger className="w-[200px]">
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
          <SelectTrigger className="w-[180px]">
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

      <div className="grid gap-4">
        {paginatedOrders.map((order) => {
          const totalItems = order.items.reduce((sum: number, item: any) => sum + item.quantity, 0)
          const data = order.form_data || {}
          const customerName = data.nombre_completo ||
                              data.nombre ||
                              data.name ||
                              'Cliente'
          
          const deliveryTimeSlot = data.delivery_time_slot || ''
          const status = order.status as OrderStatus

          return (
            <Card key={order.id} className="hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="space-y-3 flex-1">
                    <div className="flex items-center gap-3">
                      <h3 className="text-xl font-bold">#{order.order_number}</h3>
                      <Badge className={ORDER_STATUS_COLORS[status] || 'bg-gray-100 text-gray-800'}>
                        {ORDER_STATUS_LABELS[status] || status}
                      </Badge>
                      <Badge variant="outline">{order.form_template.name}</Badge>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        <FormattedDate date={order.delivery_date} formatStr="d MMM yyyy" />
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Clock className="h-4 w-4" />
                        <FormattedDate date={order.delivery_date} formatStr="HH:mm" />
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Package className="h-4 w-4" />
                        <span>{totalItems} productos</span>
                      </div>
                      <div className="flex items-center gap-2 font-bold text-primary">
                        <DollarSign className="h-4 w-4" />
                        <span>${order.total_amount.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                      </div>
                    </div>

                    <div>
                      <p className="text-sm font-medium">{customerName}</p>
                      <p className="text-xs text-muted-foreground">
                        Pedido realizado el <FormattedDate date={order.created_at} formatStr="d 'de' MMMM, yyyy 'a las' HH:mm" />
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {(order.payment_proof_url || order.gdrive_file_url) && (
                      <Button
                        variant="ghost" 
                        size="icon"
                        className="h-9 w-9 text-blue-600 bg-blue-50 hover:bg-blue-100 hover:text-blue-700"
                        title="Ver comprobante de pago"
                        onClick={() => window.open(order.payment_proof_url || order.gdrive_file_url, '_blank')}
                      >
                        <FileText className="h-4 w-4" />
                      </Button>
                    )}

                    <Select
                      value={order.status}
                      onValueChange={(value) => handleStatusChange(order.id, value)}
                    >
                      <SelectTrigger className="w-[140px]">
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

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setSelectedOrder(order)}>
                          <Eye className="mr-2 h-4 w-4" />
                          Ver Detalles
                        </DropdownMenuItem>
                        {order.payment_proof_url && (
                          <DropdownMenuItem onClick={() => window.open(order.payment_proof_url, '_blank')}>
                            <ExternalLink className="mr-2 h-4 w-4" />
                            Ver Comprobante
                          </DropdownMenuItem>
                        )}
                        {order.gdrive_file_url && (
                          <DropdownMenuItem onClick={() => window.open(order.gdrive_file_url, '_blank')}>
                            <ExternalLink className="mr-2 h-4 w-4" />
                            Ver en Drive
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}

        {paginatedOrders.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <p>No hay pedidos con los filtros seleccionados</p>
            </CardContent>
          </Card>
        )}
      </div>

      {filteredOrders.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={filteredOrders.length}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
        />
      )}

      <OrderDetailsDialog
        order={selectedOrder}
        open={!!selectedOrder}
        onOpenChange={(open) => !open && setSelectedOrder(null)}
      />
    </>
  )
}
