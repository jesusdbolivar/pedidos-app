'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import type { Product } from '@/types/database'
import { Package, Search, X, Plus, Minus, Maximize } from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'

interface ProductSelectionProps {
  products: Product[]
  selectedProducts: Record<string, number>
  setSelectedProducts: (products: Record<string, number>) => void
  formType: 'normal' | 'wholesale'
  wholesaleMinQuantity?: number | null
  totalQuantity?: number
}

export function ProductSelection({
  products,
  selectedProducts,
  setSelectedProducts,
  formType,
  wholesaleMinQuantity,
  totalQuantity = 0,
}: ProductSelectionProps) {
  const [search, setSearch] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false)
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null)
  // visible products for lazy loading
  const [visibleCount, setVisibleCount] = useState(10)
  const loadMoreRef = useRef<HTMLDivElement>(null)

  // products filtered by search term
  const filteredProducts = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()))

  const handleQuantityChange = (productId: string, value: string) => {
    const quantity = parseInt(value) || 0
    setSelectedProducts({
      ...selectedProducts,
      [productId]: Math.max(0, quantity),
    })
  }

  const incrementQuantity = (productId: string) => {
    const current = selectedProducts[productId] || 0
    setSelectedProducts({
      ...selectedProducts,
      [productId]: current + 1,
    })
  }

  const decrementQuantity = (productId: string) => {
    const current = selectedProducts[productId] || 0
    setSelectedProducts({
      ...selectedProducts,
      [productId]: Math.max(0, current - 1),
    })
  }

  // reset visible count when filtered list changes; if there's an active search show all matches immediately
  useEffect(() => {
    if (search) {
      setVisibleCount(filteredProducts.length)
    } else {
      setVisibleCount(10)
    }
  }, [filteredProducts.length, search])

  // intersection observer to load more items when sentinel is visible; active only when not searching
  useEffect(() => {
    if (search) return // don't lazy load while searching
    if (!loadMoreRef.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisibleCount((prev) => Math.min(prev + 10, filteredProducts.length))
          }
        })
      },
      { rootMargin: '100px' }
    )
    observer.observe(loadMoreRef.current)
    return () => observer.disconnect()
  }, [loadMoreRef.current, filteredProducts.length, search])

  if (products.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>No hay productos disponibles en este momento</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Selecciona tus productos</CardTitle>
          <div className="flex items-center gap-2">
            {formType === 'wholesale' && (
              <Badge variant="secondary">Precios por Mayor</Badge>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setShowSearch((s) => {
                  const next = !s
                  if (!next) setSearch('')
                  return next
                })
              }}
            >
              {showSearch ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-4">
          {showSearch && (
            <div className="mt-2">
              <Input
                placeholder="Buscar producto por nombre..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          )}
        </div>

        {filteredProducts.length === 0 && search && (
          <p className="text-sm text-muted-foreground mb-4">No se encontraron productos que coincidan con "{search}"</p>
        )}

        <div className="grid gap-3 grid-cols-2 sm:grid-cols-2 lg:grid-cols-3">
          {(
            search ? filteredProducts : filteredProducts.slice(0, visibleCount)
          ).map((product) => {
            const price = formType === 'wholesale' ? product.price_wholesale : product.price_normal
            const quantity = selectedProducts[product.id] || 0

            return (
              <div
                key={product.id}
                className={`border rounded-lg p-3 transition-all ${
                  quantity > 0 ? 'border-primary bg-primary/5 shadow-md' : 'border-border'
                }`}
                >
                {product.image_url && (
                  <div className="cursor-pointer relative" onClick={() => { setPreviewProduct(product); setIsPreviewOpen(true) }}>
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-full h-28 md:h-40 object-cover rounded-lg mb-3"
                    />

                    <div className="absolute left-2 bottom-2 bg-black/60 text-white text-xs px-2 py-1 rounded-md flex items-center gap-1">
                      <Maximize className="h-3 w-3" />
                      <span>Toca para ampliar</span>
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
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
                      <div className="mb-2 text-center sm:text-left sm:mb-0">
                        <p className="text-xl md:text-2xl font-bold text-primary">
                          ${price?.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) || '0'}
                        </p>
                        {formType === 'normal' && product.price_wholesale && product.price_wholesale < product.price_normal && (
                          <p className="text-sm text-muted-foreground">
                            Por mayor: ${product.price_wholesale.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center">
                        <div className="hidden sm:flex items-center gap-2">
                          <Button variant="ghost" size="sm" className="p-2 border border-border rounded-md" onClick={() => decrementQuantity(product.id)} aria-label={`Disminuir cantidad de ${product.name}`}>
                            <Minus className="h-4 w-4" />
                          </Button>
                          <Input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={quantity || ''}
                            onChange={(e) => handleQuantityChange(product.id, e.target.value)}
                            className="w-16 text-center border-0 bg-transparent focus:outline-none focus:ring-0"
                            aria-label={`Cantidad de ${product.name}`}
                          />
                          <Button variant="ghost" size="sm" className="p-2 border border-border rounded-md" onClick={() => incrementQuantity(product.id)} aria-label={`Aumentar cantidad de ${product.name}`}>
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>

                        <div className="flex flex-col items-center sm:hidden gap-2 w-full">
                          <Input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={quantity || ''}
                            onChange={(e) => handleQuantityChange(product.id, e.target.value)}
                            className="w-full max-w-[120px] text-center mx-auto border-0 bg-transparent focus:outline-none focus:ring-0"
                            aria-label={`Cantidad de ${product.name}`}
                          />
                          <div className="flex gap-2 justify-center w-full">
                            <Button variant="ghost" size="sm" className="p-2 border border-border rounded-md" onClick={() => decrementQuantity(product.id)} aria-label={`Disminuir cantidad de ${product.name}`}>
                              <Minus className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm" className="p-2 border border-border rounded-md" onClick={() => incrementQuantity(product.id)} aria-label={`Aumentar cantidad de ${product.name}`}>
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  {quantity > 0 && (
                    <p className="text-sm text-primary font-medium">
                      Subtotal: ${((price ?? 0) * quantity).toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        {/* sentinel for lazy loading additional products */}
        {visibleCount < filteredProducts.length && (
          <div ref={loadMoreRef} className="h-1" />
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
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>{previewProduct?.name}</DialogTitle>
              <DialogDescription />
            </DialogHeader>

            <div className="space-y-4">
              {previewProduct?.image_url && (
                <div className="flex justify-center">
                  <img
                    src={previewProduct.image_url}
                    alt={previewProduct.name}
                    className="w-full max-w-full h-auto max-h-[70vh] object-contain rounded-md"
                  />
                </div>
              )}
              <p className="text-sm text-muted-foreground whitespace-pre-line">{previewProduct?.description || 'Sin descripción'}</p>
              <div className="text-lg font-bold">
                ${((formType === 'wholesale' ? previewProduct?.price_wholesale : previewProduct?.price_normal) ?? 0).toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}
