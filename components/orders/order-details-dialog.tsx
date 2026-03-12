'use client'

import Image from 'next/image'
import { useState, useEffect, useCallback, useRef } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Calendar, ExternalLink, User, Pencil, Plus, Minus, Trash2, Search, X, Loader2, Save, Check, Motorbike } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { FormattedDate } from '@/components/ui/formatted-date'
import { Switch } from '@/components/ui/switch'
import { ORDER_STATUS_LABELS } from '@/lib/constants'
import { OrderStatus } from '@/types/database'
import { toast } from 'sonner'
import { resolveProductImageUrl } from '@/lib/storage-utils'

// ── Helper types and functions for snapshot fallback ──
interface OrderItemWithSnapshot {
  product_id: string | null
  quantity: number
  unit_price: number
  subtotal: number
  snapshot_product_name: string | null
  snapshot_product_price: number | null
  product: {
    name: string
    image_urls: string[] | null
    price_normal: number
    price_wholesale: number | null
  } | null
}

// Nombre: usar snapshot si el producto fue eliminado
function getItemDisplayName(item: OrderItemWithSnapshot): string {
  return item.product?.name ?? item.snapshot_product_name ?? '[Producto eliminado]'
}

// Precio: siempre usar unit_price (precio al momento del pedido)
function getItemDisplayPrice(item: OrderItemWithSnapshot): number {
  return item.unit_price
}

// Imagen: solo mostrar si el producto existe; si fue eliminado, null
function getItemDisplayImage(item: OrderItemWithSnapshot): string | null {
  return item.product?.image_urls?.[0] ?? null
}

// Para saber si mostrar badge de "eliminado"
function isProductDeleted(item: OrderItemWithSnapshot): boolean {
  return item.product_id === null || item.product === null
}

interface EditItem {
  id: string
  product_id: string
  name: string
  image_urls: string[] | null
  quantity: number
  unit_price: number
}

let editItemCounter = 0
function nextEditItemId() {
  return `edit-${++editItemCounter}`
}

interface AvailableProduct {
  id: string
  name: string
  image_urls: string[] | null
  price_normal: number
  price_wholesale: number | null
}

interface OrderDetailsDialogProps {
  order: any | null
  open: boolean
  onOpenChange: (open: boolean) => void
  businessId?: string
  onOrderUpdated?: () => void
}

