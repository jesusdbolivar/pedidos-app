'use client'

// PASO 6 — Edición independiente de datos del cliente en pedido
// Depende de: app/api/orders/update-customer/route.ts
// Es importado por: components/orders/orders-list.tsx

import Image from 'next/image'
import { useState, useEffect, useCallback, useRef } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Calendar, User, Pencil, Plus, Minus, Trash2, Search, X, Loader2, Save, Motorbike, ChevronDown, ChevronUp } from 'lucide-react'
import { FormattedDate } from '@/components/ui/formatted-date'
import { ORDER_STATUS_LABELS } from '@/lib/constants'
import { OrderStatus } from '@/types/database'
import { toast } from 'sonner'
import { resolveProductImageUrl } from '@/lib/storage-utils'
import { ExtraConsumablesAdmin } from './extra-consumables-admin'

// ── Helper types and functions for snapshot fallback ──

interface OrderItemWithSnapshot {
  id: string
  product_id: string | null
  variant_id: string | null // NEW: support variant
  quantity: number
  unit_price: number
  subtotal: number
  snapshot_product_name: string | null
  variant_name_snapshot: string | null // NEW: support variant name snapshot
  snapshot_product_price: number | null
  product: {
    name: string
    image_urls: string[] | null
    price_normal: number
    price_wholesale: number | null
  } | null
  variant?: { // Joined variant if available
    name: string
  } | null
}

// Nombre: usar snapshot si el producto fue eliminado
function getItemDisplayName(item: OrderItemWithSnapshot): string {
  const baseName = item.product?.name ?? item.snapshot_product_name ?? '[Producto eliminado]'
  const variantName = item.variant?.name ?? item.variant_name_snapshot
  return variantName ? `${baseName} - ${variantName}` : baseName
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
  variant_id: string | null
  name: string
  image_urls: string[] | null
  quantity: number
  unit_price: number
}

interface CustomerEditDraft {
  nombre: string
  whatsapp: string
  direccion: string
  fulfillment_type: 'delivery' | 'pickup' | 'takeaway' | 'dine_in'
  delivery_date: string
  forma_de_pago: string
  contact_enviar_correo: 'Si' | 'No'
  contact_email: string
  observaciones: string
}

let editItemCounter = 0
function nextEditItemId() {
  return `edit-${++editItemCounter}`
}

interface ProductVariant {
  id: string
  name: string
  price_override: number | null
  is_active: boolean
}

interface AvailableProduct {
  id: string
  name: string
  image_urls: string[] | null
  price_normal: number
  price_wholesale: number | null
  variants?: ProductVariant[]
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
  const [isEditingCustomer, setIsEditingCustomer] = useState(false)
  const [isSavingCustomer, setIsSavingCustomer] = useState(false)
  const [customerEdit, setCustomerEdit] = useState<CustomerEditDraft>({
    nombre: '',
    whatsapp: '',
    direccion: '',
    fulfillment_type: 'takeaway',
    delivery_date: '',
    forma_de_pago: '',
    contact_enviar_correo: 'No',
    contact_email: '',
    observaciones: '',
  })

  // Delivery cost state
  const [editNeedsDelivery, setEditNeedsDelivery] = useState(false)
  const [editDeliveryCost, setEditDeliveryCost] = useState(0)

