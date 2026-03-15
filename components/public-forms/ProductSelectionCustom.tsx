// PASO 6 (REWRITE) — Componente ProductSelectionCustom (vista pública con tarjetas custom)
// Depende de: types/database.ts, components/ui/LazyImage.tsx, components/public-forms/ProductSelection.tsx
// Es importado por: components/public-forms/PublicOrderForm.tsx (PASO 7)

'use client'

import Image from 'next/image'
import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Product, CustomCardTemplate, CardElement, CardTheme } from '@/types/database'
import { Package, Search, X, Maximize, Loader2, Plus, Minus } from 'lucide-react'
import { useInfiniteProducts } from '@/hooks/useInfiniteProducts'
import { LazyImage } from '../ui/LazyImage'
import { motion, AnimatePresence } from 'framer-motion'
import { resolveProductImageUrl } from '@/lib/storage-utils'

interface ProductSelectionCustomProps {
  businessId: string
  formTemplateId: string
  selectedProducts: Record<string, number>
  setSelectedProducts: (products: Record<string, number>) => void
  formType: 'normal' | 'wholesale'
  wholesaleMinQuantity?: number | null
  totalQuantity?: number
  onProductsChange?: (products: Product[]) => void
  customCardTemplate: CustomCardTemplate
}

function debounce<T extends (...args: any[]) => any>(fn: T, ms: number): T & { cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | null = null
  const debounced = (...args: any[]) => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn(...args), ms)
  }
  debounced.cancel = () => { if (timer) clearTimeout(timer) }
  return debounced as any
}

