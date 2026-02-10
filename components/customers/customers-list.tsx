'use client'

import { useState, useMemo } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { MoreVertical, Mail, Phone, MapPin, Calendar, ShoppingCart, Search } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { CustomerDetailsDialog } from './customer-details-dialog'
import { Pagination } from '@/components/ui/pagination'
import { FormattedDate } from '@/components/ui/formatted-date'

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

interface CustomersListProps {
  customers: Customer[]
  businessId: string
}

export function CustomersList({ customers, businessId }: CustomersListProps) {
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)

  const filteredCustomers = customers.filter((customer) => {
    const search = searchTerm.toLowerCase()
    return (
      customer.name.toLowerCase().includes(search) ||
      customer.email.toLowerCase().includes(search) ||
      customer.phone?.toLowerCase().includes(search)
    )
  })

  const sortedCustomers = [...filteredCustomers].sort((a, b) => b.totalOrders - a.totalOrders)

  // Calcular paginación
  const totalPages = Math.ceil(sortedCustomers.length / pageSize)
  const paginatedCustomers = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize
    return sortedCustomers.slice(startIndex, startIndex + pageSize)
  }, [sortedCustomers, currentPage, pageSize])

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
      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nombre, email o teléfono..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {paginatedCustomers.map((customer, index) => (
          <Card key={`${customer.email}-${index}`} className="hover:shadow-lg transition-shadow">
            <CardContent className="p-6">
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-lg">{customer.name}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline">
                        {customer.totalOrders} {customer.totalOrders === 1 ? 'pedido' : 'pedidos'}
                      </Badge>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setSelectedCustomer(customer)}>
                        Ver Detalles
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => window.location.href = `mailto:${customer.email}`}>
                        <Mail className="mr-2 h-4 w-4" />
                        Enviar Email
                      </DropdownMenuItem>
                      {customer.phone && (
                        <DropdownMenuItem onClick={() => window.location.href = `tel:${customer.phone}`}>
                          <Phone className="mr-2 h-4 w-4" />
                          Llamar
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Mail className="h-4 w-4" />
                    <span className="truncate">{customer.email}</span>
                  </div>
                  {customer.phone && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Phone className="h-4 w-4" />
                      <span>{customer.phone}</span>
                    </div>
                  )}
                  {customer.address && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <MapPin className="h-4 w-4" />
                      <span className="truncate">{customer.address}</span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t space-y-1 text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3 w-3" />
                    <span>
                      Primer pedido: <FormattedDate date={customer.firstOrder} />
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="h-3 w-3" />
                    <span>
                      Último pedido: <FormattedDate date={customer.lastOrder} />
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}

        {paginatedCustomers.length === 0 && (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            <p>No se encontraron clientes con ese criterio de búsqueda</p>
          </div>
        )}
      </div>

      {sortedCustomers.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={sortedCustomers.length}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
        />
      )}

      <CustomerDetailsDialog
        customer={selectedCustomer}
        open={!!selectedCustomer}
        onOpenChange={(open) => !open && setSelectedCustomer(null)}
        businessId={businessId}
      />
    </>
  )
}
