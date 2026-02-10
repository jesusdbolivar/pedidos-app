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
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {paginatedBusinesses.map((business) => (
          <Card key={business.id} className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Building2 className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">{business.name}</CardTitle>
                    <CardDescription className="text-xs">
                      Creado <FormattedDate date={business.created_at} />
                    </CardDescription>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => handleViewDetails(business.id)}>
                      <Eye className="mr-2 h-4 w-4" />
                      Ver detalles
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setBusinessToEdit(business)}>
                      <Pencil className="mr-2 h-4 w-4" />
                      Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setBusinessToDelete(business)}
                      className="text-red-600"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Eliminar
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground line-clamp-2">
                {business.description || 'Sin descripción'}
              </p>
            </CardContent>
            <CardFooter className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => router.push(`/dashboard/businesses/${business.id}/products`)}
              >
                <Package className="mr-2 h-4 w-4" />
                Productos
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => router.push(`/dashboard/businesses/${business.id}/forms`)}
              >
                <FileText className="mr-2 h-4 w-4" />
                Formularios
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      {businesses.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={businesses.length}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
        />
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