export function ProductSelectionCustom({
  businessId,
  formTemplateId,
  selectedProducts,
  setSelectedProducts,
  formType,
  wholesaleMinQuantity,
  totalQuantity = 0,
  onProductsChange,
  customCardTemplate,
}: ProductSelectionCustomProps) {
  const [search, setSearch] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false)
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null)
  const [started, setStarted] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false)
  const [showOnlyImage, setShowOnlyImage] = useState(false)
  const [variantSelectorProduct, setVariantSelectorProduct] = useState<Product | null>(null)

  const [localResults, setLocalResults] = useState<Product[] | null>(null)
  const productsRef = useRef<Product[] | null>(null)
  const selectedCategoryRef = useRef<string | null>(null)
  const [waitingServer, setWaitingServer] = useState(false)
  const [totalProducts, setTotalProducts] = useState<number | 0>(0)

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const isInitialMount = useRef(true)
  const categoryChangeInProgress = useRef(false)
  const prevSelectedCategory = useRef<string | null>(null)

  const sentinelRef = useRef<HTMLDivElement>(null)

  const {
    products,
    hasMore,
    loading,
    total,
    categoryTotals,
    init,
    loadMore,
    search: doSearch,
  } = useInfiniteProducts({ businessId, formTemplateId, categoryId: selectedCategory })

  // Categories
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([])

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await fetch(`/api/categories?business_id=${encodeURIComponent(businessId)}&form_template_id=${encodeURIComponent(formTemplateId)}`)
        if (res.ok) {
          const data = await res.json()
          setCategories(data.categories || [])
        }
      } catch { /* ignore */ }
    }
    fetchCategories()
  }, [businessId, formTemplateId])

  useEffect(() => {
    if (!started) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStarted(true)
      init()
    }
  }, [started, init])

  // Smart refetch when selectedCategory changes
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false
      prevSelectedCategory.current = selectedCategory
      return
    }

    if (prevSelectedCategory.current === selectedCategory) return
    prevSelectedCategory.current = selectedCategory

    if (categoryChangeInProgress.current) return
    categoryChangeInProgress.current = true

    const timer = setTimeout(() => {
      if (!categoryTotals) {
        init()
        categoryChangeInProgress.current = false
        return
      }

      if (!selectedCategory) {
        if (total === products.length) {
          setLocalResults(null)
        } else {
          init()
        }
        categoryChangeInProgress.current = false
        return
      }

      const totalInCategory = categoryTotals[selectedCategory] || 0
      const loadedInCategory = (productsRef.current || []).filter(p =>
        p.category_ids && p.category_ids.includes(selectedCategory)
      ).length

      if (loadedInCategory >= totalInCategory) {
        const filtered = (productsRef.current || []).filter(p =>
          p.category_ids && p.category_ids.includes(selectedCategory)
        )
        setLocalResults(filtered)
      } else {
        setLocalResults(null)
        init()
      }

      categoryChangeInProgress.current = false
    }, 0)

    return () => {
      clearTimeout(timer)
      categoryChangeInProgress.current = false
    }
  }, [selectedCategory, categoryTotals, init, total, products.length])

  useEffect(() => {
    if (products.length > 0 || !loading) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setInitialLoading(false)
    }
    productsRef.current = products
    setTotalProducts(total)
  }, [products, loading, total])

  // Infinite scroll
  useEffect(() => {
    if (!sentinelRef.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMore && !loading) {
          loadMore()
        }
      },
      { rootMargin: '200px' }
    )
    observer.observe(sentinelRef.current)
    return () => observer.disconnect()
  }, [hasMore, loading, loadMore])

  useEffect(() => {
    if (onProductsChange && products && products.length > 0) {
      onProductsChange(products)
    }
  }, [products, onProductsChange])

  useEffect(() => {
    if (!isPreviewOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsDescriptionExpanded(false)
      setShowOnlyImage(false)
    }
  }, [isPreviewOpen])

  const getProductTotalQuantity = (productId: string) => {
    return Object.entries(selectedProducts)
      .filter(([key]) => key === productId || key.startsWith(`${productId}::`))
      .reduce((acc, [_, qty]) => acc + qty, 0)
  }

  // Quantity functions — same as ProductSelection
  const handleQuantityChange = (product: Product, value: string, variantId: string = 'base') => {
    const hasVariants = ((product as any).variants?.length || 0) > 0
    if (hasVariants && variantId === 'base') {
      setVariantSelectorProduct(product)
      return
    }

    const quantity = parseInt(value) || 0
    const key = hasVariants ? `${product.id}::${variantId}` : product.id
    setSelectedProducts({
      ...selectedProducts,
      [key]: Math.max(0, quantity),
    })
  }

  const incrementQuantity = (product: Product, variantId: string = 'base') => {
    const hasVariants = ((product as any).variants?.length || 0) > 0
    if (hasVariants && variantId === 'base') {
      setVariantSelectorProduct(product)
      return
    }

    const key = hasVariants ? `${product.id}::${variantId}` : product.id
    const current = selectedProducts[key] || 0
    setSelectedProducts({
      ...selectedProducts,
      [key]: current + 1,
    })
  }

  const decrementQuantity = (product: Product, variantId: string = 'base') => {
    const hasVariants = ((product as any).variants?.length || 0) > 0
    if (hasVariants && variantId === 'base') {
      setVariantSelectorProduct(product)
      return
    }

    const key = hasVariants ? `${product.id}::${variantId}` : product.id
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

  // Search
  const performSearch = useCallback((term: string) => {
    const trimmed = term.trim()
    if (trimmed === '') {
      setLocalResults(null)
      setWaitingServer(true)
      doSearch('')
      return
    }

    const list = productsRef.current || []
    const q = trimmed.toLowerCase()
    const activeCategoryId = selectedCategoryRef.current

    const matches = list.filter((p) => {
      const matchesName = p.name.toLowerCase().includes(q)
      const matchesCategory = !activeCategoryId || (p.category_ids && p.category_ids.includes(activeCategoryId))
      return matchesName && matchesCategory
    })

    if (matches.length > 0) {
      setLocalResults(matches)
    } else {
      if (hasMore) {
        setLocalResults(null)
      } else {
        setLocalResults([])
      }
    }

    if (hasMore) {
      setWaitingServer(true)
      doSearch(term)
    } else {
      setWaitingServer(false)
    }
  }, [doSearch, hasMore])

  const debouncedSearchRef = useRef<ReturnType<typeof debounce<typeof performSearch>> | null>(null)

  useEffect(() => {
    debouncedSearchRef.current = debounce(performSearch, 400)
    return () => {
      debouncedSearchRef.current?.cancel()
    }
  }, [performSearch])

  useEffect(() => {
    if (!loading && waitingServer) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocalResults(null)
      setWaitingServer(false)
    }
  }, [loading, waitingServer])

  const handleSearchChange = (value: string) => {
    const trimmed = value.trim()
    setSearch(value)

    const filterProducts = (list: Product[], searchTerm: string) => {
      const q = searchTerm.toLowerCase()
      return list.filter((p) => {
        const matchesName = p.name.toLowerCase().includes(q)
        const matchesCategory = !selectedCategory || (p.category_ids && p.category_ids.includes(selectedCategory))
        return matchesName && matchesCategory
      })
    }

    if (!(totalProducts != products.length)) {
      debouncedSearchRef.current?.cancel()
      const list = productsRef.current || []
      const matches = filterProducts(list, trimmed)
      setLocalResults(matches)
      setWaitingServer(false)
      return
    }

    if (trimmed === '') {
      debouncedSearchRef.current?.cancel()
      setWaitingServer(true)
      doSearch('')
      return
    }

    debouncedSearchRef.current?.(value)
  }

  // Category change
  useEffect(() => {
    selectedCategoryRef.current = selectedCategory
  }, [selectedCategory])

  const displayedProducts = localResults !== null ? localResults : products

  // Card template
  const { canvas, elements, theme, customFonts: savedFonts } = customCardTemplate

  // Google Fonts — same as CardBuilder
  const BUILT_IN_FAMILIES = useMemo(() => new Set([
    'ui-sans-serif, system-ui, sans-serif',
    "'Poppins', sans-serif",
    "'Montserrat', sans-serif",
    "'Playfair Display', serif",
    "'Caveat', cursive",
    "'Roboto', sans-serif",
  ]), [])

  const customFonts = useMemo(() => {
    const fonts = new Set<string>()
    if (savedFonts) savedFonts.forEach(f => fonts.add(f))
    const extract = (f?: string) => {
      if (!f || f === 'inherit' || BUILT_IN_FAMILIES.has(f)) return
      const match = f.match(/^'([^']+)'/)
      if (match) fonts.add(match[1])
    }
    extract(theme.fontFamily)
    elements.forEach(el => extract(el.fontFamily))
    return Array.from(fonts)
  }, [theme.fontFamily, elements, BUILT_IN_FAMILIES, savedFonts])

  return (
    <div className="text-card-foreground lg:max-w-screen-xl lg:mx-auto lg:px-6">
      {/* Google Fonts */}
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@400;700&family=Montserrat:ital,wght@0,400;0,700;1,400;1,700&family=Playfair+Display:ital,wght@0,400;0,700;1,400;1,700&family=Poppins:ital,wght@0,400;0,600;0,700;1,400;1,600;1,700&family=Roboto:ital,wght@0,400;0,700;1,400;1,700&display=swap');
        ${customFonts.map(f => `@import url('https://fonts.googleapis.com/css2?family=${f.replace(/ /g, '+')}:ital,wght@0,400;0,600;0,700;1,400;1,600;1,700&display=swap');`).join('\n')}
      ` }} />
      <div className="sticky top-0 z-50 bg-background/80 backdrop-blur-md backdrop-saturate-150 -mx-4 px-4 lg:mx-0 lg:px-6 shadow-sm">
        <div className="pt-4 pb-3">
          {/* Fila principal: búsqueda y categorías */}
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
                    if (totalProducts != products.length) {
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
            <p>No se encontraron productos que coincidan con &ldquo;{search}&rdquo;</p>
          </div>
        )}

        <div className="flex flex-wrap gap-3 justify-center lg:grid lg:grid-cols-3 lg:gap-5">
          <AnimatePresence mode="popLayout">
            {displayedProducts.map((product) => {
              const quantity = getProductTotalQuantity(product.id)

              return (
                <div key={product.id} className="space-y-2">
                  <CustomProductCard
                    product={product}
                    canvas={canvas}
                    elements={elements}
                    theme={theme}
                    formType={formType}
                    quantity={quantity}
                    onIncrement={() => incrementQuantity(product)}
                    onDecrement={() => decrementQuantity(product)}
                    onQuantityChange={(v) => handleQuantityChange(product, v)}
                    onOpenVariants={() => setVariantSelectorProduct(product)}
                    onImageClick={() => { setPreviewProduct(product); setIsPreviewOpen(true) }}
                  />
                </div>
              )
            })}
          </AnimatePresence>
        </div>

        <div ref={sentinelRef} className="h-1" />

        {(initialLoading && displayedProducts.length === 0) || loading ? (
          <div className="py-4 text-center text-sm text-muted-foreground">
            <Loader2 className="mx-auto h-6 w-6 animate-spin" />
          </div>
        ) : null}
        {!hasMore && displayedProducts.length > 0 && totalProducts == products.length && (
          <div className="py-4 text-center text-sm text-muted-foreground">No hay más productos</div>
        )}

        {formType === 'wholesale' && wholesaleMinQuantity && (
          <div className="mt-6 bg-muted/50 p-4 rounded-lg border">
            <p className="text-sm font-medium">
              Pedido mínimo: {wholesaleMinQuantity} productos
              {totalQuantity < wholesaleMinQuantity ? (
                <span className="text-red-500 block mt-1">Te faltan {wholesaleMinQuantity - totalQuantity} productos</span>
              ) : (
                <span className="text-green-500 block mt-1">✓ Pedido mínimo cumplido</span>
              )}
            </p>
          </div>
        )}

        {/* Dialog de preview — réplica fiel del de ProductSelection */}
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
                    fill
                    placeholder={<div className="w-full h-full bg-muted/30" />}
                  />
                ) : (
                  <div className="w-full h-full bg-muted/20 flex items-center justify-center">
                    <span className="text-sm text-muted-foreground">Sin imagen</span>
                  </div>
                )}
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
                          >
                            {isDescriptionExpanded ? 'Mostrar menos' : 'Mostrar más'}
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setShowOnlyImage((v) => !v)}
                  className="absolute top-3 left-3 bg-black/50 hover:bg-black/70 rounded-full p-2 transition-colors"
                  aria-label={showOnlyImage ? 'Mostrar información' : 'Ocultar información'}
                >
                  {showOnlyImage ? (
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white">
                      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" />
                    </svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white">
                      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                      <line x1="2" x2="22" y1="2" y2="22" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={!!variantSelectorProduct} onOpenChange={(open) => { if (!open) setVariantSelectorProduct(null) }}>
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
                ).map((variant: any) => {
                  const productId = variantSelectorProduct?.id
                  if (!productId) return null
                  const key = `${productId}::${variant.id}`
                const quantity = selectedProducts[key] || 0
                const isBaseOption = variant.id === 'base'
                const displayPrice = isBaseOption
                  ? (formType === 'wholesale' ? variantSelectorProduct?.price_wholesale : variantSelectorProduct?.price_normal)
                  : (variant.price_override !== null
                    ? variant.price_override
                    : (formType === 'wholesale' ? variantSelectorProduct?.price_wholesale : variantSelectorProduct?.price_normal))

                return (
                  <div key={variant.id} className="flex items-center justify-between border-b pb-3">
                    <div>
                      <p className="font-semibold">{variant.name}</p>
                      <p className="text-sm text-muted-foreground">{variant.description || 'Sin variante'}</p>
                      <p className="border text-xs px-2 py-0.5 rounded inline-block mt-1">
                        +${displayPrice?.toLocaleString('es-CO')}
                      </p>
                    </div>
                    <div className="min-w-[100px] flex justify-end">
                      {quantity === 0 ? (
                        <Button
                          type="button" 
                          variant="outline" 
                          size="sm"
                          className="h-8 w-full border-primary/20 text-primary hover:bg-primary/5 hover:text-primary"
                          onClick={() => incrementVariantQuantity(productId, variant.id)}
                        >
                          <Plus className="h-3 w-3 mr-1" /> Agregar
                        </Button>
                      ) : (
                        <div className="flex items-center w-full justify-between bg-primary/5 p-0.5 rounded-md border border-primary/20">
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 rounded-sm hover:bg-background hover:text-primary" onClick={() => decrementVariantQuantity(productId, variant.id)}>
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-6 text-center text-sm font-semibold text-primary">{quantity}</span>
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 rounded-sm hover:bg-background hover:text-primary" onClick={() => incrementVariantQuantity(productId, variant.id)}>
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
    </div>
  )
}

// ============================================
// UTILIDADES
// ============================================

function hexToRgb(hex: string): string {
  if (!hex) return '0, 0, 0'
  if (/^#([A-Fa-f0-9]{3}){1,2}$/.test(hex)) {
    const c = hex.substring(1).split('')
    const expanded = c.length === 3 ? [c[0], c[0], c[1], c[1], c[2], c[2]] : c
    const num = parseInt(expanded.join(''), 16)
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255].join(', ')
  }
  return '0, 0, 0'
}

function getBackgroundStyle(el: Record<string, unknown>): React.CSSProperties {
  if (el.bgType === 'gradient') {
    const rgb1 = hexToRgb((el.gradientColor1 as string) || '#000000')
    const op1 = ((el.gradientOpacity1 as number) ?? 0) / 100
    const rgb2 = hexToRgb((el.gradientColor2 as string) || '#000000')
    const op2 = ((el.gradientOpacity2 as number) ?? 100) / 100
    const dir = (el.gradientDirection as string) || 'to bottom'
    return { backgroundImage: `linear-gradient(${dir}, rgba(${rgb1}, ${op1}), rgba(${rgb2}, ${op2}))` }
  }
  if (el.bgColor === 'transparent') return { backgroundColor: 'transparent' }
  const rgb = hexToRgb((el.bgColor as string) || '#ffffff')
  const op = ((el.bgOpacity as number) ?? 100) / 100
  return { backgroundColor: `rgba(${rgb}, ${op})` }
}

function getCustomShadow(theme: CardTheme): string {
  if (!theme.shadowEnabled) return 'none'
  const rgb = hexToRgb(theme.shadowColor || '#000000')
  const op = (theme.shadowOpacity ?? 10) / 100
  return `${theme.shadowX || 0}px ${theme.shadowY || 0}px ${theme.shadowBlur || 0}px rgba(${rgb}, ${op})`
}

// ============================================
// CUSTOM PRODUCT CARD — Renderiza según el template
// ============================================

function CustomProductCard({
  product,
  canvas,
  elements,
  theme,
  formType,
  quantity,
  onIncrement,
  onDecrement,
  onQuantityChange,
  onOpenVariants,
  onImageClick,
}: {
  product: Product
  canvas: CustomCardTemplate['canvas']
  elements: CardElement[]
  theme: CardTheme
  formType: 'normal' | 'wholesale'
  quantity: number
  onIncrement: () => void
  onDecrement: () => void
  onQuantityChange: (value: string) => void
  onOpenVariants: () => void
  onImageClick: () => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    const updateScale = () => {
      if (!containerRef.current?.parentElement) return
      const parentWidth = containerRef.current.parentElement.clientWidth
      const maxCardWidth = Math.min(parentWidth, canvas.width)
      setScale(maxCardWidth / canvas.width)
    }
    updateScale()
    window.addEventListener('resize', updateScale)
    return () => window.removeEventListener('resize', updateScale)
  }, [canvas.width])

  const price = formType === 'wholesale' ? product.price_wholesale : product.price_normal

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      transition={{
        layout: { type: 'spring', stiffness: 300, damping: 30 },
        opacity: { duration: 0.3 },
        scale: { duration: 0.3 },
      }}
    >
      <div
        ref={containerRef}
        className={`relative transition-shadow ${quantity > 0 ? 'ring-2 ring-primary shadow-md' : ''}`}
        style={{
          width: canvas.width * scale,
          height: canvas.height * scale,
          borderRadius: (theme.cardRadius || 0) * scale,
          boxShadow: getCustomShadow(theme),
        }}
      >
        <div
          style={{
            width: canvas.width,
            height: canvas.height,
            backgroundColor: theme.bgType === 'solid' || !theme.bgType ? theme.bgColor : 'transparent',
            ...(theme.bgType === 'gradient' ? getBackgroundStyle(theme as unknown as Record<string, unknown>) : {}),
            borderRadius: theme.cardRadius || 0,
            border: `${theme.cardBorderWidth || 0}px solid ${theme.cardBorderColor || 'transparent'}`,
            fontFamily: theme.fontFamily,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {elements.map((el, index) => (
            <CardElementRenderer
              key={el.id}
              element={el}
              zIndex={index + 1}
              product={product}
              price={price}
              quantity={quantity}
              onIncrement={onIncrement}
              onDecrement={onDecrement}
              onQuantityChange={onQuantityChange}
              onOpenVariants={onOpenVariants}
              onImageClick={onImageClick}
            />
          ))}
        </div>
      </div>
    </motion.div>
  )
}

// ============================================
// CARD ELEMENT RENDERER — Renderiza cada elemento individual
// ============================================

function CardElementRenderer({
  element,
  zIndex,
  product,
  price,
  quantity,
  onIncrement,
  onDecrement,
  onQuantityChange,
  onOpenVariants,
  onImageClick,
}: {
  element: CardElement
  zIndex: number
  product: Product
  price: number | null
  quantity: number
  onIncrement: () => void
  onDecrement: () => void
  onQuantityChange: (value: string) => void
  onOpenVariants: () => void
  onImageClick: () => void
}) {
  const isCenterAligned = ['BTN_PLUS', 'BTN_MINUS', 'QUANTITY'].includes(element.type)
  const bgStyle = getBackgroundStyle(element as unknown as Record<string, unknown>)
  const hasVariants = ((product as any).variants?.length || 0) > 0

  const baseStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${element.x}px`,
    top: `${element.y}px`,
    width: `${element.width}px`,
    height: `${element.height}px`,
    fontSize: `${element.fontSize || 14}px`,
    color: element.color || '#000',
    fontFamily: element.fontFamily === 'inherit' || !element.fontFamily ? 'inherit' : element.fontFamily,
    fontWeight: element.fontWeight || 'normal',
    fontStyle: (element.fontStyle || 'normal') as React.CSSProperties['fontStyle'],
    textDecoration: element.textDecoration || 'none',
    display: 'flex',
    alignItems: isCenterAligned ? 'center' : 'flex-start',
    justifyContent: isCenterAligned ? 'center' : (element.textAlign === 'center' ? 'center' : element.textAlign === 'right' ? 'flex-end' : 'flex-start'),
    border: `${element.borderWidth || 0}px solid ${element.borderColor || 'transparent'}`,
    borderRadius: `${element.borderRadius || 0}px`,
    overflow: 'hidden',
    lineHeight: '1.2',
    zIndex,
    userSelect: 'none',
    ...bgStyle,
  }

  switch (element.type) {
    case 'IMAGE':
      return (
        <div style={{ ...baseStyle, backgroundColor: 'transparent', border: 'none' }} className="cursor-pointer" onClick={onImageClick}>
          {product.image_urls?.[0] ? (
            <LazyImage
              src={resolveProductImageUrl(product.image_urls[0])}
              alt={product.name}
              className="w-full h-full object-cover pointer-events-none"
              style={{
                borderRadius: `${element.borderRadius || 0}px`,
                border: `${element.borderWidth || 0}px solid ${element.borderColor || 'transparent'}`,
              }}
              fill
              placeholder={<div className="w-full h-full bg-muted/30" />}
            />
          ) : (
            <div className="w-full h-full bg-muted/30 flex items-center justify-center pointer-events-none" style={{ borderRadius: `${element.borderRadius || 0}px` }}>
              <Package className="h-8 w-8 text-muted-foreground" />
            </div>
          )}
        </div>
      )

    case 'IMAGE_LINK':
      return (
        <div style={{ ...baseStyle, backgroundColor: 'transparent', border: 'none' }}>
          {element.content ? (
            <Image src={element.content} alt="" className="w-full h-full object-cover pointer-events-none" style={{ borderRadius: `${element.borderRadius || 0}px`, border: `${element.borderWidth || 0}px solid ${element.borderColor || 'transparent'}` }} fill sizes="100%" />
          ) : (
            <div className="w-full h-full bg-muted/30 flex items-center justify-center pointer-events-none" style={{ borderRadius: `${element.borderRadius || 0}px` }}>
              <Package className="h-6 w-6 text-muted-foreground" />
            </div>
          )}
        </div>
      )

    case 'SHAPE':
      return <div style={{ ...baseStyle, pointerEvents: 'none' }}></div>

    case 'NAME':
      return (
        <div style={baseStyle}>
          <p className="truncate w-full">{product.name}</p>
        </div>
      )

    case 'PRICE':
      return (
        <div style={baseStyle}>
          <p className="truncate w-full">
            ${(price ?? 0).toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </p>
        </div>
      )

    case 'DESC': {
      const lineH = (element.fontSize || 14) * 1.2
      const maxLines = Math.max(1, Math.floor(element.height / lineH))
      return (
        <div style={baseStyle}>
          <p className="w-full overflow-hidden" style={{ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: maxLines }}>
            {product.description || ''}
          </p>
        </div>
      )
    }

    case 'BTN_MINUS':
      return (
        <div style={{ ...baseStyle, cursor: 'pointer' }} onClick={onDecrement} className="hover:bg-black/10 active:bg-black/20 transition-colors">
          {element.content || '-'}
        </div>
      )

    case 'BTN_PLUS':
      return (
        <div style={{ ...baseStyle, cursor: 'pointer' }} onClick={onIncrement} className="hover:bg-black/10 active:bg-black/20 transition-colors">
          {element.content || '+'}
        </div>
      )

    case 'QUANTITY':
      return (
        <div style={baseStyle}>
          <input
            type="number"
            min="0"
            value={quantity || ''}
            onChange={(e) => onQuantityChange(e.target.value)}
            onClick={() => {
              if (hasVariants) onOpenVariants()
            }}
            readOnly={hasVariants}
            className="w-full h-full bg-transparent text-center outline-none m-0 p-0"
            style={{
              color: element.color || '#000',
              fontSize: `${element.fontSize || 14}px`,
              fontFamily: element.fontFamily === 'inherit' || !element.fontFamily ? 'inherit' : element.fontFamily,
            }}
            aria-label="Cantidad"
          />
        </div>
      )

    case 'BADGE_AMPLIAR':
      return (
        <div style={{ ...baseStyle, alignItems: 'center', justifyContent: 'center', gap: '4px', cursor: 'pointer' }} onClick={onImageClick}>
          <Maximize size={Math.max(8, (element.fontSize || 10) * 0.9)} />
          <span>Ampliar</span>
        </div>
      )

    default:
      return null
  }
}
