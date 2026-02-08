'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { orderSchema, type OrderFormData } from '@/lib/validations/order'
import type { FormTemplate, FormField, Product } from '@/types/database'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { ProductSelection } from './ProductSelection'
import { CustomerDataForm } from './CustomerDataForm'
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
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null)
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

  const calculateTotals = () => {
    let totalQuantity = 0
    let totalPrice = 0

    Object.entries(selectedProducts).forEach(([productId, quantity]) => {
      if (quantity > 0) {
        const product = products.find(p => p.id === productId)
        if (product) {
          totalQuantity += quantity
          const price = form.type === 'wholesale' ? product.price_wholesale : product.price_normal
          totalPrice += (price || 0) * quantity
        }
      }
    })

    return { totalQuantity, totalPrice }
  }

  const onSubmit = async (data: OrderFormData) => {
    const { totalQuantity, totalPrice } = calculateTotals()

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

    // Validar fecha de entrega (debe ser al menos delivery_min_hours en el futuro)
    const deliveryDateTime = parseISO(data.delivery_date)
    const minDateTime = addHours(new Date(), form.delivery_min_hours)
    if (deliveryDateTime < minDateTime) {
      toast.error(`La entrega debe ser al menos ${form.delivery_min_hours} horas después`)
      return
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

      const maxOrders = features?.max_orders_per_month || 500
      if (monthOrderCount !== null && monthOrderCount >= maxOrders) {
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
      const customerEmail = data.customer_data.email || data.customer_data.correo || null
      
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
          total_amount: totalPrice,
          form_data: {
            ...data.customer_data,
            delivery_time_slot: data.delivery_time_slot,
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

  const { totalQuantity, totalPrice } = calculateTotals()

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <ProductSelection
        products={products}
        selectedProducts={selectedProducts}
        setSelectedProducts={setSelectedProducts}
        formType={form.type}
      />

      <CustomerDataForm
        fields={fields}
        register={register}
        errors={errors}
        setValue={setValue}
        watch={watch}
        form={form}
        setPaymentProofFile={setPaymentProofFile}
      />

      <Card className="sticky bottom-4 shadow-xl border-2">
        <CardHeader>
          <CardTitle>Resumen del Pedido</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex justify-between text-lg">
            <span>Total de productos:</span>
            <span className="font-bold">{totalQuantity}</span>
          </div>
          <div className="flex justify-between text-2xl font-bold text-primary">
            <span>Total a pagar:</span>
            <span>${totalPrice.toFixed(2)}</span>
          </div>

          {form.type === 'wholesale' && form.wholesale_min_total_quantity && (
            <p className="text-sm text-muted-foreground">
              Pedido mínimo: {form.wholesale_min_total_quantity} productos
              {totalQuantity < form.wholesale_min_total_quantity && (
                <span className="text-red-500 block">
                  Te faltan {form.wholesale_min_total_quantity - totalQuantity} productos
                </span>
              )}
            </p>
          )}

          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={isLoading || totalQuantity === 0}
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Enviar Pedido
          </Button>
        </CardContent>
      </Card>
    </form>
  )
}
