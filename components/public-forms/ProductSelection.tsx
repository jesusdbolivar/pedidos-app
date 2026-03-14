'use client'

// PASO 6 — UX robusta de variantes en grid/list
// Depende de: hooks/useInfiniteProducts.ts
// Es importado por: components/public-forms/PublicOrderForm.tsx

import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import type { Product } from '@/types/database'
import { Package, Search, X, Plus, Minus, Maximize, Loader2, List, LayoutGrid } from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { useInfiniteProducts } from '@/hooks/useInfiniteProducts'
import { Button } from '@/components/ui/button'
import { LazyImage } from '../ui/LazyImage'
import { motion, AnimatePresence } from 'framer-motion'
import { resolveProductImageUrl } from '@/lib/storage-utils'

interface ProductSelectionProps {
  // instead of receiving an array, we fetch them lazily using a custom hook
  businessId: string
  formTemplateId: string
  selectedProducts: Record<string, number>
  setSelectedProducts: (products: Record<string, number>) => void
  formType: 'normal' | 'wholesale'
  wholesaleMinQuantity?: number | null
  totalQuantity?: number
  // optional callback so parent can be aware of product data (for totals / submission)
  onProductsChange?: (products: Product[]) => void
  initialViewMode?: 'grid' | 'list' | 'custom'
}

