'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { orderSchema, type OrderFormData } from '@/lib/validations/order'
import type { FormTemplate, FormField, Product } from '@/types/database'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Loader2, ChevronDown } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { ProductSelection } from './ProductSelection'
import { CustomerDataForm } from './CustomerDataForm'
import { ContactInfoSection } from './ContactInfoSection'
import { AdditionalFields } from './AdditionalFields'
import { addHours, format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

interface PublicOrderFormProps {
  form: FormTemplate & { business: any }
  fields: FormField[]
  products: Product[]
}

export function PublicOrderForm({ form, fields, products }: PublicOrderFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [selectedProducts, setSelectedProducts] = useState<Record<string, number>>({})
  const [isMounted, setIsMounted] = useState(false)
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null)
  const [currentStep, setCurrentStep] = useState<'products' | 'contact' | 'customer'>('products')
  const [isSummaryOpen, setIsSummaryOpen] = useState(false)
  
  // Filtrar solo campos personalizados (no bloqueados)
  const customFields = fields.filter(f => !f.is_locked)
  const [contactInfo, setContactInfo] = useState<{
    nombre: string
    whatsapp: string
    direccion: string
    requiere_domicilio: boolean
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
    formState: { errors },
    setValue,
    watch,
  } = useForm<OrderFormData>({
    resolver: zodResolver(orderSchema),
  })

  // Evitar hidratación de IDs generados por Radix UI
  useEffect(() => {
    setIsMounted(true)
  }, [])

  const calculateTotals = () => {
    let totalQuantity = 0
    let subtotal = 0

    Object.entries(selectedProducts).forEach(([productId, quantity]) => {
      if (quantity > 0) {
        const product = products.find(p => p.id === productId)
        if (product) {
          totalQuantity += quantity
          const price = form.type === 'wholesale' ? product.price_wholesale : product.price_normal
          subtotal += (price || 0) * quantity
        }
      }
    })

    const totalPrice = subtotal + (needsDelivery ? deliveryCost : 0)

    return { totalQuantity, subtotal, totalPrice }
  }

  const onSubmit = async (data: OrderFormData) => {
    const { totalQuantity, subtotal, totalPrice } = calculateTotals()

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
      const timeSlots = form.delivery_time_slots && form.delivery_time_slots.length > 0
        ? form.delivery_time_slots
        : [{ start: '07:00', end: '11:00' }, { start: '14:00', end: '19:00' }]

      const isInSlot = timeSlots.some(slot => {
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
        .select('max_orders_per_month')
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
                ).data?.map((b) => b.id) || []
              )
          ).data?.map((f) => f.id) || []
        )

      const maxOrders = features?.max_orders_per_month ?? 500
      if (maxOrders !== 0 && monthOrderCount !== null && monthOrderCount >= maxOrders) {
        throw new Error(`Este negocio ha alcanzado su límite de ${maxOrders} pedidos por mes. Por favor, intenta nuevamente el próximo mes.`)
      }

      // Subir comprobante de pago si existe
      let paymentProofUrl = null
      if (paymentProofFile) {
        const fileExt = paymentProofFile.name.split('.').pop()
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`
        const filePath = `payment-proofs/${form.business_id}/${fileName}`

        const { error: uploadError } = await supabase.storage
          .from('products')
          .upload(filePath, paymentProofFile)

        if (uploadError) throw uploadError

        const { data: { publicUrl } } = supabase.storage
          .from('products')
          .getPublicUrl(filePath)

        paymentProofUrl = publicUrl
      }

      // Crear o buscar el cliente
      const customerPhone = data.customer_data.phone || data.customer_data.telefono || ''
      const customerEmail = data.customer_data.contact_email || data.customer_data.email || data.customer_data.correo || null
      
      // Generamos los IDs localmente para evitar problemas de permisos con RETURNING
      const customerId = crypto.randomUUID()
      const orderId = crypto.randomUUID()
      
      const { error: customerError } = await supabase
        .from('customers')
        .insert({
          id: customerId,
          business_id: form.business_id,
          phone: customerPhone,
          email: customerEmail,
          custom_data: data.customer_data,
        })

      if (customerError) throw customerError

      // Crear el pedido
      const { error: orderError } = await supabase
        .from('orders')
        .insert({
          id: orderId,
          form_template_id: form.id,
          customer_id: customerId,
          order_type: form.type,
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
              delivery_cost: needsDelivery ? deliveryCost : 0,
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
        .map(([productId, quantity]) => {
          const product = products.find(p => p.id === productId)!
          const price = form.type === 'wholesale' ? product.price_wholesale : product.price_normal
          return {
            order_id: orderId,
            product_id: productId,
            quantity,
            unit_price: price || 0,
            subtotal: (price || 0) * quantity,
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
      } catch (err) {
        console.error('Error al enviar notificaciones:', err)
      }

      // Enviar correo de confirmación al cliente si lo solicitó
      console.log('📧 [FORM] Intentando enviar correo de confirmación para pedido:', orderId)
      try {
        const emailResponse = await fetch('/api/orders/send-confirmation-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId }),
        })
        const emailResult = await emailResponse.json()
        console.log('📧 [FORM] Respuesta del servidor:', emailResult)
        
        if (emailResult.sent) {
          console.log('✅ [FORM] Correo enviado exitosamente')
          toast.success('Correo de confirmación enviado a tu email')
        } else {
          console.log('ℹ️ [FORM] No se envió correo:', emailResult.message)
          // Mostrar advertencia si SMTP no está verificado
          if (!emailResult.success && emailResult.message?.includes('no está verificada')) {
            toast.warning('Pedido registrado exitosamente. El negocio te contactará pronto.')
          }
          // Loguear error SMTP
          if (emailResult.errorType === 'SMTP_AUTH_ERROR') {
            console.error('❌ Error SMTP:', emailResult.error)
          }
        }
      } catch (err) {
        console.error('❌ [FORM] Error al enviar correo de confirmación:', err)
        // No mostramos error al usuario, es opcional
      }

      toast.success('¡Pedido enviado exitosamente!')
      
      // Redirigir a página de confirmación usando la nueva estructura de URL
      // form.business debería tener el slug, aseguramos acceso seguro
      const businessSlug = form.business?.slug || 'unknown'
      router.push(`/f/${businessSlug}/${form.slug}/success?order=${orderNumber || orderId}`)
    } catch (error) {
      console.error('Error:', error)
      toast.error(error instanceof Error ? error.message : 'Error al enviar el pedido')
    } finally {
      setIsLoading(false)
    }
  }

  const { totalQuantity, subtotal, totalPrice } = calculateTotals()

  const handleContinueToContact = () => {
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
    
    setCurrentStep('contact')
  }

  const handleContactInfoComplete = (info: {
    nombre: string
    whatsapp: string
    direccion: string
    requiere_domicilio: boolean
    delivery_date: string
    delivery_time_slot: string
  }) => {
    setContactInfo(info)
    setNeedsDelivery(info.requiere_domicilio)
    if (info.requiere_domicilio) {
      setDeliveryCost(form.delivery_price || 0)
    } else {
      setDeliveryCost(0)
    }
    // Setear los valores en react-hook-form para que estén disponibles en onSubmit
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

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Paso 1: Selección de productos */}
      {currentStep === 'products' && (
        <>
          <ProductSelection
            products={products}
            selectedProducts={selectedProducts}
            setSelectedProducts={setSelectedProducts}
            formType={form.type}
            wholesaleMinQuantity={form.wholesale_min_total_quantity}
            totalQuantity={totalQuantity}
          />

          <div className="fixed inset-x-0 bottom-0 p-4 z-20">
            <div className="max-w-4xl mx-auto">
              <div className="flex flex-col items-end">
                <Collapsible open={isSummaryOpen} onOpenChange={setIsSummaryOpen}>
                  <CollapsibleContent>
                    <Card className="mb-2 shadow-xl border">
                      <CardContent className="space-y-1 pt-0 pb-2 px-4 text-xs">
                        <div className="flex justify-between">
                          <span>Total de productos:</span>
                          <span className="font-semibold">{totalQuantity}</span>
                        </div>
                        <div className="flex justify-between font-bold text-primary">
                          <span>Subtotal:</span>
                          <span>${subtotal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                        </div>
                      </CardContent>
                    </Card>
                  </CollapsibleContent>
                </Collapsible>

                <div className="w-full bg-white border rounded-lg shadow-lg p-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground">Total</span>
                    <span className="text-lg font-bold text-primary">${subtotal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button type="button" onClick={handleContinueToContact} disabled={totalQuantity === 0}>Continuar</Button>
                    <Button variant="ghost" size="sm" onClick={() => setIsSummaryOpen(s => !s)}>
                      <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${isSummaryOpen ? 'transform rotate-180' : ''}`} />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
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

          {/* Compact fixed summary bar */}
          <div className="fixed inset-x-0 bottom-0 p-4 z-20">
            <div className="max-w-4xl mx-auto">
              <div className="flex flex-col items-end">
                <Collapsible open={isSummaryOpen} onOpenChange={setIsSummaryOpen}>
                  <CollapsibleContent>
                    <Card className="mb-2 shadow-xl border">
                      <CardContent className="space-y-1 pt-0 pb-2 px-4 text-xs">
                        <div className="flex justify-between">
                          <span>Total de productos:</span>
                          <span className="font-semibold">{totalQuantity}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Subtotal:</span>
                          <span>${subtotal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                        </div>
                        {needsDelivery && (
                          <div className="flex justify-between">
                            <span>Costo de domicilio:</span>
                            <span>${deliveryCost.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                          </div>
                        )}
                        <div className="flex justify-between font-bold text-primary border-t pt-2">
                          <span>Total a pagar:</span>
                          <span>${totalPrice.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                        </div>
                      </CardContent>
                    </Card>
                  </CollapsibleContent>
                </Collapsible>

                <div className="w-full bg-white border rounded-lg shadow-lg p-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground">Total</span>
                    <span className="text-lg font-bold text-primary">${totalPrice.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button type="submit" disabled={isLoading}>{isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Enviar Pedido'}</Button>
                    <Button variant="ghost" size="sm" onClick={() => setIsSummaryOpen(s => !s)}>
                      <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${isSummaryOpen ? 'transform rotate-180' : ''}`} />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Paso 3: Datos del cliente y envío */}
      {currentStep === 'customer' && (
        <>
          <Button
            type="button"
            onClick={handleBackToContact}
            variant="outline"
            className="mb-4"
          >
            ← Volver a información de contacto
          </Button>

          <CustomerDataForm
            fields={customFields}
            register={register}
            errors={errors}
            setValue={setValue}
            watch={watch}
            form={form}
            setPaymentProofFile={setPaymentProofFile}
          />

          <div className="fixed inset-x-0 bottom-0 p-4 z-20">
            <div className="max-w-4xl mx-auto">
              <div className="flex flex-col items-end">
                <Collapsible open={isSummaryOpen} onOpenChange={setIsSummaryOpen}>
                  <CollapsibleContent>
                    <Card className="mb-2 shadow-xl border">
                      <CardContent className="space-y-1 pt-0 pb-2 px-4 text-xs">
                        <div className="flex justify-between">
                          <span>Total de productos:</span>
                          <span className="font-semibold">{totalQuantity}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Subtotal:</span>
                          <span>${subtotal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                        </div>
                        {needsDelivery && (
                          <div className="flex justify-between">
                            <span>Costo de domicilio:</span>
                            <span>${deliveryCost.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                          </div>
                        )}
                        <div className="flex justify-between font-bold text-primary border-t pt-2">
                          <span>Total a pagar:</span>
                          <span>${totalPrice.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                        </div>
                      </CardContent>
                    </Card>
                  </CollapsibleContent>
                </Collapsible>

                <div className="w-full bg-white border rounded-lg shadow-lg p-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground">Total</span>
                    <span className="text-lg font-bold text-primary">${totalPrice.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button type="submit" disabled={isLoading}>{isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Enviar Pedido'}</Button>
                    <Button variant="ghost" size="sm" onClick={() => setIsSummaryOpen(s => !s)}>
                      <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${isSummaryOpen ? 'transform rotate-180' : ''}`} />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </form>
  )
}
