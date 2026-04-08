'use client'

// PASO 2 — Fulfillment type en flujo de pedido público
// Depende de: components/public-forms/ContactInfoSection.tsx
// Es importado por: app/(public)/f/[businessSlug]/[formSlug]/page.tsx

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { orderSchema, type OrderFormData } from '@/lib/validations/order'
import type { FormTemplate, FormField, Product } from '@/types/database'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Loader2, ChevronDown, ChevronUp, ShoppingBag, ChevronLeft, ChevronRight, X, AlertTriangle } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { ProductSelection } from './ProductSelection'
import { ProductSelectionCustom } from './ProductSelectionCustom'
import type { CustomCardTemplate } from '@/types/database'
import { CustomerDataForm } from './CustomerDataForm'
import { ContactInfoSection } from './ContactInfoSection'
import { addHours } from 'date-fns'

interface PublicOrderFormProps {
  form: FormTemplate & { business: any }
  fields: FormField[]
  effectiveStatus?: 'open' | 'busy' | 'closed'
  isAutoClosedBySchedule?: boolean
}

export function PublicOrderForm({ form, fields, effectiveStatus = 'open', isAutoClosedBySchedule = false }: PublicOrderFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [selectedProducts, setSelectedProducts] = useState<Record<string, number>>({})
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null)
  const [currentStep, setCurrentStep] = useState<'products' | 'contact' | 'customer'>('products')
  const [isSummaryOpen, setIsSummaryOpen] = useState(false)
  const [isDesktopOpen, setIsDesktopOpen] = useState(true)
  // keep track of products that have been fetched by ProductSelection
  const [allProducts, setAllProducts] = useState<Product[]>([])
  // stable handler to merge incoming product pages; declared at top-level to keep hooks order stable
  const handleProductsChange = useCallback((list: Product[]) => {
    setAllProducts(prev => {
      const map = new Map<string, Product>()
      prev.forEach(p => map.set(p.id, p))
      let changed = false
      list.forEach(p => {
        const existing = map.get(p.id)
        if (!existing || JSON.stringify(existing) !== JSON.stringify(p)) {
          map.set(p.id, p)
          changed = true
        }
      })
      if (!changed) return prev
      return Array.from(map.values())
    })
  }, [])
  
  // Filtrar solo campos personalizados (no bloqueados)
  const customFields = fields.filter(f => !f.is_locked)
  const [contactInfo, setContactInfo] = useState<{
    nombre: string
    whatsapp: string
    direccion: string
    requiere_domicilio: boolean
    fulfillment_type: 'delivery' | 'pickup' | 'takeaway' | 'dine_in'
    delivery_date: string
    delivery_time_slot: string
  } | null>(null)
  const [needsDelivery, setNeedsDelivery] = useState(false)
  const [deliveryCost, setDeliveryCost] = useState(0)
  const router = useRouter()
  const supabase = createClient()

  const {
    register,
    handleSubmit,
    formState: { },
    setValue,
    watch,
  } = useForm<OrderFormData>({
    resolver: zodResolver(orderSchema),
  })

  const calculateTotals = () => {
    let totalQuantity = 0
    let subtotal = 0

    Object.entries(selectedProducts).forEach(([key, quantity]) => {
      if (quantity > 0) {
        const [productId, variantId] = key.split('::')
        const product = allProducts.find(p => p.id === productId)
        if (product) {
          totalQuantity += quantity
          let price = form.type === 'wholesale' ? product.price_wholesale : product.price_normal
          if (variantId && variantId !== 'base') {
            const variant = (product as any).variants?.find((v: any) => v.id === variantId)
            if (variant && variant.price_override !== null) {
              price = variant.price_override
            }
          }
          subtotal += (price || 0) * quantity
        }
      }
    })

    const totalPrice = subtotal + (needsDelivery ? deliveryCost : 0)

    return { totalQuantity, subtotal, totalPrice }
  }

  // Componente que renderiza la lista de productos seleccionados con nombre, cantidad y precio
  const OrderSummary = () => {
    const items = Object.entries(selectedProducts)
      .filter(([_, qty]) => qty > 0)
      .map(([key, qty]) => {
        const [productId, variantId] = key.split('::')
        const product = allProducts.find(p => p.id === productId)
        if (!product) return null
        let unitPrice = form.type === 'wholesale' ? product.price_wholesale : product.price_normal
        let name = product.name || 'Producto'
        if (variantId && variantId !== 'base') {
          const variant = (product as any).variants?.find((v: any) => v.id === variantId)
          if (variant) {
            name = `${name} (${variant.name})`
            if (variant.price_override !== null) unitPrice = variant.price_override
          }
        }
        
        return {
          id: key,
          name,
          quantity: qty,
          unitPrice: unitPrice || 0,
          lineTotal: (unitPrice || 0) * qty,
        }
      })

    if (items.length === 0) {
      return <div className="text-sm text-muted-foreground">No hay productos seleccionados</div>
    }

    return (
      <div className="space-y-2">
        {items.map((it) => (
          it && (
            <div key={it.id} className="flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0 flex items-center gap-3">
                <div className="font-medium text-sm truncate">{it.name}</div>
                <button
                  type="button"
                  onClick={() => removeProduct(it.id)}
                  aria-label={`Eliminar ${it.name}`}
                  className="text-red-600 hover:text-red-800 p-1 rounded"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="text-right">
                <div className="font-semibold text-sm">${it.lineTotal.toLocaleString('es-CO', { minimumFractionDigits: 0 })}</div>
                <div className="text-xs text-muted-foreground">${it.unitPrice.toLocaleString('es-CO', { minimumFractionDigits: 0 })} c/u</div>
              </div>
            </div>
          )
        ))}
      </div>
    )
  }

  const onSubmit = async (data: OrderFormData) => {
    // Verificar el estado actual del formulario en el servidor antes de enviar
    // (detecta cambios manuales del propietario y cierre por horario)
    try {
      const statusRes = await fetch(`/api/orders/check-form-status?formId=${form.id}`)
      const statusData = await statusRes.json()
      const currentStatus: string = statusData.status ?? 'closed'
      if (currentStatus !== 'open') {
        toast.error(
          currentStatus === 'busy'
            ? 'El formulario ha pausado los pedidos temporalmente. Por favor actualiza la página e intenta más tarde.'
            : 'El formulario ha cerrado mientras completabas el pedido. Por favor actualiza la página e intenta más tarde.'
        )
        return
      }
    } catch {
      // Si la petición falla, bloqueamos por seguridad
      toast.error('No se pudo verificar el estado del formulario. Verifica tu conexión e intenta de nuevo.')
      return
    }

    if (isFormBlocked) {
      toast.error('El formulario no está aceptando pedidos en este momento')
      return
    }

    const { totalQuantity, subtotal } = calculateTotals()

    const selectedFulfillment =
      data.customer_data.fulfillment_type ||
      data.fulfillment_type ||
      contactInfo?.fulfillment_type ||
      (needsDelivery ? 'delivery' : 'takeaway')
    const effectiveNeedsDelivery = selectedFulfillment === 'delivery'
    const effectiveDeliveryCost = effectiveNeedsDelivery ? (deliveryCost || form.delivery_price || 0) : 0
    const totalPrice = subtotal + effectiveDeliveryCost

    // Validar que haya al menos un producto
    if (totalQuantity === 0) {
      toast.error('Debes seleccionar al menos un producto')
      return
    }

    // Validar cantidad mínima para mayoristas
    if (form.type === 'wholesale' && form.wholesale_min_total_quantity) {
      if (totalQuantity < form.wholesale_min_total_quantity) {
        toast.error(`Pedido mínimo: ${form.wholesale_min_total_quantity} productos`)
        return
      }
    }

    if (!validateVariantSelections()) {
      return
    }

    // Validar fecha de entrega
    const deliveryDateTime = new Date(data.delivery_date)
    if (form.delivery_date_type === 'date') {
      // Para solo fecha, validar que sea hoy o en el futuro
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const selectedDate = new Date(data.delivery_date + 'T00:00')
      if (selectedDate < today) {
        toast.error('La fecha de entrega debe ser hoy o en el futuro')
        return
      }
    } else {
      // Para fecha y hora, validar horas mínimas de anticipación
      const minDateTime = addHours(new Date(), form.delivery_min_hours)
      if (deliveryDateTime < minDateTime) {
        const message = form.delivery_min_hours === 0 
          ? 'La fecha de entrega debe ser en el futuro'
          : `La entrega debe ser al menos ${form.delivery_min_hours} horas después`
        toast.error(message)
        return
      }
    }

    // Validar que la hora esté dentro de los horarios disponibles (solo para fecha y hora)
    if (form.delivery_date_type !== 'date') {
      const selectedTime = deliveryDateTime.getHours() * 60 + deliveryDateTime.getMinutes()
      // determine slots for the selected weekday using per-day schedule
      const dayNames: string[] = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday']
      const currentDay = dayNames[deliveryDateTime.getDay()]
      const slots = form.delivery_time_by_day?.[currentDay] || []

      // If no schedule exists for that day, do not block submission by slot validation.
      // In this case, minimum anticipation (validated above) is the only rule.
      if (slots.length === 0) {
        // continue without slot validation
      } else {

        const isInSlot = slots.some(slot => {
          const [startHour, startMin] = slot.start.split(':').map(Number)
          const [endHour, endMin] = slot.end.split(':').map(Number)
          const startMinutes = startHour * 60 + startMin
          const endMinutes = endHour * 60 + endMin === 0 ? 1440 : endHour * 60 + endMin
          return selectedTime >= startMinutes && selectedTime <= endMinutes
        })

        if (!isInSlot) {
          toast.error('La hora seleccionada no está dentro de los horarios de entrega disponibles')
          return
        }
      }
    }

    setIsLoading(true)

    try {
      // Verificar límite de pedidos por mes del tenant
      const { data: business } = await supabase
        .from('businesses')
        .select('tenant_id')
        .eq('id', form.business_id)
        .single()

      if (!business) throw new Error('Negocio no encontrado')

      const { data: features } = await supabase
        .from('feature_flags')
        .select('max_orders_per_month, additional_orders')
        .eq('tenant_id', business.tenant_id)
        .single()

      // Contar pedidos del mes actual para este tenant
      const startOfMonth = new Date()
      startOfMonth.setDate(1)
      startOfMonth.setHours(0, 0, 0, 0)

      const { count: monthOrderCount } = await supabase
        .from('orders')
        .select('*', { count: 'exact', head: true })
        .gte('created_at', startOfMonth.toISOString())
        .in(
          'form_template_id',
          (
            await supabase
              .from('form_templates')
              .select('id')
              .in(
                'business_id',
                (
                  await supabase
                    .from('businesses')
                    .select('id')
                    .eq('tenant_id', business.tenant_id)
                ).data?.map((b: any) => b.id) || []
              )
          ).data?.map((f: any) => f.id) || []
        )

      const maxOrders = features?.max_orders_per_month ?? 500
      const additionalPool = features?.additional_orders ?? 0

      // Si ya alcanzaron la cuota mensual, intentamos usar el pool adicional
      if (maxOrders !== 0 && monthOrderCount !== null && monthOrderCount >= maxOrders) {
        if (additionalPool <= 0) {
          throw new Error(`Este negocio ha alcanzado su límite de ${maxOrders} pedidos por mes y no tiene pedidos adicionales disponibles.`)
        }

        // Descontar 1 pedido del pool adicional antes de crear el pedido
        const { error: decError } = await supabase
          .from('feature_flags')
          .update({ additional_orders: additionalPool - 1, updated_at: new Date().toISOString() })
          .eq('tenant_id', business.tenant_id)
        if (decError) throw decError
      }

      // Subir comprobante de pago si existe
      let paymentProofUrl = null
      if (paymentProofFile) {
        const fileExt = paymentProofFile.name.split('.').pop()
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`
        const filePath = `payment-proofs/${form.business_id}/${fileName}`

        const { error: uploadError } = await supabase.storage
          .from('payment-proofs')
          .upload(filePath, paymentProofFile)

        if (uploadError) throw uploadError

        const { data: { publicUrl } } = supabase.storage
          .from('payment-proofs')
          .getPublicUrl(filePath)

        paymentProofUrl = publicUrl
      }

      const orderId = crypto.randomUUID()

      // Crear el pedido (los datos del cliente se guardan en form_data)
      const { error: orderError } = await supabase
        .from('orders')
        .insert({
          id: orderId,
          form_template_id: form.id,
          order_type: form.type,
          fulfillment_type: selectedFulfillment,
          delivery_date: data.delivery_date,
          delivery_date_type: form.delivery_date_type,
          total_amount: totalPrice,
          form_data: {
            ...data.customer_data,
            observaciones: data.observaciones,
            delivery_time_slot: data.delivery_time_slot,
            contact: contactInfo,
            costs: {
              subtotal,
              delivery_cost: effectiveDeliveryCost,
              total: totalPrice,
            },
          },
          payment_proof_url: paymentProofUrl,
          status: 'pending',
        })

      if (orderError) throw orderError

      // Crear los items del pedido
      const orderItems = Object.entries(selectedProducts)
        .filter(([_, quantity]) => quantity > 0)
        .map(([key, quantity]) => {
          const [productId, variantId] = key.split('::')
          const product = allProducts.find(p => p.id === productId)!
          let price = form.type === 'wholesale' ? product.price_wholesale : product.price_normal
          
          let variantName = null;
          let activeVariantId = null;
          
          if (variantId && variantId !== 'base') {
            activeVariantId = variantId;
            const variant = (product as any).variants?.find((v: any) => v.id === variantId)
            if (variant) {
              variantName = variant.name;
              if (variant.price_override !== null) price = variant.price_override;
            }
          }

          return {
            order_id: orderId,
            product_id: productId,
            variant_id: activeVariantId,
            variant_name_snapshot: variantName,
            unit_price_snapshot: price || 0,
            quantity,
            unit_price: price || 0,
            subtotal: (price || 0) * quantity,
            snapshot_product_name: product.name,
            snapshot_product_price: price || 0,
          }
        })

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(orderItems)

      if (itemsError) throw itemsError

      // Enviar notificaciones y obtener número de pedido real
      let orderNumber = null
      try {
        const response = await fetch('/api/notifications/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId }),
        })
        const result = await response.json()
        if (result.orderNumber) {
          orderNumber = result.orderNumber
        }
      } catch (_err) {
        console.error('Error al enviar notificaciones:', _err)
      }

      // Enviar correo de confirmación al cliente si lo solicitó
      
      try {
        const emailResponse = await fetch('/api/orders/send-confirmation-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId }),
        })
        const emailResult = await emailResponse.json()
        
        
        if (emailResult.sent) {
          
          toast.success('Correo de confirmación enviado a tu email')
        } else {
          
          // Mostrar advertencia si SMTP no está verificado
          if (!emailResult.success && emailResult.message?.includes('no está verificada')) {
            toast.warning('Pedido registrado exitosamente. El negocio te contactará pronto.')
          }
          // Loguear error SMTP
          if (emailResult.errorType === 'SMTP_AUTH_ERROR') {
            console.error('❌ Error SMTP:', emailResult.error)
          }
        }
      } catch (_err) {
        console.error('❌ [FORM] Error al enviar correo de confirmación:', _err)
        // No mostramos error al usuario, es opcional
      }

      toast.success('¡Pedido enviado exitosamente!')
      
      // Redirigir a página de confirmación usando la nueva estructura de URL
      // form.business puede venir embebido o no; intentamos sacar slug de varias maneras
      let businessSlug = 'unknown'
      if (form.business) {
        if (typeof form.business === 'string') {
          businessSlug = form.business
        } else if (Array.isArray(form.business)) {
          businessSlug = form.business[0]?.slug || 'unknown'
        } else if (form.business.slug) {
          businessSlug = form.business.slug
        }
      }
      if (businessSlug === 'unknown') {
        console.warn('No se encontró slug de negocio en form.business, usando fallback')
      }
      router.push(`/f/${businessSlug}/${form.slug}/success?order=${orderNumber || orderId}`)
    } catch (_error) {
      console.error('Error:', _error)
      toast.error(_error instanceof Error ? _error.message : 'Error al enviar el pedido')
    } finally {
      setIsLoading(false)
    }
  }

  const { totalQuantity, subtotal, totalPrice } = calculateTotals()

  const validateVariantSelections = () => {
    const missingVariantProducts = new Set<string>()

    Object.entries(selectedProducts)
      .filter(([_, quantity]) => quantity > 0)
      .forEach(([key]) => {
        const [productId, variantId] = key.split('::')
        const product = allProducts.find(p => p.id === productId)
        if (!product) return

        const variants = ((product as any).variants || []).filter((v: any) => v?.is_active !== false)
        if (variants.length > 0 && (!variantId || variantId === 'base')) {
          missingVariantProducts.add(product.name)
        }
      })

    if (missingVariantProducts.size > 0) {
      const productList = Array.from(missingVariantProducts).slice(0, 2).join(', ')
      const suffix = missingVariantProducts.size > 2 ? '...' : ''
      toast.error(`Debes seleccionar una variante para: ${productList}${suffix}`)
      return false
    }

    return true
  }

  const handleContinueToContact = () => {
    if (isFormBlocked) {
      toast.error('El formulario no está aceptando pedidos en este momento')
      return
    }
    if (totalQuantity === 0) {
      toast.error('Debes seleccionar al menos un producto')
      return
    }
    
    if (form.type === 'wholesale' && form.wholesale_min_total_quantity) {
      if (totalQuantity < form.wholesale_min_total_quantity) {
        toast.error(`Pedido mínimo: ${form.wholesale_min_total_quantity} productos`)
        return
      }
    }

    if (!validateVariantSelections()) {
      return
    }
    
    setCurrentStep('contact')
  }

  const handleContactInfoComplete = (info: {
    nombre: string
    whatsapp: string
    direccion: string
    requiere_domicilio: boolean
    fulfillment_type: 'delivery' | 'pickup' | 'takeaway' | 'dine_in'
    delivery_date: string
    delivery_time_slot: string
  }) => {
    setContactInfo(info)
    const needsDelivery = info.fulfillment_type === 'delivery'
    setNeedsDelivery(needsDelivery)
    if (needsDelivery) {
      setDeliveryCost(form.delivery_price || 0)
    } else {
      setDeliveryCost(0)
    }
    // Setear los valores en react-hook-form para que estén disponibles en onSubmit
    setValue('fulfillment_type', info.fulfillment_type)
    setValue('delivery_date', info.delivery_date)
    setValue('delivery_time_slot', info.delivery_time_slot)
    
    // Si hay campos personalizados, continuar al siguiente paso
    if (customFields.length > 0) {
      setCurrentStep('customer')
    }
    // Si no hay campos personalizados, el botón llamará directamente a onSubmitDirect
  }

  const handleBackToProducts = () => {
    setCurrentStep('products')
  }

  const handleBackToContact = () => {
    setCurrentStep('contact')
  }

  const clearSelectedProducts = () => {
    setSelectedProducts({})
    toast.success('Productos eliminados')
  }

  const removeProduct = (productId: string) => {
    setSelectedProducts(prev => {
      const copy = { ...prev }
      delete copy[productId]
      return copy
    })
    toast.success('Producto eliminado')
  }

  // Componente de pestaña móvil con resumen expandible
  const MobileSummaryBar = () => (
    <div className="md:hidden fixed inset-x-0 bottom-0 z-50 pb-safe">
      {/* Resumen expandible */}
      <AnimatePresence initial={false}>
        {isSummaryOpen && (
          <motion.div
            key="mobile-summary"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            style={{ overflow: 'hidden' }}
          >
            <div className="px-2 sm:px-3">
              <div className="max-w-lg mx-auto sm:max-w-3xl">
                <Card className="mb-0 shadow-sm border border-b-0 rounded-b-none bg-card/95 backdrop-blur-sm">
                  <CardContent className="p-2 sm:p-3 space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground mb-2 pb-2 border-b">
                      <ShoppingBag className="h-4 w-4" />
                      <span className="text-sm font-medium">Resumen del pedido</span>
                    </div>

                    <div className="space-y-2">
                      <div className="max-h-56 overflow-y-auto pr-2">
                        <OrderSummary />
                      </div>
                    </div>

                    <div className="flex justify-between items-center text-sm pt-2">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span className="font-semibold">${subtotal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                    </div>

                    {needsDelivery && (
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Domicilio</span>
                        <span className="font-semibold">${deliveryCost.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                      </div>
                    )}
                    {needsDelivery && (
                      <div className="text-xs text-muted-foreground mt-1 italic">
                        Precio base. El costo final puede variar según la zona de entrega, horario u otras condiciones.
                      </div>
                    )}

                    <div className="flex justify-between items-center pt-2 mt-2 border-t-2 border-primary/20">
                      <span className="text-base font-semibold">Total</span>
                      <span className="text-xl font-bold text-primary">${totalPrice.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pestaña de acción */}
      <div className="px-2 sm:px-3">
        <div className="max-w-lg mx-auto sm:max-w-3xl">
          <div className={`flex items-center justify-between gap-2 bg-card/95 backdrop-blur-sm border border-b-0 border-border shadow-lg px-3 py-2 ${isSummaryOpen ? '' : 'rounded-t-xl'}`}>
            {/* Precio + toggle resumen */}
            <button
              type="button"
              onClick={() => setIsSummaryOpen(!isSummaryOpen)}
              className="flex items-center gap-2 touch-manipulation active:scale-95"
            >
              {isSummaryOpen ? (
                <ChevronDown className="h-4 w-4 text-primary" />
              ) : (
                <ChevronUp className="h-4 w-4 text-primary" />
              )}
              <div className="flex flex-col items-start">
                <span className="text-sm font-bold text-primary leading-tight">
                  ${totalPrice.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                </span>
                <span className="text-[11px] text-muted-foreground leading-none">
                  {totalQuantity} {totalQuantity === 1 ? 'producto' : 'productos'}
                </span>
              </div>
            </button>

            {/* Botón de acción según el paso */}
            {currentStep === 'products' && (
              <Button
                type="button"
                onClick={handleContinueToContact}
                disabled={totalQuantity === 0 || isFormBlocked}
                size="lg"
                className="min-h-[36px] sm:min-h-[44px] px-3 sm:px-6 touch-manipulation flex-shrink-0 text-sm sm:text-base font-semibold"
              >
                Continuar
              </Button>
            )}

            {currentStep === 'customer' && (
              <Button
                type="submit"
                disabled={isLoading || isFormBlocked}
                size="lg"
                className="min-h-[36px] sm:min-h-[44px] px-3 sm:px-6 touch-manipulation flex-shrink-0 text-sm sm:text-base font-semibold"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin mr-2" />
                    Enviando...
                  </>
                ) : (
                  'Enviar Pedido'
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )

  const isFormBlocked = effectiveStatus !== 'open'

  return (
    <>
      {/* Agregar padding bottom para evitar que el contenido quede detrás de la barra fija */}
      <div className="pb-32 sm:pb-36">
        {/* Banner de aviso cuando el formulario no está abierto */}
        {effectiveStatus === 'busy' && (
          <div className="mb-6 rounded-lg border border-orange-200 bg-orange-50 p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-orange-600 mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="font-semibold text-orange-800">Pedidos pausados temporalmente</h3>
                <p className="text-sm text-orange-700 mt-1">
                  En este momento no estamos aceptando nuevos pedidos. Puedes explorar nuestro catálogo y volver más tarde.
                </p>
              </div>
            </div>
          </div>
        )}
        {effectiveStatus === 'closed' && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="font-semibold text-red-800">Formulario cerrado</h3>
                <p className="text-sm text-red-700 mt-1">
                  Este formulario no está aceptando pedidos en este momento. Puedes ver el catálogo de productos.
                  {isAutoClosedBySchedule && ' Vuelve durante nuestro horario de atención.'}
                </p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Paso 1: Selección de productos */}
          {currentStep === 'products' && (
            form.default_view_mode === 'custom' && form.custom_card_template ? (
              <ProductSelectionCustom
                businessId={form.business_id}
                formTemplateId={form.id}
                selectedProducts={selectedProducts}
                setSelectedProducts={setSelectedProducts}
                formType={form.type}
                wholesaleMinQuantity={form.wholesale_min_total_quantity}
                totalQuantity={totalQuantity}
                onProductsChange={handleProductsChange}
                customCardTemplate={form.custom_card_template as CustomCardTemplate}
              />
            ) : (
              <ProductSelection
                businessId={form.business_id}
                formTemplateId={form.id}
                selectedProducts={selectedProducts}
                setSelectedProducts={setSelectedProducts}
                formType={form.type}
                wholesaleMinQuantity={form.wholesale_min_total_quantity}
                totalQuantity={totalQuantity}
                onProductsChange={handleProductsChange}
                initialViewMode={form.default_view_mode === 'custom' ? 'grid' : (form.default_view_mode ?? 'grid')}
              />
            )
          )}

          {/* Paso 2: Información de contacto */}
          {currentStep === 'contact' && (
            <>
              <ContactInfoSection
                deliveryPrice={form.delivery_price || 0}
                form={form}
                onComplete={handleContactInfoComplete}
                onBack={handleBackToProducts}
                initialData={contactInfo || undefined}
                hasCustomFields={customFields.length > 0}
                isSubmitting={isLoading}
                onSubmitDirect={() => handleSubmit(onSubmit)()}
                showPaymentProof={form.show_payment_proof}
                setPaymentProofFile={setPaymentProofFile}
                register={register}
                setValue={setValue as any}
                watch={watch as any}
                onDeliveryChange={(needsDelivery, cost) => {
                  setNeedsDelivery(needsDelivery)
                  setDeliveryCost(cost)
                }}
              />
            </>
          )}

          {/* Paso 3: Datos del cliente y envío */}
          {currentStep === 'customer' && (
            <>
              <Button
                type="button"
                onClick={handleBackToContact}
                variant="outline"
                size="lg"
                className="mb-4 min-h-[44px] touch-manipulation"
              >
                ← Volver a información de contacto
              </Button>

              <CustomerDataForm
                fields={customFields}
                setValue={setValue}
                watch={watch}
                setPaymentProofFile={setPaymentProofFile}
              />
            </>
          )}
        </form>
      </div>

      {/* Resumen para escritorio: aparece en pantallas md+ como tarjeta fija (ocultable) */}
      <div
        className={`hidden md:block fixed top-24 right-6 w-96 z-40 transform transition-transform duration-300 ease-in-out ${isDesktopOpen ? 'translate-x-0' : 'translate-x-[calc(100%+1.5rem)]'}`}
      >
        <Card className="shadow-sm border bg-card/95">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2"><ShoppingBag className="h-4 w-4" />Resumen</CardTitle>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearSelectedProducts}
                  aria-label="Eliminar todos los productos"
                  className="p-2 rounded-md hover:bg-muted/60 text-red-600"
                >
                  <X className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={isDesktopOpen ? 'Ocultar resumen' : 'Mostrar resumen'}
                  onClick={() => setIsDesktopOpen(!isDesktopOpen)}
                  className="ml-2 p-2 rounded-md hover:bg-muted/60"
                >
                  {isDesktopOpen ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-3 space-y-3 text-sm">
            <div className="max-h-80 overflow-y-auto pr-2">
              <OrderSummary />
            </div>
            <div className="flex justify-between items-center text-sm pt-1 border-t pt-2">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-semibold">${subtotal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
            </div>
            {needsDelivery && (
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Domicilio</span>
                <span className="font-semibold">${deliveryCost.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
              </div>
            )}
            <div className="flex justify-between items-center pt-3 border-t-2 border-primary/20">
              <span className="text-base font-semibold">Total</span>
              <span className="text-xl font-bold text-primary">${totalPrice.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
            </div>

            {currentStep === 'products' && (
              <Button
                type="button"
                onClick={handleContinueToContact}
                disabled={totalQuantity === 0 || isFormBlocked}
                size="lg"
                className="w-full mt-2"
              >
                Continuar
              </Button>
            )}

            {currentStep === 'customer' && (
              <Button
                type="submit"
                disabled={isLoading || isFormBlocked}
                size="lg"
                className="w-full mt-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin mr-2" />
                    Enviando...
                  </>
                ) : (
                  'Enviar Pedido'
                )}
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tab para abrir resumen cuando está oculto (visible en md+) */}
      {!isDesktopOpen && (
        <button
          type="button"
          onClick={() => setIsDesktopOpen(true)}
          className="hidden md:flex fixed right-0 top-1/3 z-50 px-2 py-4 rounded-l-lg bg-primary/10 backdrop-blur-sm border-l border-t border-b border-primary/20 shadow-lg hover:bg-primary/20 hover:border-primary/30 transition-all hover:px-3 group"
          aria-label="Mostrar resumen del pedido"
        >
          <div className="flex flex-col items-center gap-2">
            <ChevronLeft className="h-5 w-5 text-primary group-hover:scale-110 transition-transform" />
            <div className="flex flex-col items-center gap-1">
              <div style={{ writingMode: 'vertical-rl' }} className="rotate-180 text-xs font-bold text-primary whitespace-nowrap">
                ${totalPrice.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
              </div>
              <ShoppingBag className="h-4 w-4 text-primary/70 mt-1" />
              <div style={{ writingMode: 'vertical-rl' }} className="rotate-180 text-[10px] text-muted-foreground whitespace-nowrap">
                {totalQuantity}
              </div>
            </div>
          </div>
        </button>
      )}

      {/* Barra de resumen móvil mejorada */}
      <MobileSummaryBar />
    </>
  )
}
