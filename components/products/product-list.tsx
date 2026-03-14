'use client'

// PASO 3 — Accesos visibles a variantes por producto
// Depende de: app/(dashboard)/dashboard/businesses/[businessId]/products/[productId]/variants/page.tsx
// Es importado por: app/(dashboard)/dashboard/businesses/[businessId]/products/page.tsx

import Image from 'next/image'
import { useState, useMemo, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import type { Product } from '@/types/database'
import {
  Card,
  CardContent,
  CardHeader,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { MoreVertical, Pencil, Trash2, Package, Grid3x3, List, Plus, Minus, GripVertical, ChevronDown, ChevronUp } from 'lucide-react'
import { DndContext, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { DeleteProductDialog } from './delete-product-dialog'
import { EditProductDialog } from './edit-product-dialog'
import { ProductVariantsSidePanel } from './product-variants-sidepanel'
import { resolveProductImageUrl } from '@/lib/storage-utils'
import { Pagination } from '@/components/ui/pagination'
import { createClient } from '@/lib/supabase/client'

// component for managing categories so typing inside modal doesn't rerender the entire product list
interface CategoryManagerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  categories: { id: string; name: string }[]
  setCategories: React.Dispatch<React.SetStateAction<{ id: string; name: string }[]>>
  loadProductCategoriesMap: () => Promise<void>
  businessId: string
}

function CategoryManager({ open, onOpenChange, categories, setCategories, loadProductCategoriesMap, businessId }: CategoryManagerProps) {
  const [newCatName, setNewCatName] = useState('')
  const [editingCatId, setEditingCatId] = useState<string | null>(null)
  const [editingCatName, setEditingCatName] = useState('')
  const [modalLoading, setModalLoading] = useState(false)

  const createCategory = async () => {
    if (!newCatName.trim()) return toast.error('El nombre de la categoría no puede estar vacío')
    setModalLoading(true)
    try {
      const res = await fetch('/api/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ business_id: businessId, name: newCatName.trim() }) })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'Error creating category')
      const created = json.category
      setCategories(s => {
        const next = [...s, created]
        next.sort((a, b) => a.name.localeCompare(b.name))
        return next
      })
      setNewCatName('')
      await loadProductCategoriesMap()
      toast.success('Categoría creada')
    } catch (_e) {
      console.error('Error creating category', _e)
      toast.error(_e instanceof Error ? _e.message : 'Error creando categoría')
    } finally { setModalLoading(false) }
  }

  const startEdit = (id: string, name: string) => { setEditingCatId(id); setEditingCatName(name) }
  const cancelEdit = () => { setEditingCatId(null); setEditingCatName('') }

  const confirmEdit = async () => {
    if (!editingCatId) return
    if (!editingCatName.trim()) return toast.error('El nombre no puede estar vacío')
    setModalLoading(true)
    try {
      const res = await fetch(`/api/categories/${editingCatId}?id=${editingCatId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: editingCatName.trim() }) })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'Error updating category')
      const updated = json.category
      setCategories(s => {
        const next = s.map(c => c.id === updated.id ? updated : c)
        next.sort((a, b) => a.name.localeCompare(b.name))
        return next
      })
      setEditingCatId(null)
      setEditingCatName('')
      toast.success('Categoría actualizada')
    } catch (_e) {
      console.error('Error updating category', _e)
      toast.error(_e instanceof Error ? _e.message : 'Error actualizando categoría')
    } finally { setModalLoading(false) }
  }

  const deleteCategory = async (id: string, name: string) => {
    if (!confirm(`¿Eliminar categoría '${name}'? Los productos asociados no serán eliminados.`)) return
    setModalLoading(true)
    try {
      const res = await fetch(`/api/categories/${id}?id=${id}`, { method: 'DELETE' })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || 'Error deleting category')
      setCategories(s => s.filter(c => c.id !== id))
      await loadProductCategoriesMap()
      toast.success('Categoría eliminada')
    } catch (_e) {
      console.error('Error deleting category', _e)
      toast.error(_e instanceof Error ? _e.message : 'Error eliminando categoría')
    } finally { setModalLoading(false) }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[70vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Categorías</DialogTitle>
          <div className="mt-2 w-full">
            <div className="flex gap-2">
              <Input placeholder="Nueva categoría" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} />
              <Button onClick={createCategory} disabled={modalLoading}>+ Crear categoría</Button>
            </div>
          </div>
        </DialogHeader>

        <div className="mt-4">
          {categories.length === 0 ? (
            <div className="text-sm text-muted-foreground">No hay categorías creadas. Crea la primera.</div>
          ) : (
            <div className="space-y-2">
              <div className="max-h-[50vh] overflow-y-auto space-y-2 pr-2">
                {categories.map((c) => (
                  <div key={c.id} className="flex items-center justify-between border rounded p-2">
                    <div>
                      {editingCatId === c.id ? (
                        <Input value={editingCatName} onChange={(e) => setEditingCatName(e.target.value)} />
                      ) : (
                        <div className="font-medium">{c.name}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {editingCatId === c.id ? (
                        <>
                          <Button size="sm" onClick={confirmEdit} disabled={modalLoading}>Confirmar</Button>
                          <Button size="sm" variant="outline" onClick={cancelEdit} disabled={modalLoading}>Cancelar</Button>
                        </>
                      ) : (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => startEdit(c.id, c.name)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => deleteCategory(c.id, c.name)}>
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cerrar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface ProductListProps {
  products: Product[]
  businessId: string
  openCategoryManager?: boolean
}

export function ProductList({ products, businessId, openCategoryManager }: ProductListProps) {

  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([])
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null)
  const [assignCategoryId, setAssignCategoryId] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [productCategoriesMap, setProductCategoriesMap] = useState<Record<string, string[]>>({})

  function SortableProduct({ id, children }: { id: string; children: React.ReactNode }) {
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id })
    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
    }

    return (
      <div
        ref={setNodeRef}
        style={{ ...style, touchAction: 'none', userSelect: 'none' }}
        className="touch-none select-none"
        {...attributes}
        {...listeners}
        aria-describedby="DndDescribedBy"
      >
        {children}
      </div>
    )
  }

  const [productToDelete, setProductToDelete] = useState<Product | null>(null)
  const [productToEdit, setProductToEdit] = useState<Product | null>(null)
  const [productForVariants, setProductForVariants] = useState<Product | null>(null)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [formsMap, setFormsMap] = useState<Record<string, string>>({})
  const [formsList, setFormsList] = useState<{ id: string; name: string }[]>([])
  const [selectedFormId, setSelectedFormId] = useState<string | null>(null)
  const [positionsMap, setPositionsMap] = useState<Record<string, number | null>>({})
  const [stagedPositionsMap, setStagedPositionsMap] = useState<Record<string, number | null>>({})
  const [formDropdownOpen, setFormDropdownOpen] = useState(false)
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false)
  const supabase = createClient()
  const router = useRouter()

  const [localProducts, setLocalProducts] = useState<Product[]>(products || [])
  const [loadingIds, setLoadingIds] = useState<Record<string, boolean>>({})
  const [savingPositions, setSavingPositions] = useState(false)

  // Helper function to preserve scroll position during state updates
  const preserveScrollAndUpdate = (updateFn: () => void) => {
    const scrollY = window.scrollY
    updateFn()
    requestAnimationFrame(() => {
      window.scrollTo({ top: scrollY, behavior: 'instant' })
    })
  }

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
      } catch (_e) {
        console.error('Error fetching forms for product list', _e)
      }
    })()
    // load categories
    ;(async () => {
      try {
        const res = await fetch(`/api/categories?business_id=${encodeURIComponent(businessId)}`)
        if (!res.ok) throw new Error('Error fetching categories')
        const json = await res.json()
        setCategories(json.categories || [])
      } catch (_e) {
        console.error('Error fetching categories', _e)
      }
    })()
  }, [businessId, supabase])

  // load product->categories mapping
  const loadProductCategoriesMap = useCallback(async () => {
    try {
      const res = await fetch(`/api/product-categories?business_id=${encodeURIComponent(businessId)}`)
      if (!res.ok) throw new Error('Error fetching product-categories')
      const json = await res.json()
      const pairs = json.pairs || []
      const map: Record<string, string[]> = {}
      pairs.forEach((p: any) => {
        const prod = p.product_id
        const cid = p.category_id
        if (!map[prod]) map[prod] = []
        map[prod].push(cid)
      })
      setProductCategoriesMap(map)
    } catch (_e) {
      console.error('Error loading product categories map', _e)
    }
  }, [businessId])

  useEffect(() => { loadProductCategoriesMap() }, [businessId, loadProductCategoriesMap])

  useEffect(() => {
    if (openCategoryManager) setModalOpen(true)
  }, [openCategoryManager])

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
        const updated = [...(products || [])]
        updated.sort((a, b) => {
          const ai = map[a.id] ?? a.order_index
          const bi = map[b.id] ?? b.order_index
          if (ai === null || ai === undefined) return 1
          if (bi === null || bi === undefined) return -1
          if (ai !== bi) return ai - bi
          return a.name.localeCompare(b.name)
        })
        setLocalProducts(updated)
      } catch (_err) {
        console.error('Error fetching positions for form', _err)
      }
    })()
  }, [selectedFormId, businessId, products, supabase])

  // Calcular paginación usando el estado local que se actualiza tras cambios
  const filteredProducts = useMemo(() => {
    let list = localProducts
    if (selectedFormId) {
      list = list.filter(p => !p.form_template_ids || p.form_template_ids.length === 0 || p.form_template_ids.includes(selectedFormId))
    }
    if (selectedCategoryId) {
      list = list.filter(p => {
        const assigned = productCategoriesMap[p.id] || []
        return assigned.includes(selectedCategoryId)
      })
    }
    return list
  }, [localProducts, selectedFormId, selectedCategoryId, productCategoriesMap])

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
        
        const updated = newIds.map(id => ordered.find(p => p.id === id)!).filter(Boolean as any)
        
        preserveScrollAndUpdate(() => {
          setStagedPositionsMap(newMap)
          setLocalProducts(updated)
        })
        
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
        
        preserveScrollAndUpdate(() => {
          setLocalProducts(updated)
        })
      }

      if (!selectedFormId) {
        router.refresh()
        toast.success('Posición actualizada')
      }
    } catch (_err) {
      console.error('Error updating order_index', _err)
      toast.error(_err instanceof Error ? _err.message : 'Error actualizando posición')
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

    preserveScrollAndUpdate(() => {
      setStagedPositionsMap(newMap)
      setLocalProducts(ordered)
    })
    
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
    } catch (_err) {
      console.error('Error saving positions', _err)
      toast.error(_err instanceof Error ? _err.message : 'Error guardando posiciones')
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

  const openVariantsPanel = (product: Product) => {
    setProductForVariants(product)
  }



  return (
    <>
      {/* Bulk selection toolbar */}
      {selectedIds.length > 0 && (
        <div className="mb-4 flex items-center justify-between">
          <div className="text-sm">{selectedIds.length} seleccionado(s)</div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setSelectedIds([])}>
              Deseleccionar todo
            </Button>
            <select value={assignCategoryId ?? ''} onChange={(e) => setAssignCategoryId(e.target.value || null)} className="border rounded px-2 py-1 text-sm">
              <option value="">Seleccionar categoría...</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <Button size="sm" onClick={async () => {
              if (!assignCategoryId) return
              try {
                const pairs = selectedIds.map(id => ({ product_id: id, category_id: assignCategoryId }))
                const res = await fetch('/api/product-categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pairs }) })
                const json = await res.json()
                if (!res.ok) throw new Error(json?.error || 'Error assigning categories')
                // reload mapping so filters reflect new assignments
                await loadProductCategoriesMap()
                setSelectedIds([])
                setAssignCategoryId(null)
                router.refresh()
              } catch (_e) {
                console.error('Error assigning categories', _e)
                toast.error(_e instanceof Error ? _e.message : 'Error asignando categoría')
              }
            }}>Asignar categoría</Button>
          </div>
        </div>
      )}
      {/* Filter by form + Toggle View Mode */}
      {/* Category filter removed from top; replaced with dropdown next to Formulario select below */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div>
            <DropdownMenu open={formDropdownOpen} onOpenChange={setFormDropdownOpen}>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline" className="flex items-center gap-2">
                  {selectedFormId ? (formsMap[selectedFormId] || 'Formulario') : 'Formulario'}
                  {formDropdownOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => setSelectedFormId(null)}>Todos</DropdownMenuItem>
                {formsList.map(f => (
                  <DropdownMenuItem key={f.id} onClick={() => setSelectedFormId(s => s === f.id ? null : f.id)}>{f.name}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {/* Categories dropdown next to the form selector */}
          <div className="ml-2">
            <DropdownMenu open={categoryDropdownOpen} onOpenChange={setCategoryDropdownOpen}>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline" className="flex items-center gap-2">
                  {selectedCategoryId ? (categories.find(c => c.id === selectedCategoryId)?.name || 'Categorías') : 'Categorías'}
                  {categoryDropdownOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <div className="p-3 max-h-64 w-56 overflow-auto">
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      className={`px-3 py-1 rounded-full text-sm w-full text-left ${selectedCategoryId === null ? 'bg-primary text-white' : 'bg-muted/20'}`}
                      onClick={() => { setSelectedCategoryId(null); setCategoryDropdownOpen(false) }}
                    >
                      Todas
                    </button>

                    {categories.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={`px-3 py-1 rounded-full text-sm w-full text-left ${selectedCategoryId === c.id ? 'bg-primary text-white' : 'bg-muted/20'}`}
                        onClick={() => { setSelectedCategoryId(s => s === c.id ? null : c.id); setCategoryDropdownOpen(false) }}
                      >
                        {c.name}
                      </button>
                    ))}

                    <div className="pt-2 border-t">
                      <DropdownMenuItem onClick={() => { setModalOpen(true); setCategoryDropdownOpen(false) }}>Gestionar categorías</DropdownMenuItem>
                    </div>
                  </div>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {hasStagedChanges && (
            <div className="hidden md:inline-flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={cancelStagedChanges} disabled={savingPositions}>
                Cancelar cambios
              </Button>
              <Button size="sm" onClick={savePositions} disabled={savingPositions}>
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

      {/* Categories management modal */}
      <CategoryManager
        open={modalOpen}
        onOpenChange={(o) => setModalOpen(o)}
        categories={categories}
        setCategories={setCategories}
        loadProductCategoriesMap={loadProductCategoriesMap}
        businessId={businessId}
      />

      {/* Grid View */}
      {viewMode === 'grid' && (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd} autoScroll={false}>
        <SortableContext items={localProducts.map(p => p.id)}>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {paginatedProducts.map((product) => (
            <SortableProduct key={product.id} id={product.id}>
              <Card className="overflow-hidden hover:shadow-lg transition-shadow cursor-grab active:cursor-grabbing relative">
            <CardHeader className="p-0">
              {product.image_urls?.[0] ? (
                <div className="relative h-48 w-full bg-slate-100 overflow-hidden">
                  <Checkbox className="absolute top-2 left-2 z-20" checked={selectedIds.includes(product.id)} onCheckedChange={(checked) => {
                    if (checked) setSelectedIds(s => Array.from(new Set([...s, product.id])))
                    else setSelectedIds(s => s.filter(id => id !== product.id))
                  }} onMouseDown={(e)=>e.preventDefault()} />
                  <Image
                    src={resolveProductImageUrl(product.image_urls[0] ?? '')}
                    alt={product.name}
                    className="w-full h-full object-cover"
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                  />
                </div>
              ) : (
                <div className="relative h-48 w-full bg-slate-100 flex items-center justify-center">
                  <Checkbox className="absolute top-2 left-2 z-20" checked={selectedIds.includes(product.id)} onCheckedChange={(checked) => {
                    if (checked) setSelectedIds(s => Array.from(new Set([...s, product.id])))
                    else setSelectedIds(s => s.filter(id => id !== product.id))
                  }} onMouseDown={(e)=>e.preventDefault()} />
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
                      <GripVertical onMouseDown={(e) => e.preventDefault()} className="h-4 w-4 text-slate-400" />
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
                    <DropdownMenuItem onClick={() => openVariantsPanel(product)}>
                      Gestionar variantes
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

              <Button className="w-full mt-3" variant="secondary" type="button" onClick={() => openVariantsPanel(product)}>
                Gestionar variantes
              </Button>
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
        <DndContext sensors={sensors} onDragEnd={handleDragEnd} autoScroll={false}>
        <SortableContext items={localProducts.map(p => p.id)}>
          <div className="space-y-4">
            {paginatedProducts.map((product) => (
              <SortableProduct key={product.id} id={product.id}>
                <Card className="hover:shadow-lg transition-shadow cursor-grab active:cursor-grabbing">
              <div className="flex relative">
                    <Checkbox className="absolute top-2 left-2 z-20" checked={selectedIds.includes(product.id)} onCheckedChange={(checked) => {
                      if (checked) setSelectedIds(s => Array.from(new Set([...s, product.id])))
                      else setSelectedIds(s => s.filter(id => id !== product.id))
                    }} onMouseDown={(e)=>e.preventDefault()} />
                {product.image_urls?.[0] ? (
                  <div className="h-32 w-32 shrink-0 bg-slate-100 overflow-hidden">
                    <Image
                      src={resolveProductImageUrl(product.image_urls[0] ?? '')}
                      alt={product.name}
                      width={128}
                      height={128}
                      unoptimized
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="h-32 w-32 shrink-0 bg-slate-100 flex items-center justify-center">
                    <Package className="h-8 w-8 text-slate-400" />
                  </div>
                )}
                
                <div className="flex-1 p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-lg flex items-center gap-2">
                            {product.name}
                            <GripVertical onMouseDown={(e) => e.preventDefault()} className="h-4 w-4 text-slate-400" />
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
                        <DropdownMenuItem onClick={() => openVariantsPanel(product)}>
                          Gestionar variantes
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

                  <Button className="mt-3" variant="secondary" type="button" onClick={() => openVariantsPanel(product)}>
                    Gestionar variantes
                  </Button>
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
          onSaved={async () => { await loadProductCategoriesMap() }}
      />

      <ProductVariantsSidePanel
        open={!!productForVariants}
        onOpenChange={(open) => {
          if (!open) setProductForVariants(null)
        }}
        businessId={businessId}
        productId={productForVariants?.id || null}
        productName={productForVariants?.name || 'Producto'}
      />
    </>
  )
}
