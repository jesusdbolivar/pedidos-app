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
  const [formsList, setFormsList] = useState<{ id: string; name: string }[]>([])
  const [selectedFormId, setSelectedFormId] = useState<string | null>(null)
  const [positionsMap, setPositionsMap] = useState<Record<string, number | null>>({})
  const supabase = createClient()
  const router = useRouter()

  const [localProducts, setLocalProducts] = useState<Product[]>(products || [])
  const [loadingIds, setLoadingIds] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (!products) return

    if (!selectedFormId) {
      setLocalProducts(products || [])
      return
    }

    // Cuando hay un formulario seleccionado, aplicar el ordering por formulario
    const updated = [...products]
    updated.sort((a, b) => {
      const ai = positionsMap[a.id] ?? a.order_index
      const bi = positionsMap[b.id] ?? b.order_index
      if (ai === null || ai === undefined) return 1
      if (bi === null || bi === undefined) return -1
      if (ai !== bi) return ai - bi
      return a.name.localeCompare(b.name)
    })
    setLocalProducts(updated)
  }, [products, selectedFormId, positionsMap])

  useEffect(() => {
    ;(async () => {
      try {
        const { data } = await supabase
          .from('form_templates')
          .select('id, name')
          .eq('business_id', businessId)
          .order('name')
        const map: Record<string, string> = {}
        const list: { id: string; name: string }[] = []
        ;(data || []).forEach((f: { id: any; name: any }) => {
          map[f.id] = f.name
          list.push({ id: f.id, name: f.name })
        })
        setFormsMap(map)
        setFormsList(list)
      } catch (e) {
        console.error('Error fetching forms for product list', e)
      }
    })()
  }, [businessId])

  // Fetch positions for selected form
  useEffect(() => {
    if (!selectedFormId) {
      // Reset positions map and restore ordering to global order_index when no form selected
      setPositionsMap({})
      const restored = [...(products || [])]
      restored.sort((a, b) => {
        const ai = a.order_index
        const bi = b.order_index
        if (ai === null || ai === undefined) return 1
        if (bi === null || bi === undefined) return -1
        if (ai !== bi) return ai - bi
        return a.name.localeCompare(b.name)
      })
      setLocalProducts(restored)
      return
    }

    ;(async () => {
      try {
        const { data, error } = await supabase
          .from('product_form_positions')
          .select('product_id, order_index')
          .eq('business_id', businessId)
          .eq('form_template_id', selectedFormId)

        if (error) throw error

        const map: Record<string, number | null> = {}
        ;(data || []).forEach((r: any) => { map[r.product_id] = r.order_index })
        setPositionsMap(map)

        // Apply ordering locally based on positions for this form
        const updated = [...localProducts]
        updated.sort((a, b) => {
          const ai = map[a.id] ?? a.order_index
          const bi = map[b.id] ?? b.order_index
          if (ai === null || ai === undefined) return 1
          if (bi === null || bi === undefined) return -1
          if (ai !== bi) return ai - bi
          return a.name.localeCompare(b.name)
        })
        setLocalProducts(updated)
      } catch (err) {
        console.error('Error fetching positions for form', err)
      }
    })()
  }, [selectedFormId, businessId])

  console.log('[ProductList] Products:', products.map(p => ({ id: p.id, name: p.name, image_url: p.image_url })))

  // Calcular paginación usando el estado local que se actualiza tras cambios
  const filteredProducts = useMemo(() => {
    if (!selectedFormId) return localProducts
    return localProducts.filter(p => !p.form_template_ids || p.form_template_ids.length === 0 || p.form_template_ids.includes(selectedFormId))
  }, [localProducts, selectedFormId])

  const totalPages = Math.ceil(filteredProducts.length / pageSize)
  const paginatedProducts = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize
    return filteredProducts.slice(startIndex, startIndex + pageSize)
  }, [filteredProducts, currentPage, pageSize])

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
      // Determine current index (form-specific override if selected)
      const current = (selectedFormId ? positionsMap[productId] ?? product.order_index : product.order_index) ?? 0
      const newIndex = Math.max(0, current + delta)

      if (selectedFormId) {
        // Upsert into product_form_positions via API route to enforce ownership/server logic
        const res = await fetch('/api/products/positions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ business_id: businessId, product_id: productId, form_template_id: selectedFormId, order_index: newIndex })
        })

        const json = await res.json()
        if (!res.ok) throw new Error(json?.error || 'Error saving position')

        // If API returned full positions list, build map and reorder locally
        if (json?.positions && Array.isArray(json.positions)) {
          const map: Record<string, number> = {}
          json.positions.forEach((p: any) => { map[p.product_id] = p.order_index })
          setPositionsMap(map)

          const updated = [...localProducts]
          updated.sort((a, b) => {
            const ai = map[a.id] ?? a.order_index
            const bi = map[b.id] ?? b.order_index
            if (ai === null || ai === undefined) return 1
            if (bi === null || bi === undefined) return -1
            if (ai !== bi) return ai - bi
            return a.name.localeCompare(b.name)
          })
          setLocalProducts(updated)
        } else {
          const updatedMap = { ...positionsMap, [productId]: newIndex }
          setPositionsMap(updatedMap)

          const updated = localProducts.map(p => p.id === productId ? { ...p } : p)
          updated.sort((a, b) => {
            const ai = updatedMap[a.id] ?? a.order_index
            const bi = updatedMap[b.id] ?? b.order_index
            if (ai === null || ai === undefined) return 1
            if (bi === null || bi === undefined) return -1
            if (ai !== bi) return ai - bi
            return a.name.localeCompare(b.name)
          })
          setLocalProducts(updated)
        }
      } else {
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
      }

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
      {/* Filter by form + Toggle View Mode */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <label className="text-sm text-muted-foreground">Formulario:</label>
          <select
            value={selectedFormId ?? ''}
            onChange={(e) => setSelectedFormId(e.target.value || null)}
            className="border rounded px-2 py-1 text-sm"
          >
            <option value="">Todos</option>
            {formsList.map(f => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>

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
                    {((selectedFormId ? (positionsMap[product.id] ?? product.order_index) : product.order_index) !== undefined) && ((selectedFormId ? (positionsMap[product.id] ?? product.order_index) : product.order_index) !== null) && (
                      <Badge variant="secondary">Pos: {selectedFormId ? (positionsMap[product.id] ?? product.order_index) : product.order_index}</Badge>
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
                          {((selectedFormId ? (positionsMap[product.id] ?? product.order_index) : product.order_index) !== undefined) && ((selectedFormId ? (positionsMap[product.id] ?? product.order_index) : product.order_index) !== null) && (
                            <Badge variant="secondary" className="mt-0.5">Pos: {selectedFormId ? (positionsMap[product.id] ?? product.order_index) : product.order_index}</Badge>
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