export function ProductSelection({
  businessId,
  formTemplateId,
  selectedProducts,
  setSelectedProducts,
  formType,
  wholesaleMinQuantity,
  totalQuantity = 0,
  onProductsChange,
  initialViewMode,
}: ProductSelectionProps) {
  const [search, setSearch] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false)
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null)
  const [initialLoading, setInitialLoading] = useState(true)
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false)
  const [showOnlyImage, setShowOnlyImage] = useState(false)
  const [variantSelectorProduct, setVariantSelectorProduct] = useState<Product | null>(null)

  const [localResults, setLocalResults] = useState<Product[] | null>(null)
  const productsRef = useRef<Product[] | null>(null)
  const selectedCategoryRef = useRef<string | null>(null)
  const [waitingServer, setWaitingServer] = useState(false)
  const [initialProductsCount, setInitialProductsCount] = useState<number | null>(null)
  const [totalProducts, setTotalProducts] = useState<number | 0>(0)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(initialViewMode === 'custom' ? 'grid' : (initialViewMode ?? 'grid'))
  const isInitialMount = useRef(true)
  const categoryChangeInProgress = useRef(false)
  const prevSelectedCategory = useRef<string | null>(null)

  useEffect(() => {
    if (initialViewMode && initialViewMode !== 'custom') setViewMode(initialViewMode)
  }, [initialViewMode])
  // hook for infinite loading

  // categories for filter
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)

  // hook for infinite loading (depends on selectedCategory)
  const {
    products,
    hasMore,
    loading,
    init,
    loadMore,
    search: doSearch,
    total,
    categoryTotals,
  } = useInfiniteProducts({ businessId, formTemplateId, categoryId: selectedCategory })

  // Smart refetch when selectedCategory changes: check if we can filter locally or need server
  useEffect(() => {
    // Skip on initial mount - let the init useEffect handle first load
    if (isInitialMount.current) {
      prevSelectedCategory.current = selectedCategory
      return
    }

    // Only execute if category actually changed
    if (prevSelectedCategory.current === selectedCategory) {
      return
    }

    // Update prev value
    prevSelectedCategory.current = selectedCategory

    // Prevent concurrent executions
    if (categoryChangeInProgress.current) {
      return
    }

    categoryChangeInProgress.current = true

    // Use setTimeout to allow React to batch updates and avoid loops
    const timer = setTimeout(() => {
      if (!categoryTotals) {
        // categoryTotals not loaded yet, fetch from server
        init()
        categoryChangeInProgress.current = false
        return
      }

      // Deselecting category (back to "all")
      if (!selectedCategory) {
        // If all products are loaded, just clear local filter
        if (total === products.length) {
          setLocalResults(null)
        } else {
          // Need to fetch all from server
          init()
        }
        categoryChangeInProgress.current = false
        return
      }

      // Category selected: check if we can filter locally
      const categoryKey = selectedCategory
      const totalInCategory = categoryTotals[categoryKey] || 0
      const loadedInCategory = (productsRef.current || []).filter(p => 
        p.category_ids && p.category_ids.includes(selectedCategory)
      ).length

      if (loadedInCategory >= totalInCategory) {
        // All products for this category are already in memory, filter locally
        const filtered = (productsRef.current || []).filter(p => 
          p.category_ids && p.category_ids.includes(selectedCategory)
        )
        setLocalResults(filtered)
      } else {
        // Need to fetch from server
        setLocalResults(null)
        init()
      }
      
      categoryChangeInProgress.current = false
    }, 0)

    return () => {
      clearTimeout(timer)
      categoryChangeInProgress.current = false
    }
  }, [selectedCategory, categoryTotals, init, products.length, total])

  // fetch categories for this business
  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        const res = await fetch(`/api/categories?business_id=${encodeURIComponent(businessId)}&form_template_id=${encodeURIComponent(formTemplateId)}`)
        if (!res.ok) throw new Error('Error fetching categories')
        const json = await res.json()
        if (mounted) setCategories(json.categories || [])
      } catch (_err) {
        console.error('Error loading categories', _err)
      }
    })()
    return () => { mounted = false }
  }, [businessId, formTemplateId])

  const sentinelRef = useRef<HTMLDivElement>(null)

  // keep a ref of current products so debounced function reads latest
  useEffect(() => {
    productsRef.current = products
  }, [products])

  // keep a ref of selectedCategory for debounced search
  useEffect(() => {
    selectedCategoryRef.current = selectedCategory
  }, [selectedCategory])

  // capture and log the initial totals once (do not log on subsequent searches)
  useEffect(() => {
    if (!loading && products && products.length > 0 && initialProductsCount === null) {
      const totalProducts = typeof total === 'number' ? total : products.length
      setInitialProductsCount(products.length)
      setTotalProducts(totalProducts)
    }
  }, [loading, products, total, initialProductsCount])

  const displayedProducts = localResults ?? products

  // debounce helper
  function debounce<T extends (...args: any[]) => void>(fn: T, ms: number) {
    let timer: ReturnType<typeof setTimeout> | null = null
    const wrapped: any = (...args: Parameters<T>) => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = null
        fn(...args)
      }, ms)
    }
    wrapped.cancel = () => {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
    }
    return wrapped
  }

  // initialize on mount
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false
      doSearch('')
    }
  }, [doSearch])

  // hide the initial loading indicator when the hook finishes loading
  useEffect(() => {
    if (!loading) setInitialLoading(false)
  }, [loading])

  // replace observer with window scroll detection to avoid repeated triggers
  useEffect(() => {
    let ticking = false
    const handleScroll = () => {
      if (loading || !hasMore) return
      const currentDisplayed = localResults ?? products
      if (!currentDisplayed || currentDisplayed.length === 0) return // wait until initial results
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(() => {
        const scrollY = window.scrollY
        const bottom = document.body.offsetHeight - window.innerHeight
        if (scrollY >= bottom - 100) {
          loadMore()
        }
        ticking = false
      })
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [hasMore, loading, loadMore, localResults, products])

  const handleSearchChange = (value: string) => {
    const trimmed = value.trim()
    setSearch(value)

    // Helper function to filter products by search term and optionally by category
    const filterProducts = (list: Product[], searchTerm: string) => {
      const q = searchTerm.toLowerCase()
      return list.filter((p) => {
        const matchesName = p.name.toLowerCase().includes(q)
        const matchesCategory = !selectedCategory || (p.category_ids && p.category_ids.includes(selectedCategory))
        return matchesName && matchesCategory
      })
    }

    // if we've already loaded all products, perform a purely local filter
    if (!(totalProducts != products.length)) {
      if ((debouncedSearch as any)?.cancel) (debouncedSearch as any).cancel()
      const list = productsRef.current || []
      const matches = filterProducts(list, trimmed)
      setLocalResults(matches)
      setWaitingServer(false)
      return
    }
    // whenever the user clears the field we want to reload the *entire*
    // product list, even if we've already fetched all pages or we're
    // currently viewing search results.  Calling `doSearch(term)` resets the hook
    // state and triggers a fresh request.
    if (trimmed === '') {
      if ((debouncedSearch as any)?.cancel) 
      (debouncedSearch as any).cancel()
      setWaitingServer(true)
      doSearch('')
      return
    }

    

    // otherwise debounce the search term and let the logic in `debouncedSearch`
    // handle the network request.
    debouncedSearch(value)
  }

  const debouncedSearch = useRef(
    debounce((term: string) => {
      const trimmed = term.trim()
      if (trimmed === '') {
        // user erased the input; reinitialize list fully regardless of
        // whether we previously fetched all pages.
        setLocalResults(null)
        setWaitingServer(true)
        doSearch('')
        return
      }

      const list = productsRef.current || []
      const q = trimmed.toLowerCase()
      const activeCategoryId = selectedCategoryRef.current
      
      // Filter by name and optionally by category
      const matches = list.filter((p) => {
        const matchesName = p.name.toLowerCase().includes(q)
        const matchesCategory = !activeCategoryId || (p.category_ids && p.category_ids.includes(activeCategoryId))
        return matchesName && matchesCategory
      })
      
      if (matches.length > 0) {
        // show local matches immediately so the user gets instant feedback
        setLocalResults(matches)
      } else {
        // no local matches
        if (hasMore) {
          // we may have more on the server, clear local results and query
          setLocalResults(null)
        } else {
          // we've loaded everything and there are no matches
          setLocalResults([])
        }
      }

      // only query server if there may be more products to fetch
      if (hasMore) {
        setWaitingServer(true)
        doSearch(term)
      } else {
        setWaitingServer(false)
      }
    }, 400)
  ).current

  // when a server search completes, replace localResults with server results
  useEffect(() => {
    if (!loading && waitingServer) {
      setLocalResults(null)
      setWaitingServer(false)
    }
  }, [loading, waitingServer])

  // notify parent of current product list so it can compute totals / lookup prices
  // Only notify when we actually have products to avoid clearing parent's cache
  useEffect(() => {
    if (onProductsChange && products && products.length > 0) {
      onProductsChange(products)
    }
  }, [products, onProductsChange])

  // reset expanded state when dialog closes
  useEffect(() => {
    if (!isPreviewOpen) {
      setIsDescriptionExpanded(false)
      setShowOnlyImage(false)
    }
  }, [isPreviewOpen])

  const getProductById = (productId: string) => {
    return productsRef?.current?.find(p => p.id === productId) || localResults?.find(p => p.id === productId)
  }

  const hasProductVariants = (productId: string) => {
    const product = getProductById(productId)
    return ((product as any)?.variants?.length || 0) > 0
  }

  const getProductTotalQuantity = (productId: string) => {
    return Object.entries(selectedProducts)
      .filter(([key]) => key === productId || key.startsWith(productId + '::'))
      .reduce((acc, [_, q]) => acc + q, 0)
  }

  const handleQuantityChange = (productId: string, value: string, variantId: string = 'base') => {
    const product = getProductById(productId)
    if (product && (product as any).variants?.length > 0 && variantId === 'base') {
      setVariantSelectorProduct(product)
      return
    }

    const quantity = parseInt(value) || 0
    setSelectedProducts({
      ...selectedProducts,
      [`${productId}::${variantId}`]: Math.max(0, quantity),
    })
  }

  const incrementQuantity = (productId: string, variantId: string = 'base') => {
    const product = getProductById(productId)
    // If product has variants, open modal and don't increment direct
    if (product && (product as any).variants?.length > 0 && variantId === 'base') {
      setVariantSelectorProduct(product)
      return
    }
    
    const key = `${productId}::${variantId}`
    const current = selectedProducts[key] || 0
    setSelectedProducts({
      ...selectedProducts,
      [key]: current + 1,
    })
  }

  const decrementQuantity = (productId: string, variantId: string = 'base') => {
    const product = getProductById(productId)
    
    if (product && (product as any).variants?.length > 0 && variantId === 'base') {
      setVariantSelectorProduct(product)
      return
    }

    const key = `${productId}::${variantId}`
    const current = selectedProducts[key] || 0
    setSelectedProducts({
      ...selectedProducts,
      [key]: Math.max(0, current - 1),
    })
  }

  const incrementVariantQuantity = (productId: string, variantId: string) => {
    const key = `${productId}::${variantId}`
    const current = selectedProducts[key] || 0
    setSelectedProducts({
      ...selectedProducts,
      [key]: current + 1,
    })
  }

  const decrementVariantQuantity = (productId: string, variantId: string) => {
    const key = `${productId}::${variantId}`
    const current = selectedProducts[key] || 0
    setSelectedProducts({
      ...selectedProducts,
      [key]: Math.max(0, current - 1),
    })
  }


  return (
    <div className="text-card-foreground lg:max-w-screen-xl lg:mx-auto lg:px-6">
      {/* ── Toolbar unificado ── */}
      <div className="sticky top-0 z-50 bg-background/80 backdrop-blur-md backdrop-saturate-150 -mx-4 px-4 lg:mx-0 lg:px-6 shadow-sm">
        <div className="pt-4 pb-3">
          {/* Fila principal: búsqueda, vista y categorías */}
          <div className="flex items-center gap-2 mb-3">
            {/* Búsqueda */}
            <button
              type="button"
              className={`p-2 rounded-full transition-colors shrink-0 ${
                showSearch ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted/40'
              }`}
              title={showSearch ? 'Cerrar búsqueda' : 'Buscar productos'}
              aria-label={showSearch ? 'Cerrar búsqueda' : 'Buscar productos'}
              onClick={() => {
                setShowSearch((s) => {
                  const next = !s
                  if (!next) {
                    setSearch('')
                    setLocalResults(null)
                    if ((totalProducts != products.length)) {
                      setWaitingServer(true)
                      doSearch('')
                    }
                  }
                  return next
                })
              }}
            >
              {showSearch ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </button>

            {/* Cambio de vista */}
            {initialViewMode !== 'custom' && (
              <button
                type="button"
                className={`p-2 rounded-full transition-colors shrink-0 ${
                  viewMode === 'list' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted/40'
                }`}
                title={viewMode === 'grid' ? 'Cambiar a lista' : 'Cambiar a cuadrícula'}
                aria-label={viewMode === 'grid' ? 'Cambiar a lista' : 'Cambiar a cuadrícula'}
                onClick={() => setViewMode((m) => (m === 'grid' ? 'list' : 'grid'))}
              >
                {viewMode === 'grid' ? <List className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
              </button>
            )}

            {/* Badge Por Mayor */}
            {formType === 'wholesale' && (
              <Badge variant="secondary" className="text-xs shrink-0">Por Mayor</Badge>
            )}

            {/* Categorías */}
            {categories.length > 0 && (
              <div className="flex-1 overflow-x-auto scrollbar-hide">
                <div className="flex gap-2 whitespace-nowrap">
                  <button
                    type="button"
                    className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-all shrink-0 ${
                      selectedCategory === null
                        ? 'bg-foreground text-background shadow-sm'
                        : 'bg-muted/40 text-foreground/80 hover:bg-muted/60 hover:text-foreground'
                    }`}
                    onClick={() => setSelectedCategory(null)}
                  >
                    Todos
                  </button>
                  {categories.map((category) => (
                    <button
                      key={category.id}
                      type="button"
                      className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-all shrink-0 ${
                        selectedCategory === category.id
                          ? 'bg-foreground text-background shadow-sm'
                          : 'bg-muted/40 text-foreground/80 hover:bg-muted/60 hover:text-foreground'
                      }`}
                      onClick={() => setSelectedCategory(category.id)}
                    >
                      {category.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Barra de búsqueda */}
          <AnimatePresence>
            {showSearch && (
              <motion.div
                key="search-bar"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ opacity: { duration: 0.2 }, height: { duration: 0.2 } }}
                className="mb-3 relative overflow-hidden"
              >
                <Input
                  placeholder="Buscar producto por nombre..."
                  value={search}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  className="bg-muted/30 border-0 focus-visible:ring-1 focus-visible:ring-primary/30"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Borrar búsqueda"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-muted/40"
                    onClick={() => handleSearchChange('')}
                  >
                    <X className="h-4 w-4 text-muted-foreground" />
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {/* Línea separadora sutil */}
        <div className="h-px bg-border/50" />
      </div>

      <div className="px-4 pt-4 lg:px-0">
        {displayedProducts.length === 0 && search && !loading && (
          <div className="py-12 text-center text-muted-foreground">
          <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No se encontraron productos que coincidan con &quot;{search}&quot;</p>
          </div>
        )}

        {viewMode === 'grid' ? (
          <div className="flex flex-wrap gap-3 lg:grid lg:grid-cols-3 xl:grid-cols-4 lg:gap-5">
            <AnimatePresence mode="popLayout">
              {displayedProducts.map((product) => {
                const price = formType === 'wholesale' ? product.price_wholesale : product.price_normal
                const quantity = getProductTotalQuantity(product.id)
                const hasVariants = hasProductVariants(product.id)

                return (
                  <motion.div
                    key={product.id}
                    layout
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{
                      layout: { type: 'spring', stiffness: 300, damping: 30 },
                      opacity: { duration: 0.3 },
                      scale: { duration: 0.3 }
                    }}
                    className={`border rounded-lg p-3 bg-white w-[calc(50%-0.375rem)] sm:w-[calc(50%-0.375rem)] lg:w-auto ${
                      quantity > 0 ? 'border-primary bg-primary/5 shadow-md' : 'border-border'
                    }`}
                    >
                  {product.image_urls?.[0] && (
                    <div className="cursor-pointer relative" onClick={() => { setPreviewProduct(product); setIsPreviewOpen(true) }}>
                      <LazyImage
                        src={resolveProductImageUrl(product.image_urls[0])}
                        alt={product.name}
                        className="w-full h-28 md:h-40 object-cover rounded-lg mb-3"
                        placeholder={<div className="w-full h-28 md:h-40 bg-muted/30 rounded-lg mb-3" />}
                      />

                      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-black/60 text-white text-[11px] md:text-sm px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Maximize className="h-3 w-3" />
                        <span className="whitespace-nowrap">Toca para ampliar</span>
                      </div>
                    </div>
                  )}
                  <div className="space-y-2">
                    <h3 className="font-semibold text-sm md:text-lg truncate">{product.name}</h3>
                    {product.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {product.description}
                      </p>
                    )}
                    <div className="w-full">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-center">
                        <div className="mb-2 text-center sm:text-left sm:mb-0 lg:text-center lg:mb-2">
                          <p className="text-xl md:text-2xl font-bold text-primary">
                            ${price?.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) || '0'}
                          </p>
                        </div>

                        <div className="flex items-center w-full sm:w-auto mt-2 sm:mt-0">
                          {hasVariants ? (
                            <Button
                              type="button" 
                              variant={quantity > 0 ? "default" : "outline"} 
                              className={`w-full sm:w-auto h-9 ${quantity > 0 ? 'bg-primary/90' : ''}`}
                              onClick={() => setVariantSelectorProduct(product)}
                            >
                              Seleccionar variante {quantity > 0 && `(${quantity})`}
                            </Button>
                          ) : (
                            <div className="w-full sm:w-[110px]">
                              {quantity === 0 ? (
                                <Button 
                                  type="button" 
                                  variant="outline" 
                                  className="w-full h-9 border-primary/20 text-primary hover:bg-primary/10"
                                  onClick={() => incrementQuantity(product.id)}
                                >
                                  <Plus className="h-4 w-4 mr-1" /> Agregar
                                </Button>
                              ) : (
                                <div className="flex items-center justify-between bg-primary/5 border border-primary/20 rounded-md h-9 px-1">
                                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 rounded-sm hover:bg-background hover:text-primary" onClick={() => decrementQuantity(product.id)} aria-label={`Disminuir ${product.name}`}>
                                    <Minus className="h-4 w-4" />
                                  </Button>
                                  <Input
                                    type="number"
                                    min="0"
                                    value={quantity || ''}
                                    onChange={(e) => handleQuantityChange(product.id, e.target.value)}
                                    className="w-10 h-7 text-center border-0 bg-transparent rounded-none focus:outline-none focus:ring-0 px-0 font-medium text-primary shadow-none"
                                    aria-label={`Cantidad`}
                                  />
                                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 rounded-sm hover:bg-background hover:text-primary" onClick={() => incrementQuantity(product.id)} aria-label={`Aumentar ${product.name}`}>
                                    <Plus className="h-4 w-4" />
                                  </Button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                        {hasVariants && (
                          <p className="text-xs text-muted-foreground mt-2 text-center">Este producto requiere seleccionar variante</p>
                        )}
                      </div>
                    </div>
                  </div>
                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>
        ) : (
          <div className="flex flex-wrap gap-3 lg:grid lg:grid-cols-3 xl:grid-cols-4 lg:gap-5">
            <AnimatePresence mode="popLayout">
              {displayedProducts.map((product) => {
              const price = formType === 'wholesale' ? product.price_wholesale : product.price_normal
              const quantity = getProductTotalQuantity(product.id)
              const hasVariants = hasProductVariants(product.id)

              return (
                <motion.div
                    key={product.id}
                    layout
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{
                      layout: { type: 'spring', stiffness: 300, damping: 30 },
                      opacity: { duration: 0.3 },
                      scale: { duration: 0.3 }
                    }}
                    className={`relative rounded-lg overflow-hidden w-full sm:w-[calc(50%-0.375rem)] lg:w-auto ${
                      quantity > 0 ? 'ring-2 ring-primary shadow-md' : ''
                    }`}
                    >
                  {product.image_urls?.[0] ? (
                    <div className="relative cursor-pointer" onClick={() => { setPreviewProduct(product); setIsPreviewOpen(true) }}>
                      <LazyImage
                        src={resolveProductImageUrl(product.image_urls[0])}
                        alt={product.name}
                        className="w-full h-40 md:h-56 object-cover"
                        placeholder={<div className="w-full h-40 md:h-56 bg-muted/30" />}
                      />

                      {/* degradado negro de abajo hacia arriba */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70  to-transparent pointer-events-none" />

                      {/* contenido superpuesto (nombre, precio y controles) */}
                      <div className="absolute bottom-0 left-0 right-0 p-3 text-white">
                        <div className="flex items-end justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <h3 className="text-base md:text-xl truncate">{product.name}</h3>
                          </div>

                          <div className="flex-shrink-0 flex flex-col items-end gap-1" onClick={(e) => e.stopPropagation()}>
                            {hasVariants ? (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setVariantSelectorProduct(product) }}
                                className={`px-2 py-1 text-xs border rounded-md transition-colors ${quantity > 0 ? 'bg-primary text-primary-foreground border-primary' : 'bg-black/40 border-white/30 text-white'}`}
                              >
                                Seleccionar variante
                              </button>
                            ) : (
                              <div className="min-w-[80px]">
                                {quantity === 0 ? (
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); incrementQuantity(product.id) }}
                                    className="w-full px-2 py-1 text-xs bg-black/40 border border-white/30 rounded-md text-white flex items-center justify-center gap-1 hover:bg-black/60"
                                  >
                                    <Plus className="h-3 w-3" /> Agregar
                                  </button>
                                ) : (
                                  <div className="inline-flex items-center w-full justify-between gap-0.5 bg-black/50 border border-white/20 rounded-md p-1 backdrop-blur-sm">
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); decrementQuantity(product.id) }}
                                      className="p-1 bg-transparent rounded-sm text-white flex items-center justify-center hover:bg-white/20"
                                    >
                                      <Minus className="h-3 w-3" />
                                    </button>
                                    <input
                                      type="number"
                                      min="0"
                                      value={quantity || ''}
                                      onChange={(e) => handleQuantityChange(product.id, e.target.value)}
                                      onClick={(e) => e.stopPropagation()}
                                      className="w-6 text-center bg-transparent text-white text-sm border-0 outline-none p-0 font-medium"
                                    />
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); incrementQuantity(product.id) }}
                                      className="p-1 bg-transparent rounded-sm text-white flex items-center justify-center hover:bg-white/20"
                                    >
                                      <Plus className="h-3 w-3" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                            <div className="text-xl md:text-2xl font-semibold">${price?.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) || '0'}</div>
                            {hasVariants && <div className="text-xs text-white/80">Cantidad: {quantity}</div>}
                          </div>
                        </div>
                      </div>
                      {/* subtle enlarge icon */}
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setPreviewProduct(product); setIsPreviewOpen(true) }}
                        className="absolute top-3 right-3 bg-black/30 rounded-full p-1"
                        aria-label={`Ampliar ${product.name}`}
                      >
                        <Maximize className="h-4 w-4 text-white/80" />
                      </button>
                    </div>
                  ) : (
                    // fallback cuando no hay imagen: mantener layout simple
                    <div className="p-3 border border-border rounded-lg">
                      <h3 className="font-semibold">{product.name}</h3>
                      {product.description && <p className="text-sm text-muted-foreground">{product.description}</p>}
                      <div className="mt-2 text-xl font-bold">${price?.toLocaleString('es-CO') || '0'}</div>
                      {hasVariants ? (
                        <Button
                          type="button" 
                          variant={quantity > 0 ? "default" : "outline"} 
                          className="w-full mt-3 h-9"
                          onClick={() => setVariantSelectorProduct(product)}
                        >
                          Seleccionar variante {quantity > 0 && `(${quantity})`}
                        </Button>
                      ) : (
                        <div className="mt-3">
                          {quantity === 0 ? (
                            <Button 
                              type="button" 
                              variant="outline" 
                              className="w-full h-9 border-primary/20 text-primary hover:bg-primary/10"
                              onClick={() => incrementQuantity(product.id)}
                            >
                              <Plus className="h-4 w-4 mr-1" /> Agregar
                            </Button>
                          ) : (
                            <div className="flex items-center justify-between w-full bg-primary/5 border border-primary/20 rounded-md h-9 px-1">
                              <Button variant="ghost" size="sm" className="h-7 w-7 p-0 rounded-sm hover:bg-background hover:text-primary" onClick={() => decrementQuantity(product.id)}>
                                <Minus className="h-4 w-4" />
                              </Button>
                              <Input
                                type="number"
                                min="0"
                                value={quantity || ''}
                                onChange={(e) => handleQuantityChange(product.id, e.target.value)}
                                className="w-12 h-7 text-center border-0 bg-transparent rounded-none focus:outline-none focus:ring-0 px-0 font-medium text-primary shadow-none"
                              />
                              <Button variant="ghost" size="sm" className="h-7 w-7 p-0 rounded-sm hover:bg-background hover:text-primary" onClick={() => incrementQuantity(product.id)}>
                                <Plus className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              )
            })}
            </AnimatePresence>
          </div>
        )}
        {/* sentinel div (kept for layout but nouantitr observed) */}
        <div ref={sentinelRef} className="h-1" />

        {(initialLoading && displayedProducts.length === 0) || (loading) ? (
          <div className="py-4 text-center text-sm text-muted-foreground">
            <Loader2 className="mx-auto h-6 w-6 animate-spin" />
          </div>
        ) : null}
        {!hasMore && displayedProducts.length > 0 && (totalProducts == products.length) && (
          <div className="py-4 text-center text-sm text-muted-foreground">No hay más productos</div>
        )}

        {formType === 'wholesale' && wholesaleMinQuantity && (
          <div className="mt-6 bg-muted/50 p-4 rounded-lg border">
            <p className="text-sm font-medium">
              Pedido mínimo: {wholesaleMinQuantity} productos
              {totalQuantity < wholesaleMinQuantity ? (
                <span className="text-red-500 block mt-1">
                  Te faltan {wholesaleMinQuantity - totalQuantity} productos
                </span>
              ) : (
                <span className="text-green-500 block mt-1">
                  ✓ Pedido mínimo cumplido
                </span>
              )}
            </p>
          </div>
        )}
        <Dialog open={isPreviewOpen} onOpenChange={(open) => { setIsPreviewOpen(open); if (!open) setPreviewProduct(null) }}>
          <DialogContent className="max-w-3xl p-0">
            <div>
              <DialogHeader className="sr-only">
                <DialogTitle>{previewProduct?.name}</DialogTitle>
                <DialogDescription>{previewProduct?.description || ''}</DialogDescription>
              </DialogHeader>

              <div className="relative w-full h-[70vh] md:h-[60vh] rounded-md overflow-hidden">
                {previewProduct?.image_urls?.[0] ? (
                  <LazyImage
                    src={resolveProductImageUrl(previewProduct.image_urls[0])}
                    alt={previewProduct.name}
                    className="w-full h-full object-cover"
                    placeholder={<div className="w-full h-full bg-muted/30" />}
                  />
                ) : (
                  <div className="w-full h-full bg-muted/20 flex items-center justify-center">
                    <span className="text-sm text-muted-foreground">Sin imagen</span>
                  </div>
                )}

                {/* degradado y contenido superpuesto */}
                {!showOnlyImage && (
                  <>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/60 to-transparent pointer-events-none" />

                    <div className="absolute left-0 bottom-0 p-6 w-full text-white pointer-events-auto">
                  <h2 className="text-2xl md:text-3xl font-bold leading-tight break-words">{previewProduct?.name}</h2>
                  <div className="text-lg font-semibold mt-1">
                    ${((formType === 'wholesale' ? previewProduct?.price_wholesale : previewProduct?.price_normal) ?? 0).toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                  </div>
                  <div>
                    <p className={`mt-3 text-sm text-white/90 whitespace-pre-line break-words ${isDescriptionExpanded ? '' : 'line-clamp-4'}`}>
                      {previewProduct?.description || 'Sin descripción'}
                    </p>

                    {previewProduct?.description && previewProduct.description.length > 150 && (
                      <button
                        type="button"
                        className="mt-2 text-sm font-medium text-white/90 underline underline-offset-2"
                        onClick={(e) => { e.stopPropagation(); setIsDescriptionExpanded((v) => !v) }}
                        aria-expanded={isDescriptionExpanded}
                      >
                        {isDescriptionExpanded ? 'Mostrar menos' : 'Mostrar más'}
                      </button>
                    )}
                  </div>
                </div>
                  </>
                )}

                {/* botón para alternar vista */}
                <button
                  type="button"
                  onClick={() => setShowOnlyImage((v) => !v)}
                  className="absolute top-3 left-3 bg-black/50 hover:bg-black/70 rounded-full p-2 transition-colors"
                  aria-label={showOnlyImage ? 'Mostrar información' : 'Ocultar información'}
                  title={showOnlyImage ? 'Mostrar información' : 'Ocultar información'}
                >
                  {showOnlyImage ? (
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white">
                      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white">
                      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/>
                      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/>
                      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/>
                      <line x1="2" x2="22" y1="2" y2="22"/>
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    
      <Dialog open={!!variantSelectorProduct} onOpenChange={(o) => { if(!o) setVariantSelectorProduct(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Selecciona una variante</DialogTitle>
            <DialogDescription>
              Elige las opciones y cantidades para {variantSelectorProduct?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
            {(variantSelectorProduct
              ? [{ id: 'base', name: variantSelectorProduct.name, description: 'Sin variante', price_override: null }, ...(((variantSelectorProduct as any)?.variants) || [])]
              : []
            ).map((v: any) => {
              const productId = variantSelectorProduct?.id
              if (!productId) return null
              const key = `${productId}::${v.id}`
              const q = selectedProducts[key] || 0
              const isBaseOption = v.id === 'base'
              const displayPrice = isBaseOption
                ? (formType === 'wholesale' ? variantSelectorProduct?.price_wholesale : variantSelectorProduct?.price_normal)
                : (v.price_override !== null ? v.price_override : (formType === 'wholesale' ? variantSelectorProduct?.price_wholesale : variantSelectorProduct?.price_normal))
              
              return (
                <div key={v.id} className="flex items-center justify-between border-b pb-3">
                  <div>
                    <p className="font-semibold">{v.name}</p>
                    <p className="text-sm text-muted-foreground">{v.description || 'Sin variante'}</p>
                    <p className="border text-xs px-2 py-0.5 rounded inline-block mt-1">+${displayPrice?.toLocaleString('es-CO')}</p>
                  </div>
                  <div className="min-w-[100px] flex justify-end">
                    {q === 0 ? (
                      <Button
                        type="button" 
                        variant="outline" 
                        size="sm"
                        className="h-8 w-full border-primary/20 text-primary hover:bg-primary/5 hover:text-primary"
                        onClick={() => incrementVariantQuantity(productId, v.id)}
                      >
                        <Plus className="h-3 w-3 mr-1" /> Agregar
                      </Button>
                    ) : (
                      <div className="flex items-center w-full justify-between bg-primary/5 p-0.5 rounded-md border border-primary/20">
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 rounded-sm hover:bg-background hover:text-primary" onClick={() => decrementVariantQuantity(productId, v.id)}>
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="w-6 text-center text-sm font-semibold text-primary">{q}</span>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 rounded-sm hover:bg-background hover:text-primary" onClick={() => incrementVariantQuantity(productId, v.id)}>
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