export function OrderDetailsDialog({ order, open, onOpenChange, businessId, onOrderUpdated }: OrderDetailsDialogProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editItems, setEditItems] = useState<EditItem[]>([])
  const [isSaving, setIsSaving] = useState(false)

  // Delivery cost state
  const [editNeedsDelivery, setEditNeedsDelivery] = useState(false)
  const [editDeliveryCost, setEditDeliveryCost] = useState(0)

  // Product search state
  const [showProductSearch, setShowProductSearch] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [availableProducts, setAvailableProducts] = useState<AvailableProduct[]>([])
  const [isLoadingProducts, setIsLoadingProducts] = useState(false)
  const [allProductsLoaded, setAllProductsLoaded] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Reset edit state when dialog closes or order changes
  useEffect(() => {
    if (!open) {
      setIsEditing(false)
      setEditItems([])
      setShowProductSearch(false)
      setSearchQuery('')
      setAvailableProducts([])
      setAllProductsLoaded(false)
      setEditNeedsDelivery(false)
      setEditDeliveryCost(0)
    }
  }, [open])

  const isWholesale = order?.order_type === 'wholesale'

  const getProductPrice = useCallback((product: AvailableProduct) => {
    if (isWholesale && product.price_wholesale != null) {
      return product.price_wholesale
    }
    return product.price_normal
  }, [isWholesale])

  const startEditing = () => {
    if (!order) return
    // Consolidate duplicate product_ids by summing quantities
    // Skip items with deleted products (product_id null or product null)
    const consolidated = new Map<string, EditItem>()
    for (const item of order.items as any[]) {
      // Skip if product was deleted
      if (!item.product_id || !item.product) continue
      
      const existing = consolidated.get(item.product_id)
      if (existing) {
        existing.quantity += item.quantity
      } else {
        consolidated.set(item.product_id, {
          id: nextEditItemId(),
          product_id: item.product_id,
          name: item.product.name,
          image_urls: item.product.image_urls,
          quantity: item.quantity,
          unit_price: item.unit_price,
        })
      }
    }
    setEditItems(Array.from(consolidated.values()))
    // Initialize delivery data from form_data
    const costs = order.form_data?.costs as { delivery_cost?: number } | undefined
    const currentDeliveryCost = costs?.delivery_cost ?? 0
    // check explicit contact flag (stored as "Si"/"No" or boolean)
    const contactFlag =
      order.form_data?.contact_requiere_domicilio === 'Si' ||
      order.form_data?.contact?.requiere_domicilio === true
    setEditNeedsDelivery(contactFlag)
    setEditDeliveryCost(currentDeliveryCost)
    setIsEditing(true)
  }

  const cancelEditing = () => {
    setIsEditing(false)
    setEditItems([])
    setShowProductSearch(false)
    setSearchQuery('')
    setAvailableProducts([])
    setAllProductsLoaded(false)
    setEditNeedsDelivery(false)
    setEditDeliveryCost(0)
  }

  const updateQuantity = (itemId: string, delta: number) => {
    setEditItems(prev => prev.map(item => {
      if (item.id !== itemId) return item
      const newQty = Math.max(1, item.quantity + delta)
      return { ...item, quantity: newQty }
    }))
  }

  const setQuantity = (itemId: string, qty: number) => {
    const value = Math.max(1, qty)
    setEditItems(prev => prev.map(item =>
      item.id === itemId ? { ...item, quantity: value } : item
    ))
  }

  const removeItem = (itemId: string) => {
    setEditItems(prev => prev.filter(item => item.id !== itemId))
  }

  // Fetch products for the search dropdown
  const fetchProducts = useCallback(async (search: string) => {
    if (!order?.form_template) return
    const formTemplate = order.form_template
    const bId = businessId || formTemplate.business_id
    if (!bId || !formTemplate.id) return

    setIsLoadingProducts(true)
    try {
      const params = new URLSearchParams({
        business_id: bId,
        form_template_id: formTemplate.id,
        limit: '50',
        page: '0',
      })
      if (search.trim()) {
        params.set('search', search.trim())
      }
      const res = await fetch(`/api/products?${params.toString()}`)
      if (!res.ok) throw new Error('Error al buscar productos')
      const data = await res.json()
      setAvailableProducts(data.products || [])
      setAllProductsLoaded(true)
    } catch {
      toast.error('Error al cargar productos')
    } finally {
      setIsLoadingProducts(false)
    }
  }, [order, businessId])

  const openProductSearch = () => {
    setShowProductSearch(true)
    setSearchQuery('')
    if (!allProductsLoaded) {
      fetchProducts('')
    }
    setTimeout(() => searchInputRef.current?.focus(), 100)
  }

  const handleSearchChange = (value: string) => {
    setSearchQuery(value)
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current)
    searchTimeoutRef.current = setTimeout(() => {
      fetchProducts(value)
    }, 300)
  }

  const addProduct = (product: AvailableProduct) => {
    const existing = editItems.find(i => i.product_id === product.id)
    if (existing) {
      // Already in the list, increment quantity
      updateQuantity(existing.id, 1)
      return
    }
    const price = getProductPrice(product)
    setEditItems(prev => [...prev, {
      id: nextEditItemId(),
      product_id: product.id,
      name: product.name,
      image_urls: product.image_urls,
      quantity: 1,
      unit_price: price,
    }])
  }

  // Products not yet in the edit list
  const filteredAvailableProducts = availableProducts.filter(
    p => !editItems.some(e => e.product_id === p.id)
  )

  const editSubtotal = editItems.reduce((sum, item) => sum + item.unit_price * item.quantity, 0)
  const editTotal = editSubtotal + (editNeedsDelivery ? editDeliveryCost : 0)

  // Base delivery price from form template (minimum allowed)
  const baseDeliveryPrice = order?.form_data?.delivery_cost ?? 0

  const saveChanges = async () => {
    if (!order || editItems.length === 0) {
      toast.error('El pedido debe tener al menos un producto')
      return
    }
    // Validación: si se solicita domicilio, el costo debe cumplir el mínimo del formulario
    if (editNeedsDelivery) {
      if (baseDeliveryPrice >= 0) {
        if (editDeliveryCost < baseDeliveryPrice) {
          toast.error(`El valor de domicilio debe ser al menos ${baseDeliveryPrice}`)
          return
        }
      } else {
        // Si el formulario no define un precio base (>0), no permitimos 0
        if (editDeliveryCost <= 0) {
          toast.error('El valor de domicilio debe ser mayor que 0')
          return
        }
      }
    }
    setIsSaving(true)
    try {
      const res = await fetch('/api/orders/update-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.id,
          items: editItems.map(item => ({
            product_id: item.product_id,
            quantity: item.quantity,
            unit_price: item.unit_price,
          })),
          delivery_cost: editNeedsDelivery ? editDeliveryCost : 0,
          requires_delivery: editNeedsDelivery,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al guardar')

      toast.success('Productos del pedido actualizados')
      setIsEditing(false)
      setShowProductSearch(false)
      onOrderUpdated?.()
    } catch (_e: any) {
      toast.error(_e.message || 'Error al guardar cambios')
    } finally {
      setIsSaving(false)
    }
  }

  if (!order) return null

  const data = order.form_data || {}
  const status = order.status as OrderStatus

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle>Pedido #{order.order_number}</DialogTitle>
            <Badge>{ORDER_STATUS_LABELS[status]}</Badge>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Información del Pedido
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Fecha de creación:</span>
                <span className="font-medium">
                  <FormattedDate date={order.created_at} formatStr="d 'de' MMMM, yyyy HH:mm" />
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Fecha de entrega:</span>
                <span className="font-medium">
                  <FormattedDate date={order.delivery_date} formatStr="d 'de' MMMM, yyyy" />
                  {order.delivery_date_type !== 'date' && (
                    <span className="ml-2">
                      a las {format(new Date(order.delivery_date), 'h:mm a', { locale: es })}
                    </span>
                  )}
                </span>
              </div>
              {order.delivery_date_type !== 'date' && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Horario de entrega:</span>
                  <span className="font-medium">
                    {format(new Date(order.delivery_date), 'h:mm a', { locale: es })}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Formulario:</span>
                <span className="font-medium">{order.form_template.name}</span>
              </div>
              {isWholesale && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tipo de precio:</span>
                  <Badge variant="outline">Por mayor</Badge>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <User className="h-5 w-5" />
                Datos del Cliente
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {Object.entries(data).map(([key, value]) => {
                if (key === 'delivery_time_slot') return null
                
                let displayValue: React.ReactNode = String(value ?? '')
                if (typeof value === 'object' && value !== null) {
                  if (key === 'costs' && 'subtotal' in value) {
                    const costs = value as { subtotal?: number; delivery_cost?: number; total?: number }
                    displayValue = `Subtotal: $${(costs.subtotal || 0).toLocaleString('es-CO')}, Domicilio: $${(costs.delivery_cost || 0).toLocaleString('es-CO')}, Total: $${(costs.total || 0).toLocaleString('es-CO')}`
                  } else if (key === 'contact' && 'nombre' in value) {
                    const contact = value as { nombre?: string; whatsapp?: string; direccion?: string }
                    displayValue = `${contact.nombre || ''} - ${contact.whatsapp || ''} - ${contact.direccion || ''}`
                  } else {
                    displayValue = JSON.stringify(value)
                  }
                } else {
                  displayValue = String(value)
                }
                
                return (
                  <div key={key} className="flex justify-between">
                    <span className="text-muted-foreground capitalize">
                      {key.replace(/_/g, ' ')}:
                    </span>
                    {key === 'observaciones' && typeof value === 'string' && value.length > 50 ? (
                      <div className="text-right max-w-xs">
                        <textarea
                          readOnly
                          value={value}
                          className="w-full text-sm bg-transparent border-none resize-none font-bold text-right"
                          rows={Math.min(Math.ceil(value.length / 40), 5)}
                        />
                      </div>
                    ) : (
                      <span className="font-bold text-right">{displayValue}</span>
                    )}
                  </div>
                )
              })}
            </CardContent>
          </Card>

          {/* ── Productos (view / edit mode) ── */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Productos</CardTitle>
                {!isEditing ? (
                  <Button variant="outline" size="sm" onClick={startEditing}>
                    <Pencil className="h-4 w-4 mr-1" />
                    Editar
                  </Button>
                ) : (
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={cancelEditing} disabled={isSaving}>
                      <X className="h-4 w-4 mr-1" />
                      Cancelar
                    </Button>
                    <Button size="sm" onClick={saveChanges} disabled={isSaving || editItems.length === 0}>
                      {isSaving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
                      Guardar
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {!isEditing ? (
                /* ── View mode ── */
                <>
                  <div className="space-y-3">
                    {order.items.map((item: any) => {
                      const displayName = getItemDisplayName(item)
                      const displayImage = getItemDisplayImage(item)
                      const isDeleted = isProductDeleted(item)
                      
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between border-b pb-3 last:border-0"
                        >
                          <div className="flex items-center gap-3">
                            {displayImage ? (
                              <Image
                                src={resolveProductImageUrl(displayImage)}
                                alt={displayName}
                                width={48}
                                height={48}
                                className="object-cover rounded"
                              />
                            ) : (
                              <div className="w-12 h-12 bg-muted rounded flex items-center justify-center">
                                <span className="text-muted-foreground text-xs">—</span>
                              </div>
                            )}
                            <div>
                              <p className="font-medium">
                                {displayName}
                                {isDeleted && (
                                  <span className="ml-2 text-xs text-muted-foreground">
                                    (eliminado)
                                  </span>
                                )}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                ${item.unit_price} x {item.quantity}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-bold">${item.subtotal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <div className="mt-4 pt-4 border-t space-y-1">
                    {(() => {
                      const costs = data.costs as { subtotal?: number; delivery_cost?: number; total?: number } | undefined
                      const deliveryCost = costs?.delivery_cost ?? 0
                      const subtotal = costs?.subtotal ?? order.total_amount
                      return (
                        <>
                          {deliveryCost > 0 && (
                            <>
                              <div className="flex justify-between items-center text-sm">
                                <span className="text-muted-foreground">Subtotal productos:</span>
                                <span className="font-medium">${subtotal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                              </div>
                              <div className="flex justify-between items-center text-sm">
                                <span className="text-muted-foreground flex items-center gap-1"><Motorbike className="h-3.5 w-3.5" /> Domicilio:</span>
                                <span className="font-medium">${deliveryCost.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                              </div>
                            </>
                          )}
                          <div className="flex justify-between items-center text-xl font-bold pt-1">
                            <span>Total:</span>
                            <span className="text-primary">${order.total_amount.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                          </div>
                        </>
                      )
                    })()}
                  </div>
                </>
              ) : (
                /* ── Edit mode ── */
                <>
                  <div className="space-y-3">
                    {editItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between border-b pb-3 last:border-0 gap-2"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {item.image_urls?.[0] && (
                            <div className="relative w-10 h-10 shrink-0">
                              <Image
                                src={resolveProductImageUrl(item.image_urls[0])}
                                alt={item.name}
                                fill
                                className="object-cover rounded"
                              />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate">{item.name}</p>
                            <p className="text-xs text-muted-foreground">
                              ${item.unit_price.toLocaleString('es-CO')} c/u
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => updateQuantity(item.id, -1)}
                            disabled={item.quantity <= 1}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <Input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) => setQuantity(item.id, parseInt(e.target.value) || 1)}
                            className="w-14 h-8 text-center text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => updateQuantity(item.id, 1)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={() => removeItem(item.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                        <div className="text-right w-20 shrink-0">
                          <p className="font-bold text-sm">
                            ${(item.unit_price * item.quantity).toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* ── Add product section ── */}
                  {!showProductSearch ? (
                    <Button
                      variant="outline"
                      className="w-full mt-3"
                      onClick={openProductSearch}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Agregar producto
                    </Button>
                  ) : (
                    <div className="mt-3 border rounded-lg p-3 space-y-2 bg-muted/30">
                      <div className="flex items-center gap-2">
                        <Search className="h-4 w-4 text-muted-foreground shrink-0" />
                        <Input
                          ref={searchInputRef}
                          placeholder="Buscar producto..."
                          value={searchQuery}
                          onChange={(e) => handleSearchChange(e.target.value)}
                          className="h-8 text-sm"
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 shrink-0"
                          onClick={() => { setShowProductSearch(false); setSearchQuery('') }}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="max-h-48 overflow-y-auto space-y-1">
                        {isLoadingProducts ? (
                          <div className="flex items-center justify-center py-4">
                            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                          </div>
                        ) : filteredAvailableProducts.length === 0 ? (
                          <p className="text-sm text-muted-foreground text-center py-3">
                            {searchQuery ? 'No se encontraron productos' : 'Todos los productos ya están en el pedido'}
                          </p>
                        ) : (
                          filteredAvailableProducts.map((product) => {
                            const price = getProductPrice(product)
                            const alreadyAdded = editItems.some(e => e.product_id === product.id)
                            return (
                              <button
                                key={product.id}
                                type="button"
                                className="w-full flex items-center gap-3 p-2 rounded-md hover:bg-accent text-left transition-colors"
                                onClick={() => addProduct(product)}
                              >
                                {product.image_urls?.[0] ? (
                                  <div className="relative w-8 h-8 shrink-0">
                                    <Image
                                      src={resolveProductImageUrl(product.image_urls[0])}
                                      alt={product.name}
                                      fill
                                      className="object-cover rounded"
                                    />
                                  </div>
                                ) : (
                                  <div className="w-8 h-8 rounded bg-muted shrink-0" />
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-medium truncate">{product.name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    ${price.toLocaleString('es-CO')}
                                    {isWholesale && ' (por mayor)'}
                                  </p>
                                </div>
                                {alreadyAdded ? (
                                  <Check className="h-4 w-4 text-green-500 shrink-0" />
                                ) : (
                                  <Plus className="h-4 w-4 text-muted-foreground shrink-0" />
                                )}
                              </button>
                            )
                          })
                        )}
                      </div>
                    </div>
                  )}

                  {/* ── Delivery cost editing ── */}
                  <div className="mt-4 pt-4 border-t space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                        <Motorbike className="h-4 w-4" />
                        Domicilio
                      </label>
                      <Switch
                        checked={editNeedsDelivery}
                        onCheckedChange={(checked) => {
                          setEditNeedsDelivery(checked)
                          if (!checked) {
                            setEditDeliveryCost(0)
                          }
                        }}
                      />
                    </div>
                    {editNeedsDelivery && (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-muted-foreground whitespace-nowrap">Valor domicilio:</span>
                          <div className="relative flex-1 max-w-40">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                            <Input
                              type="number"
                              min={0}
                              value={editDeliveryCost}
                              onChange={(e) => {
                                const val = parseInt(e.target.value) || 0
                                setEditDeliveryCost(Math.max(0, val))
                              }}
                              className="h-8 pl-6 text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </div>
                        </div>
                        {baseDeliveryPrice > 0 && (
                          <p className="text-xs text-muted-foreground">
                            Precio base del formulario: ${baseDeliveryPrice.toLocaleString('es-CO')} (mínimo)
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* ── Edit totals ── */}
                  <div className="mt-3 pt-3 border-t space-y-1">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-muted-foreground">Subtotal productos:</span>
                      <span className="font-medium">${editSubtotal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                    </div>
                    {editNeedsDelivery && (
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Domicilio:</span>
                        <span className="font-medium">${editDeliveryCost.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center text-xl font-bold pt-1">
                      <span>Total:</span>
                      <span className="text-primary">${editTotal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {(order.payment_proof_url || order.gdrive_file_url) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Comprobante de Pago</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {order.payment_proof_url && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => window.open(order.payment_proof_url, '_blank')}
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Ver en Supabase Storage
                  </Button>
                )}
                {order.gdrive_file_url && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => window.open(order.gdrive_file_url, '_blank')}
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Ver en Google Drive
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
