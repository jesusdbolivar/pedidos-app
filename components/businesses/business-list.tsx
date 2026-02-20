'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import type { Business } from '@/types/database'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Building2, MoreVertical, Package, FileText, Eye, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { DeleteBusinessDialog } from './delete-business-dialog'
import { EditBusinessDialog } from './edit-business-dialog'
import { Pagination } from '@/components/ui/pagination'
import { FormattedDate } from '@/components/ui/formatted-date'

interface BusinessListProps {
  businesses: Business[]
}

export function BusinessList({ businesses }: BusinessListProps) {
  const [businessToDelete, setBusinessToDelete] = useState<Business | null>(null)
  const [businessToEdit, setBusinessToEdit] = useState<Business | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const router = useRouter()

  const handleViewDetails = (businessId: string) => {
    router.push(`/dashboard/businesses/${businessId}`)
  }

  // Calcular paginación
  const totalPages = Math.ceil(businesses.length / pageSize)
  const paginatedBusinesses = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize
    return businesses.slice(startIndex, startIndex + pageSize)
  }, [businesses, currentPage, pageSize])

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
      {paginatedBusinesses.length === 0 ? (
        <div className="text-center py-12">
          <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">No hay negocios registrados</p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedBusinesses.map((business) => (
              <Card key={business.id} className="hover:shadow-lg transition-shadow flex flex-col cursor-pointer" onClick={() => handleViewDetails(business.id)}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                        {business.image_url ? (
                          // Mostrar imagen del negocio si existe
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={business.image_url} alt={business.name} className="h-full w-full object-cover" />
                        ) : (
                          <Building2 className="h-5 w-5 text-primary" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <CardTitle className="text-lg truncate">{business.name}</CardTitle>
                        <CardDescription className="text-xs">
                          Creado <FormattedDate date={business.created_at} />
                        </CardDescription>
                      </div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="sm" className="flex-shrink-0">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleViewDetails(business.id)}>
                          <Eye className="mr-2 h-4 w-4" />
                          Ver detalles
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setBusinessToEdit(business); }}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={(e) => { e.stopPropagation(); setBusinessToDelete(business); }}
                          className="text-red-600"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Eliminar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardHeader>
                <CardContent className="pb-3 flex-1">
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {business.description || 'Sin descripción'}
                  </p>
                </CardContent>
                <CardFooter className="flex gap-2 flex-col sm:flex-row">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full sm:flex-1"
                    onClick={(e) => { e.stopPropagation(); router.push(`/dashboard/businesses/${business.id}/products`) }}
                  >
                    <Package className="mr-2 h-4 w-4" />
                    <span className="hidden sm:inline">Productos</span>
                    <span className="sm:hidden">Prods</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full sm:flex-1"
                    onClick={(e) => { e.stopPropagation(); router.push(`/dashboard/businesses/${business.id}/forms`) }}
                  >
                    <FileText className="mr-2 h-4 w-4" />
                    <span className="hidden sm:inline">Formularios</span>
                    <span className="sm:hidden">Forms</span>
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>

          {businesses.length > pageSize && (
            <div className="mt-8 flex justify-center">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                pageSize={pageSize}
                totalItems={businesses.length}
                onPageChange={handlePageChange}
                onPageSizeChange={handlePageSizeChange}
              />
            </div>
          )}
        </>
      )}

      <DeleteBusinessDialog
        business={businessToDelete}
        open={!!businessToDelete}
        onOpenChange={(open: boolean) => !open && setBusinessToDelete(null)}
      />

      <EditBusinessDialog
        business={businessToEdit}
        open={!!businessToEdit}
        onOpenChange={(open: boolean) => !open && setBusinessToEdit(null)}
      />
    </>
  )
}
