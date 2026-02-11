'use client'

import { useState, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { RotateCcw } from 'lucide-react'
import { Pagination } from '@/components/ui/pagination'
import { FormattedDate } from '@/components/ui/formatted-date'
import { RestoreTenantDialog } from './restore-tenant-dialog'

interface Tenant {
  id: string
  email: string
  name: string
  status: 'active' | 'suspended' | 'inactive'
  created_at: string
  deleted_at: string
  feature_flags: {
    max_businesses: number
    max_products_per_business: number
    max_forms_per_business: number
    max_orders_per_month?: number
    feature_custom_form_builder: boolean
    feature_email_notifications: boolean
    feature_telegram_notifications: boolean
    feature_google_chat_notifications: boolean
    feature_wholesale_forms: boolean
    feature_multiple_businesses: boolean
  }[]
}

interface DeletedTenantsListProps {
  tenants: Tenant[]
}

export function DeletedTenantsList({ tenants }: DeletedTenantsListProps) {
  const [tenantToRestore, setTenantToRestore] = useState<Tenant | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)

  // Calcular paginación
  const totalPages = Math.ceil(tenants.length / pageSize)
  const paginatedTenants = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize
    return tenants.slice(startIndex, startIndex + pageSize)
  }, [tenants, currentPage, pageSize])

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handlePageSizeChange = (newPageSize: number) => {
    setPageSize(newPageSize)
    setCurrentPage(1)
  }

  if (tenants.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>No hay usuarios eliminados</p>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-2">
        {paginatedTenants.map((tenant) => {
          const flags = tenant.feature_flags?.[0]
          
          return (
            <div
              key={tenant.id}
              className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <p className="font-medium">{tenant.email}</p>
                  <Badge variant="outline" className="text-xs">
                    <FormattedDate date={tenant.created_at} />
                  </Badge>
                  <Badge variant="destructive" className="text-xs">
                    Eliminado: <FormattedDate date={tenant.deleted_at} />
                  </Badge>
                </div>
                {flags && (
                  <div className="flex gap-2 text-xs text-muted-foreground flex-wrap">
                    <span>Negocios: {flags.max_businesses === -1 ? 'Ilimitado' : flags.max_businesses}</span>
                    <span>•</span>
                    <span>Productos: {flags.max_products_per_business === -1 ? 'Ilimitado' : flags.max_products_per_business}</span>
                    <span>•</span>
                    <span>Formularios: {flags.max_forms_per_business === -1 ? 'Ilimitado' : flags.max_forms_per_business}</span>
                    <span>•</span>
                    <span>Pedidos: {flags.max_orders_per_month === -1 ? 'Ilimitado' : (flags.max_orders_per_month ?? 500)}</span>
                  </div>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTenantToRestore(tenant)}
                className="text-green-600 hover:text-green-700"
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Recuperar
              </Button>
            </div>
          )
        })}
      </div>

      {tenants.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={tenants.length}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
        />
      )}

      <RestoreTenantDialog
        tenant={tenantToRestore}
        open={!!tenantToRestore}
        onOpenChange={(open) => !open && setTenantToRestore(null)}
      />
    </>
  )
}
