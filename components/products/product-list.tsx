'use client'

import { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import type { Product } from '@/types/database'
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { MoreVertical, Pencil, Trash2, Package, Grid3x3, List, Plus, Minus } from 'lucide-react'
import { DeleteProductDialog } from './delete-product-dialog'
import { EditProductDialog } from './edit-product-dialog'
import { Pagination } from '@/components/ui/pagination'
import { createClient } from '@/lib/supabase/client'
import type { FormTemplate } from '@/types/database'

interface ProductListProps {
  products: Product[]
  businessId: string
}

export function ProductList({ products, businessId }: ProductListProps) {
  const [productToDelete, setProductToDelete] = useState<Product | null>(null)
  const [productToEdit, setProductToEdit] = useState<Product | null>(null)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [formsMap, setFormsMap] = useState<Record<string, string>>({})
  const supabase = createClient()
  const router = useRouter()

  const [localProducts, setLocalProducts] = useState<Product[]>(products || [])
  const [loadingIds, setLoadingIds] = useState<Record<string, boolean>>({})

  useEffect(() => {
    setLocalProducts(products || [])
  }, [products])

  useEffect(() => {
    ;(async () => {
      try {
        const { data } = await supabase
          .from('form_templates')
          .select('id, name')
          .eq('business_id', businessId)
          .order('name')
        const map: Record<string, string> = {}
        ;(data || []).forEach((f: { id: any; name: any }) => { map[f.id] = f.name })
        setFormsMap(map)
      } catch (e) {
        console.error('Error fetching forms for product list', e)
      }
    })()
  }, [businessId])

  console.log('[ProductList] Products:', products.map(p => ({ id: p.id, name: p.name, image_url: p.image_url })))

  // Calcular paginación usando el estado local que se actualiza tras cambios
  const totalPages = Math.ceil(localProducts.length / pageSize)
  const paginatedProducts = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize
    return localProducts.slice(startIndex, startIndex + pageSize)
  }, [localProducts, currentPage, pageSize])

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handlePageSizeChange = (newPageSize: number) => {
    setPageSize(newPageSize)
    setCurrentPage(1)
  }

  const updateOrderIndex = async (productId: string, delta: number) => {
    const product = localProducts.find(p => p.id === productId)
    if (!product) return

    setLoadingIds((s) => ({ ...s, [productId]: true }))

    try {
      const current = product.order_index ?? 0
      const newIndex = Math.max(0, current + delta)

      const { error } = await supabase
        .from('products')
        .update({ order_index: newIndex })
        .eq('id', productId)

      if (error) throw error

      // Update local state and keep ordering: order_index asc (nulls last), then name
      const updated = localProducts.map(p => p.id === productId ? { ...p, order_index: newIndex } : p)
      updated.sort((a, b) => {
        const ai = a.order_index
        const bi = b.order_index
        if (ai === null || ai === undefined) return 1
        if (bi === null || bi === undefined) return -1
        if (ai !== bi) return ai - bi
        return a.name.localeCompare(b.name)
      })
      setLocalProducts(updated)

      // Refresh server data in background
      router.refresh()
      toast.success('Posición actualizada')
    } catch (err) {
      console.error('Error updating order_index', err)
      toast.error(err instanceof Error ? err.message : 'Error actualizando posición')
    } finally {
      setLoadingIds((s) => ({ ...s, [productId]: false }))
    }
  }

  return (
    <>
      {/* Toggle View Mode */}
      <div className="flex justify-end mb-4">
        <div className="inline-flex rounded-md shadow-sm" role="group">
          <Button
            variant={viewMode === 'grid' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setViewMode('grid')}
            className="rounded-r-none"
          >
            <Grid3x3 className="h-4 w-4" />
          </Button>
          <Button
            variant={viewMode === 'list' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setViewMode('list')}
            className="rounded-l-none"
          >
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Grid View */}
      {viewMode === 'grid' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {paginatedProducts.map((product) => (
          <Card key={product.id} className="overflow-hidden hover:shadow-lg transition-shadow">
            <CardHeader className="p-0">
              {product.image_url ? (
                <div className="h-48 w-full bg-slate-100 overflow-hidden">
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="h-48 w-full bg-slate-100 flex items-center justify-center">
                  <Package className="h-12 w-12 text-slate-400" />
                </div>
              )}
            </CardHeader>
            <CardContent className="p-4">
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg">{product.name}</h3>
                    {product.order_index !== undefined && product.order_index !== null && (
                      <Badge variant="secondary">Pos: {product.order_index}</Badge>
                    )}
                    <div className="ml-2 inline-flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => updateOrderIndex(product.id, -1)}
                        disabled={!!loadingIds[product.id]}
                        aria-label={`Disminuir posición ${product.name}`}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => updateOrderIndex(product.id, 1)}
                        disabled={!!loadingIds[product.id]}
                        aria-label={`Aumentar posición ${product.name}`}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="mt-1 flex gap-2 items-center">
                    {!product.is_active && (
                      <Badge variant="secondary">Inactivo</Badge>
                    )}
                    {product.form_template_ids && product.form_template_ids.length > 0 && (
                      <Badge variant="outline">
                        {(() => {
                          const names = product.form_template_ids.map(id => formsMap[id] || id)
                          return names.slice(0, 2).join(', ') + (names.length > 2 ? '...' : '')
                        })()}
                      </Badge>
                    )}
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setProductToEdit(product)}>
                      <Pencil className="mr-2 h-4 w-4" />
                      Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setProductToDelete(product)}
                      className="text-red-600"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Eliminar
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              
              <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                {product.description || 'Sin descripción'}
              </p>

              <div className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Precio normal:</span>
                  <span className="font-semibold">${product.price_normal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                </div>
                
                {product.price_wholesale && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Precio mayorista:</span>
                    <span className="font-semibold text-green-600">
                      ${product.price_wholesale.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </span>
                  </div>
                )}
                
                {product.wholesale_min_quantity_specific && (
                  <div className="text-xs text-muted-foreground mt-2">
                    Mínimo por mayor: {product.wholesale_min_quantity_specific} unidades
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
        </div>
      )}

      {/* List View */}
      {viewMode === 'list' && (
        <div className="space-y-4">
          {paginatedProducts.map((product) => (
            <Card key={product.id} className="hover:shadow-lg transition-shadow">
              <div className="flex">
                {product.image_url ? (
                  <div className="h-32 w-32 flex-shrink-0 bg-slate-100 overflow-hidden">
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="h-32 w-32 flex-shrink-0 bg-slate-100 flex items-center justify-center">
                    <Package className="h-8 w-8 text-slate-400" />
                  </div>
                )}
                
                <div className="flex-1 p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-lg">{product.name}</h3>
                          {product.order_index !== undefined && product.order_index !== null && (
                            <Badge variant="secondary" className="mt-0.5">Pos: {product.order_index}</Badge>
                          )}
                          <div className="ml-2 inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => updateOrderIndex(product.id, -1)}
                              disabled={!!loadingIds[product.id]}
                              aria-label={`Disminuir posición ${product.name}`}
                            >
                              <Minus className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => updateOrderIndex(product.id, 1)}
                              disabled={!!loadingIds[product.id]}
                              aria-label={`Aumentar posición ${product.name}`}
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                        {!product.is_active && (
                          <Badge variant="secondary" className="mt-1">Inactivo</Badge>
                        )}
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                        {product.description || 'Sin descripción'}
                      </p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setProductToEdit(product)}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setProductToDelete(product)}
                          className="text-red-600"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Eliminar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  
                  <div className="mt-4 flex gap-6">
                    <div>
                      <span className="text-sm text-muted-foreground">Precio normal:</span>
                      <span className="ml-2 font-semibold">${product.price_normal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                    </div>
                    
                    {product.price_wholesale && (
                      <div>
                        <span className="text-sm text-muted-foreground">Precio mayorista:</span>
                        <span className="ml-2 font-semibold text-green-600">
                          ${product.price_wholesale.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                        </span>
                      </div>
                    )}
                    
                    {product.wholesale_min_quantity_specific && (
                      <div className="text-sm text-muted-foreground">
                        Mínimo: {product.wholesale_min_quantity_specific} unidades
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {products.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={products.length}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
        />
      )}

      <DeleteProductDialog
        product={productToDelete}
        open={!!productToDelete}
        onOpenChange={(open: boolean) => !open && setProductToDelete(null)}
      />

      <EditProductDialog
        product={productToEdit}
        businessId={businessId}
        open={!!productToEdit}
        onOpenChange={(open: boolean) => !open && setProductToEdit(null)}
      />
    </>
  )
}
