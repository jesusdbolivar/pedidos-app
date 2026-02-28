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
import { MoreVertical, Pencil, Trash2, Package, Grid3x3, List, Plus, Minus, GripVertical } from 'lucide-react'
import { DndContext, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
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

  function SortableProduct({ id, children }: { id: string; children: React.ReactNode }) {
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id })
    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
    }

    return (
      <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
        {children}
      </div>
    )
  }
  const [productToDelete, setProductToDelete] = useState<Product | null>(null)
  const [productToEdit, setProductToEdit] = useState<Product | null>(null)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [formsMap, setFormsMap] = useState<Record<string, string>>({})
  const [formsList, setFormsList] = useState<{ id: string; name: string }[]>([])
  const [selectedFormId, setSelectedFormId] = useState<string | null>(null)
  const [positionsMap, setPositionsMap] = useState<Record<string, number | null>>({})
  const [stagedPositionsMap, setStagedPositionsMap] = useState<Record<string, number | null>>({})
  const supabase = createClient()
  const router = useRouter()

  const [localProducts, setLocalProducts] = useState<Product[]>(products || [])
  const [loadingIds, setLoadingIds] = useState<Record<string, boolean>>({})
  const [savingPositions, setSavingPositions] = useState(false)

  useEffect(() => {
    if (!products) return

    // Siempre aplicar ordering usando `stagedPositionsMap` si existe (incluye "Todos" y formularios)
    const updated = [...products]
    updated.sort((a, b) => {
      const ai = stagedPositionsMap[a.id] ?? a.order_index
      const bi = stagedPositionsMap[b.id] ?? b.order_index
      if (ai === null || ai === undefined) return 1
      if (bi === null || bi === undefined) return -1
      if (ai !== bi) return ai - bi
      return a.name.localeCompare(b.name)
    })
    setLocalProducts(updated)
  }, [products, selectedFormId, stagedPositionsMap])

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
      // Initialize positions/staged positions from global order_index when no form selected (enable staging for "Todos")
      const globalMap: Record<string, number | null> = {}
      ;(products || []).forEach(p => { globalMap[p.id] = p.order_index ?? null })
      setPositionsMap(globalMap)
      setStagedPositionsMap(globalMap)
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
        setStagedPositionsMap(map)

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
      // Determine current index (use staged override when in batch mode: form selected OR "Todos")
      const batchMode = (selectedFormId === null || !!selectedFormId)
      const current = (batchMode ? stagedPositionsMap[productId] ?? product.order_index : product.order_index) ?? 0
      const newIndex = Math.max(0, current + delta)

      if (batchMode) {
        // Reorder staged positions to keep them unique: move product within the ordered list
        const ordered = [...localProducts].sort((a, b) => {
          const ai = stagedPositionsMap[a.id] ?? a.order_index
          const bi = stagedPositionsMap[b.id] ?? b.order_index
          if (ai === null || ai === undefined) return 1
          if (bi === null || bi === undefined) return -1
          if (ai !== bi) return ai - bi
          return a.name.localeCompare(b.name)
        })

        const ids = ordered.map(p => p.id)
        const currentIdx = ids.indexOf(productId)
        if (currentIdx === -1) {
          setLoadingIds((s) => ({ ...s, [productId]: false }))
          return
        }

        const targetIdx = Math.max(0, Math.min(ids.length - 1, currentIdx + delta))
        if (targetIdx === currentIdx) {
          // nothing to do
          setLoadingIds((s) => ({ ...s, [productId]: false }))
          return
        }

        const newIds = ids.slice()
        newIds.splice(currentIdx, 1)
        newIds.splice(targetIdx, 0, productId)

        const newMap: Record<string, number | null> = {}
        newIds.forEach((id, i) => { newMap[id] = i })
        setStagedPositionsMap(newMap)

        const updated = newIds.map(id => ordered.find(p => p.id === id)!).filter(Boolean as any)
        setLocalProducts(updated)
        toast.success('Posición ajustada (sin guardar)')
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

      if (!selectedFormId) {
        router.refresh()
        toast.success('Posición actualizada')
      }
    } catch (err) {
      console.error('Error updating order_index', err)
      toast.error(err instanceof Error ? err.message : 'Error actualizando posición')
    } finally {
      setLoadingIds((s) => ({ ...s, [productId]: false }))
    }
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  )

  const handleDragEnd = (event: any) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    // Reorder based on current localProducts (which reflect staged order)
    const ids = localProducts.map(p => p.id)
    const oldIndex = ids.indexOf(active.id)
    const newIndex = ids.indexOf(over.id)
    if (oldIndex === -1 || newIndex === -1) return

    const newIds = arrayMove(ids, oldIndex, newIndex)
    const newMap: Record<string, number | null> = {}
    newIds.forEach((id, i) => { newMap[id] = i })

    // Rebuild ordered products array
    const ordered = newIds.map(id => localProducts.find(p => p.id === id)!).filter(Boolean as any)

    setStagedPositionsMap(newMap)
    setLocalProducts(ordered)
    toast.success('Posición ajustada (sin guardar)')
  }

  const hasStagedChanges = useMemo(() => {
    const keys = new Set<string>([...Object.keys(positionsMap), ...Object.keys(stagedPositionsMap)])
    for (const k of keys) {
      const a = positionsMap[k]
      const b = stagedPositionsMap[k]
      if (a !== b) return true
    }
    return false
  }, [positionsMap, stagedPositionsMap])

  const savePositions = async () => {
    setSavingPositions(true)
    try {
      const positions = Object.entries(stagedPositionsMap).map(([product_id, order_index]) => ({ product_id, order_index }))
      const body: any = { business_id: businessId, positions }
      if (selectedFormId) body.form_template_id = selectedFormId

      const res = await fetch('/api/products/positions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })

      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'Error saving positions')

      if (json?.positions && Array.isArray(json.positions)) {
        const map: Record<string, number> = {}
        json.positions.forEach((p: any) => {
          const pid = p.product_id ?? p.id
          map[pid] = p.order_index
        })
        setPositionsMap(map)
        setStagedPositionsMap(map)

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
        // If API doesn't return full list, assume server accepted our staged map
        setPositionsMap(stagedPositionsMap)
        setStagedPositionsMap(stagedPositionsMap)
      }

      router.refresh()
      toast.success('Posiciones guardadas')
    } catch (err) {
      console.error('Error saving positions', err)
      toast.error(err instanceof Error ? err.message : 'Error guardando posiciones')
    } finally {
      setSavingPositions(false)
    }
  }

  const cancelStagedChanges = () => {
    setStagedPositionsMap(positionsMap)
    const updated = [...(products || [])]
    updated.sort((a, b) => {
      const ai = positionsMap[a.id] ?? a.order_index
      const bi = positionsMap[b.id] ?? b.order_index
      if (ai === null || ai === undefined) return 1
      if (bi === null || bi === undefined) return -1
      if (ai !== bi) return ai - bi
      return a.name.localeCompare(b.name)
    })
    setLocalProducts(updated)
    toast.success('Cambios descartados')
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

        <div className="flex items-center gap-3">
          {(selectedFormId === null || !!selectedFormId) && (
            <div className="hidden md:inline-flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={cancelStagedChanges} disabled={!hasStagedChanges || savingPositions}>
                Cancelar cambios
              </Button>
              <Button size="sm" onClick={savePositions} disabled={!hasStagedChanges || savingPositions}>
                {savingPositions ? 'Guardando...' : 'Guardar posiciones'}
              </Button>
            </div>
          )}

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
      </div>

      {/* Grid View */}
      {viewMode === 'grid' && (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <SortableContext items={localProducts.map(p => p.id)}>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {paginatedProducts.map((product) => (
            <SortableProduct key={product.id} id={product.id}>
              <Card className="overflow-hidden hover:shadow-lg transition-shadow cursor-grab active:cursor-grabbing">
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
                    <h3 className="font-semibold text-lg flex items-center gap-2">
                      {product.name}
                      <GripVertical className="h-4 w-4 text-slate-400" />
                    </h3>
                    {((stagedPositionsMap[product.id] ?? product.order_index) !== undefined) && ((stagedPositionsMap[product.id] ?? product.order_index) !== null) && (
                      <Badge variant="secondary">Pos: {stagedPositionsMap[product.id] ?? product.order_index}</Badge>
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
                
                {/* wholesale minimum display removed to reduce UI noise */}
              </div>
            </CardContent>
              </Card>
            </SortableProduct>
          ))}
          </div>
        </SortableContext>
        </DndContext>
      )}

      {/* List View */}
      {viewMode === 'list' && (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <SortableContext items={localProducts.map(p => p.id)}>
          <div className="space-y-4">
            {paginatedProducts.map((product) => (
              <SortableProduct key={product.id} id={product.id}>
                <Card className="hover:shadow-lg transition-shadow cursor-grab active:cursor-grabbing">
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
                          <h3 className="font-semibold text-lg flex items-center gap-2">
                            {product.name}
                            <GripVertical className="h-4 w-4 text-slate-400" />
                          </h3>
                          {((stagedPositionsMap[product.id] ?? product.order_index) !== undefined) && ((stagedPositionsMap[product.id] ?? product.order_index) !== null) && (
                            <Badge variant="secondary" className="mt-0.5">Pos: {stagedPositionsMap[product.id] ?? product.order_index}</Badge>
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
                    
                    {/* wholesale minimum display removed to reduce UI noise */}
                  </div>
                </div>
              </div>
                </Card>
              </SortableProduct>
            ))}
          </div>
        </SortableContext>
        </DndContext>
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
