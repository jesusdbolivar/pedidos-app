'use client'

import { useState, useMemo } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Pagination } from '@/components/ui/pagination'

interface Tenant {
  name: string
  email: string
}

interface FeatureFlag {
  tenant_id: string
  max_businesses: number
  max_products_per_business: number
  max_forms_per_business: number
  max_orders_per_month: number | null
  tenants: Tenant | Tenant[] | null
}

interface TenantStats {
  tenant_id: string
  businesses_count: number
  products_count: number
  forms_count: number
  orders_month_count: number
}

interface FeaturesTableProps {
  featureFlags: FeatureFlag[]
  stats: TenantStats[] | null
  authEmailsMap?: Record<string, string>
}

export function FeaturesTable({ featureFlags, stats, authEmailsMap }: FeaturesTableProps) {
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)

  // Calcular paginación
  const totalPages = Math.ceil(featureFlags.length / pageSize)
  const paginatedFlags = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize
    return featureFlags.slice(startIndex, startIndex + pageSize)
  }, [featureFlags, currentPage, pageSize])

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
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Negocio/emprendimiento</TableHead>
            <TableHead>Email</TableHead>
            <TableHead className="text-center">Max Negocios</TableHead>
            <TableHead className="text-center">Max Productos</TableHead>
            <TableHead className="text-center">Max Formularios</TableHead>
            <TableHead className="text-center">Max Pedidos/Mes</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {paginatedFlags.length > 0 ? (
            paginatedFlags.map((flag) => {
              const tenantStats = stats?.find(s => s.tenant_id === flag.tenant_id)
              const tenant = Array.isArray(flag.tenants) ? flag.tenants[0] : flag.tenants
              
              return (
                <TableRow key={flag.tenant_id}>
                  <TableCell className="font-medium">
                    {tenant?.name || 'N/A'}
                  </TableCell>
                  <TableCell>
                    {authEmailsMap?.[flag.tenant_id] || tenant?.email || 'N/A'}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="secondary">
                      {tenantStats?.businesses_count || 0} / {flag.max_businesses === 0 ? 'Ilimitado' : flag.max_businesses}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="secondary">
                      {tenantStats?.products_count || 0} / {flag.max_products_per_business === 0 ? 'Ilimitado' : flag.max_products_per_business}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="secondary">
                      {tenantStats?.forms_count || 0} / {flag.max_forms_per_business === 0 ? 'Ilimitado' : flag.max_forms_per_business}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="secondary">
                      {tenantStats?.orders_month_count || 0} / {flag.max_orders_per_month === 0 ? 'Ilimitado' : (flag.max_orders_per_month ?? 500)}
                    </Badge>
                  </TableCell>
                </TableRow>
              )
            })
          ) : (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-muted-foreground">
                No hay configuraciones de funcionalidades
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      {featureFlags.length > 0 && (
        <div className="mt-4">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            totalItems={featureFlags.length}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
          />
        </div>
      )}
    </>
  )
}