  // Product search state
  const [showProductSearch, setShowProductSearch] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [availableProducts, setAvailableProducts] = useState<AvailableProduct[]>([])
  const [isLoadingProducts, setIsLoadingProducts] = useState(false)
  const [allProductsLoaded, setAllProductsLoaded] = useState(false)
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null)
  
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
      setExpandedProductId(null)
      setIsEditingCustomer(false)
      setIsSavingCustomer(false)
      setCustomerEdit({
        nombre: '',
        whatsapp: '',
        direccion: '',
        fulfillment_type: 'takeaway',
        delivery_date: '',
        forma_de_pago: '',
        contact_enviar_correo: 'No',
        contact_email: '',
        observaciones: '',
      })
    }
  }, [open])

  const isWholesale = order?.order_type === 'wholesale'

  const getProductPrice = useCallback((product: AvailableProduct, variant?: ProductVariant | null) => {
    if (variant && variant.price_override != null) {
      return variant.price_override
    }
    if (isWholesale && product.price_wholesale != null) {
      return product.price_wholesale
    }
    return product.price_normal
  }, [isWholesale])

  const startEditing = () => {
    if (!order) return
    // Consolidate duplicate products (same product_id + variant_id)
    const consolidated = new Map<string, EditItem>()
    
    for (const item of order.items as OrderItemWithSnapshot[]) {
      if (!item.product_id || !item.product) continue
      
      const variantId = item.variant_id || null
      const compositeKey = `${item.product_id}:${variantId || 'base'}`
      
      const existing = consolidated.get(compositeKey)
      if (existing) {
        existing.quantity += item.quantity
      } else {
        const baseName = item.product.name
        const variantName = item.variant?.name || item.variant_name_snapshot
        
        consolidated.set(compositeKey, {
          id: nextEditItemId(),
          product_id: item.product_id,
          variant_id: variantId,
          name: variantName ? `${baseName} - ${variantName}` : baseName,
          image_urls: item.product.image_urls,
          quantity: item.quantity,
          unit_price: item.unit_price,
        })
      }
    }
    
    setEditItems(Array.from(consolidated.values()))
    
    const costs = order.form_data?.costs as { delivery_cost?: number } | undefined
    const currentDeliveryCost = costs?.delivery_cost ?? 0
    
    // check explicit contact flag or infer from current cost > 0 if undefined
    const contactFlag =
      order.form_data?.contact_requiere_domicilio === 'Si' ||
      order.form_data?.customer_data?.contact_requiere_domicilio === 'Si' ||
      order.form_data?.contact?.requiere_domicilio === true ||
      (order.form_data?.fulfillment_type === 'delivery')
      
    setEditNeedsDelivery(Boolean(contactFlag))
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
    setExpandedProductId(null)
  }

  const toDateInputValue = (value: string | null | undefined, dateType: 'date' | 'datetime') => {
    if (!value) return ''
    if (dateType === 'date') return value.slice(0, 10)
    if (value.includes('T')) return value.slice(0, 16)
    return ''
  }

  const startCustomerEditing = () => {
    if (!order) return
    const data = order.form_data || {}
    const cData = data.customer_data || {}
    const dateType = (order.delivery_date_type as 'date' | 'datetime') || 'datetime'

    setCustomerEdit({
      nombre: String(cData.nombre || cData.name || data.nombre || ''),
      whatsapp: String(cData.whatsapp || cData.phone || data.whatsapp || ''),
      direccion: String(cData.contact_direccion || cData.direccion || data.direccion || ''),
      fulfillment_type: (cData.fulfillment_type || data.fulfillment_type || 'takeaway') as CustomerEditDraft['fulfillment_type'],
      delivery_date: toDateInputValue(String(cData.delivery_date || order.delivery_date || ''), dateType),
      forma_de_pago: String(cData.forma_de_pago || cData.payment_method || data.forma_de_pago || data.payment_method || ''),
      contact_enviar_correo: String(cData.contact_enviar_correo || 'No') === 'Si' ? 'Si' : 'No',
      contact_email: String(cData.contact_email || ''),
      observaciones: String(cData.observaciones || data.observaciones || ''),
    })
    setIsEditingCustomer(true)
  }

  const cancelCustomerEditing = () => {
    setIsEditingCustomer(false)
  }

  const saveCustomerChanges = async () => {
    if (!order) return
    if (!customerEdit.nombre.trim()) {
      toast.error('El nombre del cliente es obligatorio')
      return
    }

    if (customerEdit.contact_enviar_correo === 'Si' && customerEdit.contact_email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(customerEdit.contact_email.trim())) {
        toast.error('El correo electrónico no es válido')
        return
      }
    }

    setIsSavingCustomer(true)
    try {
      const response = await fetch('/api/orders/update-customer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.id,
          customerData: {
            nombre: customerEdit.nombre,
            name: customerEdit.nombre,
            whatsapp: customerEdit.whatsapp,
            phone: customerEdit.whatsapp,
            contact_direccion: customerEdit.fulfillment_type === 'delivery' ? customerEdit.direccion : '',
            direccion: customerEdit.fulfillment_type === 'delivery' ? customerEdit.direccion : '',
            contact_requiere_domicilio: customerEdit.fulfillment_type === 'delivery' ? 'Si' : 'No',
            fulfillment_type: customerEdit.fulfillment_type,
            delivery_date: customerEdit.delivery_date,
            forma_de_pago: customerEdit.forma_de_pago,
            payment_method: customerEdit.forma_de_pago,
            contact_enviar_correo: customerEdit.contact_enviar_correo,
            contact_email: customerEdit.contact_enviar_correo === 'Si' ? customerEdit.contact_email : '',
            observaciones: customerEdit.observaciones,
          },
        }),
      })

      const result = await response.json()
      if (!response.ok) throw new Error(result?.error || 'No se pudo actualizar el cliente')

      toast.success('Datos del cliente actualizados')
      setIsEditingCustomer(false)
      onOrderUpdated?.()
    } catch (error: any) {
      toast.error(error?.message || 'Error al actualizar cliente')
    } finally {
      setIsSavingCustomer(false)
    }
  }

  const updateQuantity = (itemId: string, delta: number) => {
    setEditItems(prev => prev.map(item => {
      if (item.id !== itemId) return item
      const newQty = Math.max(1, item.quantity + delta)
      return { ...item, quantity: newQty }
    }))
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

  const addProductToOrder = (product: AvailableProduct, variant: ProductVariant | null = null) => {
    const variantId = variant?.id || null
    
    // Check if already exists in edit list
    const existingIndex = editItems.findIndex(i => 
      i.product_id === product.id && i.variant_id === variantId
    )
    
    if (existingIndex >= 0) {
      updateQuantity(editItems[existingIndex].id, 1)
      toast.success('Cantidad actualizada')
      return
    }

    const price = getProductPrice(product, variant)
    const baseName = product.name
    const displayName = variant ? `${baseName} - ${variant.name}` : baseName

    setEditItems(prev => [...prev, {
      id: nextEditItemId(),
      product_id: product.id,
      variant_id: variantId,
      name: displayName,
      image_urls: product.image_urls,
      quantity: 1,
      unit_price: price,
    }])
    
    toast.success('Producto agregado')
  }

  const toggleExpandProduct = (productId: string) => {
      setExpandedProductId(prev => prev === productId ? null : productId)
  }

  const editSubtotal = editItems.reduce((sum, item) => sum + item.unit_price * item.quantity, 0)
  const editTotal = editSubtotal + (editNeedsDelivery ? editDeliveryCost : 0)

  const saveChanges = async () => {
    if (!order || editItems.length === 0) {
      toast.error('El pedido debe tener al menos un producto')
      return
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
            variant_id: item.variant_id || null, // Ensure explicit null
            quantity: item.quantity,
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

  const deliveryDateRaw = typeof order.delivery_date === 'string' ? order.delivery_date : ''
  const deliveryDateForDisplay =
    order.delivery_date_type === 'date' && deliveryDateRaw
      ? deliveryDateRaw.slice(0, 10)
      : order.delivery_date
  const deliveryTimeForDisplay =
    order.delivery_date_type !== 'date' && deliveryDateRaw.includes('T')
      ? deliveryDateRaw.slice(11, 16)
      : null

  // Flatten data for easier access, prioritizing customer_data
  const cData = data.customer_data || {}
  
  const deliveryData = {
      address: cData.contact_direccion || cData.direccion || data.direccion || '',
      phone: cData.whatsapp || cData.phone || data.whatsapp || '',
      name: cData.nombre || cData.name || data.nombre || '',
      neighborhood: cData.neighborhood || cData.barrio || data.neighborhood || '',
      notes: cData.observaciones || data.observaciones || '',
      address_ref: cData.address_notes || cData.referencia_direccion || data.address_notes || '',
      payment_method: cData.payment_method || cData.metodo_pago || data.payment_method || '',
      time_slot: cData.delivery_time_slot || data.delivery_time_slot || '',
      fulfillment: cData.fulfillment_type || data.fulfillment_type || ''
  }

  // Filtrar campos que ya mostramos explícitamente para no duplicar
  const explicitKeys = [
      'nombre', 'name', 'whatsapp', 'phone', 'contact_direccion', 'direccion', 'address', 'neighborhood', 'barrio', 
      'address_notes', 'referencia_direccion', 'requiere_domicilio', 'contact_requiere_domicilio',
      'fulfillment_type', 'delivery_date', 'delivery_time_slot', 'payment_method', 'metodo_pago', 'observaciones', 'notes'
  ]
  
  const extraCustomerFields = Object.entries(cData)
      .filter(([key]) => !explicitKeys.includes(key))
      .map(([key, value]) => ({ key, value }))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto overflow-x-hidden scrollbar-hide">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle>Pedido #{order.order_number}</DialogTitle>
            <Badge variant="outline" className="mr-6">{ORDER_STATUS_LABELS[status] || status}</Badge>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          <div className={`grid grid-cols-1 gap-4 ${isEditingCustomer ? '' : 'md:grid-cols-2'}`}>
              {!isEditingCustomer && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Calendar className="h-4 w-4" /> Información
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Creado:</span>
                    <span className="font-medium"><FormattedDate date={order.created_at} formatStr="d MMM, HH:mm" /></span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Entrega:</span>
                    <span className="font-medium text-right">
                      <FormattedDate date={deliveryDateForDisplay} formatStr="d MMM" />
                      {order.delivery_date_type !== 'date' && (
                        <>
                          {' - '}
                          {deliveryTimeForDisplay || '--:--'}
                        </>
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                     <span className="text-muted-foreground">Tipo:</span>
                     <span>{order.form_template.name} ({isWholesale ? 'Mayorista' : 'Detal'})</span>
                  </div>
                  {deliveryData.fulfillment && (
                      <div className="flex justify-between">
                         <span className="text-muted-foreground">Modo:</span>
                         <span className="font-medium capitalize">
                             {deliveryData.fulfillment === 'delivery' ? 'Domicilio' : 
                              deliveryData.fulfillment === 'pickup' ? 'Recogida' : 
                              deliveryData.fulfillment === 'takeaway' ? 'Para llevar' :
                              deliveryData.fulfillment === 'dine_in' ? 'Mesa' : deliveryData.fulfillment}
                         </span>
                      </div>
                  )}
                  {deliveryData.time_slot && (
                      <div className="flex justify-between">
                         <span className="text-muted-foreground">Horario:</span>
                         <span className="font-medium">{deliveryData.time_slot}</span>
                      </div>
                  )}
                  {deliveryData.payment_method && (
                      <div className="flex justify-between pt-1 border-t mt-1">
                        <span className="text-muted-foreground">Pago:</span>
                        <span className="font-medium capitalize">{deliveryData.payment_method}</span>
                      </div>
                  )}
                  {deliveryData.notes && (
                      <div className="pt-2 border-t mt-1">
                          <span className="text-muted-foreground block text-xs mb-0.5">Notas:</span>
                          <span className="italic block text-xs">{deliveryData.notes}</span>
                      </div>
                  )}
                </CardContent>
              </Card>
              )}

              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <User className="h-4 w-4" /> Cliente
                    </CardTitle>
                    {!isEditingCustomer ? (
                      <Button variant="outline" size="sm" onClick={startCustomerEditing}>
                        <Pencil className="h-4 w-4 mr-1" />
                        Editar
                      </Button>
                    ) : (
                      <div className="flex gap-2">
                        <Button variant="ghost" size="sm" onClick={cancelCustomerEditing} disabled={isSavingCustomer}>
                          <X className="h-4 w-4 mr-1" />
                          Cancelar
                        </Button>
                        <Button size="sm" onClick={saveCustomerChanges} disabled={isSavingCustomer} className="bg-green-600 hover:bg-green-700">
                          {isSavingCustomer ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
                          Guardar
                        </Button>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="text-sm space-y-1">
                  {!isEditingCustomer ? (
                    <>
                      <div className="font-medium">{deliveryData.name}</div>
                      <div className="text-muted-foreground">{deliveryData.phone}</div>
                      <div className="text-sm wrap-break-word whitespace-pre-wrap">{deliveryData.address}</div>
                      {deliveryData.neighborhood && (
                          <div className="text-xs text-muted-foreground pt-1 flex items-center gap-1">
                              <span className="font-semibold">Barrio:</span> {deliveryData.neighborhood}
                          </div>
                      )}
                      {deliveryData.address_ref && (
                          <div className="text-xs text-muted-foreground italic pt-1">
                              Ref: {deliveryData.address_ref}
                          </div>
                      )}
                      {extraCustomerFields.length > 0 && (
                          <div className="pt-2 border-t mt-2 space-y-1">
                              {extraCustomerFields.map(({ key, value }) => (
                                  <div key={key} className="flex flex-col text-xs">
                                      <span className="font-semibold capitalize text-muted-foreground">{key.replace(/_/g, ' ')}:</span>
                                      <span className="wrap-break-word">{String(value)}</span>
                                  </div>
                              ))}
                          </div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <label className="text-xs text-muted-foreground">Nombre completo</label>
                        <Input value={customerEdit.nombre} onChange={(e) => setCustomerEdit((p) => ({ ...p, nombre: e.target.value }))} />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs text-muted-foreground">Número de WhatsApp</label>
                        <Input value={customerEdit.whatsapp} onChange={(e) => setCustomerEdit((p) => ({ ...p, whatsapp: e.target.value.replace(/\D/g, '') }))} maxLength={10} />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs text-muted-foreground">Fecha y hora de entrega</label>
                        <Input
                          type={order.delivery_date_type === 'date' ? 'date' : 'datetime-local'}
                          value={customerEdit.delivery_date}
                          onChange={(e) => setCustomerEdit((p) => ({ ...p, delivery_date: e.target.value }))}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs text-muted-foreground">Tipo de entrega</label>
                        <Select
                          value={customerEdit.fulfillment_type}
                          onValueChange={(value) => setCustomerEdit((p) => ({
                            ...p,
                            fulfillment_type: value as CustomerEditDraft['fulfillment_type'],
                            direccion: value === 'delivery' ? p.direccion : '',
                          }))}
                        >
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="delivery">Domicilio</SelectItem>
                            <SelectItem value="pickup">Recoger</SelectItem>
                            <SelectItem value="takeaway">Para llevar</SelectItem>
                            <SelectItem value="dine_in">Comer en local</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {customerEdit.fulfillment_type === 'delivery' && (
                        <div className="space-y-1.5">
                          <label className="text-xs text-muted-foreground">Dirección de entrega</label>
                          <Input value={customerEdit.direccion} onChange={(e) => setCustomerEdit((p) => ({ ...p, direccion: e.target.value }))} />
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label className="text-xs text-muted-foreground">Forma de pago</label>
                        <Select value={customerEdit.forma_de_pago} onValueChange={(value) => setCustomerEdit((p) => ({ ...p, forma_de_pago: value }))}>
                          <SelectTrigger><SelectValue placeholder="Selecciona..." /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Efectivo">Efectivo</SelectItem>
                            <SelectItem value="Transferencia">Transferencia</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs text-muted-foreground">¿Desea recibir resumen por correo?</label>
                        <Select value={customerEdit.contact_enviar_correo} onValueChange={(value) => setCustomerEdit((p) => ({ ...p, contact_enviar_correo: value as 'Si' | 'No', contact_email: value === 'No' ? '' : p.contact_email }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="No">No, gracias</SelectItem>
                            <SelectItem value="Si">Sí, por favor</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {customerEdit.contact_enviar_correo === 'Si' && (
                        <div className="space-y-1.5">
                          <label className="text-xs text-muted-foreground">Correo electrónico</label>
                          <Input type="email" value={customerEdit.contact_email} onChange={(e) => setCustomerEdit((p) => ({ ...p, contact_email: e.target.value }))} />
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label className="text-xs text-muted-foreground">Observaciones</label>
                        <Textarea rows={3} value={customerEdit.observaciones} onChange={(e) => setCustomerEdit((p) => ({ ...p, observaciones: e.target.value }))} />
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
          </div>

          {/* ── Productos (view / edit mode) ── */}
          <Card>
            <CardHeader className="pb-3 border-b mb-3">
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
                    <Button size="sm" onClick={saveChanges} disabled={isSaving || editItems.length === 0} className="bg-green-600 hover:bg-green-700">
                      {isSaving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
                      Guardar Cambios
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
                        <div key={item.id} className="flex items-center justify-between border-b border-dashed pb-3 last:border-0">
                          <div className="flex items-center gap-3">
                            <div className="relative h-12 w-12 rounded bg-muted flex items-center justify-center shrink-0 overflow-hidden">
                                {displayImage ? (
                                    <Image src={resolveProductImageUrl(displayImage)} alt={displayName} fill className="object-cover" />
                                ) : <span className="text-xs text-muted-foreground">IMG</span>}
                            </div>
                            <div>
                              <p className="font-medium text-sm">
                                {displayName}
                                {isDeleted && <span className="ml-2 text-xs text-red-500">(Eliminado)</span>}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {item.quantity} x ${item.unit_price.toLocaleString('es-CO')}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-sm">
                                ${(item.subtotal || 0).toLocaleString('es-CO')}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  
                  {/* Totals Section */}
                  <div className="mt-4 pt-4 border-t space-y-1 bg-muted/20 p-3 rounded-lg">
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Subtotal:</span>
                        <span className="font-medium">${(order.total_amount - (order.delivery_cost||0)).toLocaleString('es-CO')}</span>
                      </div>
                      {(order.form_data?.delivery_cost > 0 || order.delivery_cost > 0) && (
                         <div className="flex justify-between items-center text-sm text-muted-foreground">
                            <span className="flex items-center gap-1"><Motorbike className="h-3 w-3"/> Domicilio:</span>
                            <span>${(order.delivery_cost || 0).toLocaleString('es-CO')}</span>
                         </div>
                      )}
                       <div className="flex justify-between items-center text-lg font-bold pt-2 border-t mt-2">
                            <span>Total:</span>
                            <span className="text-primary">${(order.total_amount || 0).toLocaleString('es-CO')}</span>
                        </div>
                  </div>
                </>
              ) : (
                /* ── Edit mode ── */
                <div className="space-y-6">
                   <div className="flex gap-2">
                       <div className="relative flex-1">
                           <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                           <Input 
                                ref={searchInputRef}
                                placeholder="Buscar productos para agregar..."
                                className="pl-9"
                                value={searchQuery}
                                onChange={(e) => handleSearchChange(e.target.value)}
                                onFocus={openProductSearch}
                           />
                           
                           {/* Dropdown Results */}
                           {showProductSearch && (
                               <div className="absolute top-full left-0 right-0 z-50 mt-1 max-h-60 overflow-y-auto rounded-md border bg-popover text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 scrollbar-hide">
                                   {isLoadingProducts ? (
                                       <div className="flex items-center justify-center p-4">
                                           <Loader2 className="h-4 w-4 animate-spin mr-2" /> Cargando...
                                       </div>
                                   ) : availableProducts.length === 0 ? (
                                       <div className="p-4 text-sm text-center text-muted-foreground">No se encontraron productos</div>
                                   ) : (
                                       <div className="py-1">
                                           {availableProducts.map(product => {
                                               const hasVariants = product.variants && product.variants.length > 0
                                               const isExpanded = expandedProductId === product.id
                                               
                                               return (
                                                  <div key={product.id} className="border-b last:border-0">
                                                      <div 
                                                          className="flex items-center justify-between px-3 py-2 hover:bg-muted/50 cursor-pointer"
                                                          onClick={() => {
                                                              if (hasVariants) toggleExpandProduct(product.id)
                                                              else addProductToOrder(product)
                                                          }}
                                                      >
                                                          <div className="flex items-center gap-2">
                                                              {product.image_urls?.[0] && (
                                                                  <div className="w-8 h-8 relative rounded overflow-hidden">
                                                                      <Image src={resolveProductImageUrl(product.image_urls[0])} fill alt="" className="object-cover" />
                                                                  </div>
                                                              )}
                                                              <div className="text-sm">
                                                                  <p className="font-medium">{product.name}</p>
                                                                  <p className="text-xs text-muted-foreground">
                                                                  Base: ${getProductPrice(product).toLocaleString('es-CO')}
                                                                  </p>
                                                              </div>
                                                          </div>
                                                          {hasVariants ? (
                                                              <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                                                                  {isExpanded ? <ChevronUp className="h-4 w-4"/> : <ChevronDown className="h-4 w-4"/>}
                                                              </Button>
                                                          ) : (
                                                              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs">Agregar</Button>
                                                          )}
                                                      </div>
                                                      
                                                      {/* Variants list */}
                                                      {hasVariants && isExpanded && (
                                                          <div className="bg-muted/30 px-3 py-1 space-y-1">
                                                            <div
                                                              className="flex items-center justify-between pl-10 pr-2 py-1.5 hover:bg-muted/50 rounded text-sm group cursor-pointer"
                                                              onClick={() => addProductToOrder(product, null)}
                                                            >
                                                              <div className="flex items-center gap-2">
                                                                <span>{product.name}</span>
                                                                <Badge variant="outline" className="text-[10px] h-4 px-1.5">Base</Badge>
                                                              </div>
                                                              <div className="flex items-center gap-2">
                                                               <span className="text-xs text-muted-foreground">${getProductPrice(product).toLocaleString('es-CO')}</span>
                                                               <Plus className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                                                              </div>
                                                            </div>
                                                              {product.variants!.map(variant => (
                                                                  <div key={variant.id} className="flex items-center justify-between pl-10 pr-2 py-1.5 hover:bg-muted/50 rounded text-sm group cursor-pointer" onClick={() => addProductToOrder(product, variant)}>
                                                                      <span>{variant.name}</span>
                                                                      <div className="flex items-center gap-2">
                                                                         <span className="text-xs text-muted-foreground">${(variant.price_override ?? getProductPrice(product)).toLocaleString('es-CO')}</span>
                                                                         <Plus className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                                                                      </div>
                                                                  </div>
                                                              ))}
                                                          </div>
                                                      )}
                                                  </div>
                                               )
                                           })}
                                       </div>
                                   )}
                               </div>
                           )}
                           {/* Overlay to close search */}
                           {showProductSearch && <div className="fixed inset-0 z-40" onClick={() => setShowProductSearch(false)} />}
                       </div>
                   </div>

                   <div className="space-y-4 max-h-75 overflow-y-auto pr-1 scrollbar-hide">
                      {editItems.length === 0 && <div className="text-center py-8 text-muted-foreground text-sm">El pedido está vacío. Agrega productos arriba.</div>}
                      {editItems.map((item) => (
                          <div key={item.id} className="flex items-center justify-between border-b pb-2 last:border-0 gap-3">
                              <div className="flex-1 min-w-0">
                                  <p className="font-medium text-sm truncate">{item.name}</p>
                                  <p className="text-xs text-muted-foreground">${item.unit_price.toLocaleString('es-CO')} c/u</p>
                              </div>
                              <div className="flex items-center gap-1 bg-muted rounded-md p-0.5">
                                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => updateQuantity(item.id, -1)} disabled={item.quantity <= 1}>
                                      <Minus className="h-3 w-3" />
                                  </Button>
                                  <span className="w-8 text-center text-sm font-medium">{item.quantity}</span>
                                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => updateQuantity(item.id, 1)}>
                                      <Plus className="h-3 w-3" />
                                  </Button>
                              </div>
                              <div className="w-20 text-right font-medium text-sm">
                                  ${(item.unit_price * item.quantity).toLocaleString('es-CO')}
                              </div>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeItem(item.id)}>
                                  <Trash2 className="h-4 w-4" />
                              </Button>
                          </div>
                      ))}
                   </div>

                   <div className="bg-muted/30 p-4 rounded-lg space-y-3">
                      <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-muted-foreground">Domicilio</span>
                          <div className="flex items-center gap-2">
                             <Switch checked={editNeedsDelivery} onCheckedChange={setEditNeedsDelivery} />
                             {editNeedsDelivery && (
                                <div className="relative">
                                    <span className="absolute left-2 top-1.5 text-xs text-muted-foreground">$</span>
                                    <Input 
                                        type="number" 
                                        className="h-8 w-24 pl-5 text-right font-mono" 
                                        value={editDeliveryCost} 
                                        onChange={(e) => setEditDeliveryCost(Number(e.target.value))}
                                    />
                                </div>
                             )}
                          </div>
                      </div>
                      <div className="flex justify-between items-center text-xl font-bold border-t pt-3">
                        <span>Total estimado:</span>
                        <span className="text-primary">${editTotal.toLocaleString('es-CO')}</span>
                      </div>
                   </div>
                </div>
              )}
            </CardContent>
          </Card>

          <ExtraConsumablesAdmin 
             orderId={order.id} 
             businessId={businessId || order.form_template.business_id} 
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
