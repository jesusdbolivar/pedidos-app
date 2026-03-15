import { NextResponse } from 'next/server'

// PASO 6 — Crear orden rápida desde módulo de órdenes
// Depende de: lib/auth-server.ts
// Es importado por: components/orders/quick-order-dialog.tsx

import { createClient } from '@/lib/supabase/server'
import { getCurrentUser, isAdmin } from '@/lib/auth-server'

type FulfillmentType = 'delivery' | 'pickup' | 'takeaway' | 'dine_in'

type QuickOrderPayload = {
  businessId: string
  formId: string
  selectedProducts: Record<string, number>
  customerData: {
    nombre?: string
    whatsapp?: string
    phone?: string
    direccion?: string
    contact_direccion?: string
    contact_requiere_domicilio?: 'Si' | 'No'
    fulfillment_type?: FulfillmentType
    delivery_date?: string
    delivery_time_slot?: string
    forma_de_pago?: string
    contact_enviar_correo?: string
    contact_email?: string
    observaciones?: string
    [key: string]: unknown
  }
}

function nowInputDate(): string {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function nowInputDateTime(): string {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hour = String(d.getHours()).padStart(2, '0')
  const minute = String(d.getMinutes()).padStart(2, '0')
  return `${year}-${month}-${day}T${hour}:${minute}`
}

export async function POST(request: Request) {
  try {
    const { user } = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const payload = (await request.json()) as QuickOrderPayload
    const { businessId, formId, selectedProducts, customerData } = payload

    if (!businessId || !formId) {
      return NextResponse.json({ error: 'Datos incompletos' }, { status: 400 })
    }

    const customerName = String(customerData?.nombre || '').trim()
    if (!customerName) {
      return NextResponse.json({ error: 'El nombre es obligatorio' }, { status: 400 })
    }

    const productEntries = Object.entries(selectedProducts || {}).filter(([, qty]) => Number(qty) > 0)
    if (productEntries.length === 0) {
      return NextResponse.json({ error: 'Selecciona al menos un producto' }, { status: 400 })
    }

    const supabase = await createClient()
    const isCurrentUserAdmin = await isAdmin(user.id)

    let businessQuery = supabase
      .from('businesses')
      .select('id, tenant_id')
      .eq('id', businessId)

    if (!isCurrentUserAdmin) {
      businessQuery = businessQuery.eq('tenant_id', user.id)
    }

    const { data: business, error: businessError } = await businessQuery.single()
    if (businessError || !business) {
      return NextResponse.json({ error: 'No autorizado para este negocio' }, { status: 403 })
    }

    const { data: formTemplate, error: formError } = await supabase
      .from('form_templates')
      .select('id, business_id, type, delivery_price, delivery_date_type')
      .eq('id', formId)
      .eq('business_id', businessId)
      .single()

    if (formError || !formTemplate) {
      return NextResponse.json({ error: 'Formulario no encontrado' }, { status: 404 })
    }

    const parsed = productEntries.map(([key, quantity]) => {
      const [productId, variantIdRaw] = key.split('::')
      const variantId = variantIdRaw && variantIdRaw !== 'base' ? variantIdRaw : null
      return { productId, variantId, quantity: Number(quantity) }
    })

    const productIdsMissingVariant = Array.from(new Set(
      parsed
        .filter((entry) => !entry.variantId)
        .map((entry) => entry.productId)
    ))

    if (productIdsMissingVariant.length > 0) {
      const { data: activeVariantsByProduct, error: activeVariantsError } = await supabase
        .from('product_variants')
        .select('product_id')
        .in('product_id', productIdsMissingVariant)
        .eq('is_active', true)

      if (activeVariantsError) {
        return NextResponse.json({ error: 'No se pudo validar variantes del producto' }, { status: 400 })
      }

      const productIdsWithActiveVariants = new Set((activeVariantsByProduct || []).map((row: any) => row.product_id))
      const invalidProductIds = productIdsMissingVariant.filter((productId) => productIdsWithActiveVariants.has(productId))

      if (invalidProductIds.length > 0) {
        return NextResponse.json({
          error: 'Debes seleccionar una variante para este producto',
          productsWithMissingVariant: invalidProductIds,
        }, { status: 400 })
      }
    }

    const productIds = Array.from(new Set(parsed.map((p) => p.productId)))
    const variantIds = Array.from(new Set(parsed.map((p) => p.variantId).filter(Boolean))) as string[]

    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('id, name, price_normal, price_wholesale')
      .in('id', productIds)
      .eq('business_id', businessId)

    if (productsError || !products) {
      return NextResponse.json({ error: 'No se pudieron cargar productos' }, { status: 400 })
    }

    let variantsById = new Map<string, { id: string; name: string | null; price_override: number | null }>()
    if (variantIds.length > 0) {
      const { data: variants, error: variantsError } = await supabase
        .from('product_variants')
        .select('id, name, price_override')
        .in('id', variantIds)

      if (variantsError) {
        return NextResponse.json({ error: 'No se pudieron cargar variantes' }, { status: 400 })
      }

      variantsById = new Map((variants || []).map((v: any) => [v.id, v]))
    }

    const productsById = new Map(products.map((p: any) => [p.id, p]))
    const orderId = crypto.randomUUID()

    const orderItems: any[] = []
    let subtotal = 0

    for (const entry of parsed) {
      const product = productsById.get(entry.productId)
      if (!product) {
        return NextResponse.json({ error: 'Producto inválido en selección' }, { status: 400 })
      }

      let unitPrice = formTemplate.type === 'wholesale'
        ? Number(product.price_wholesale || 0)
        : Number(product.price_normal || 0)

      let variantName: string | null = null
      if (entry.variantId) {
        const variant = variantsById.get(entry.variantId)
        if (variant) {
          variantName = variant.name || null
          if (variant.price_override !== null && variant.price_override !== undefined) {
            unitPrice = Number(variant.price_override)
          }
        }
      }

      const itemSubtotal = unitPrice * entry.quantity
      subtotal += itemSubtotal

      orderItems.push({
        order_id: orderId,
        product_id: entry.productId,
        variant_id: entry.variantId,
        variant_name_snapshot: variantName,
        unit_price_snapshot: unitPrice,
        quantity: entry.quantity,
        unit_price: unitPrice,
        subtotal: itemSubtotal,
        snapshot_product_name: product.name,
        snapshot_product_price: unitPrice,
      })
    }

    const fulfillmentType: FulfillmentType = (customerData.fulfillment_type || (customerData.contact_requiere_domicilio === 'Si' ? 'delivery' : 'takeaway')) as FulfillmentType
    const requiresDelivery = fulfillmentType === 'delivery'
    const deliveryCost = requiresDelivery ? Number(formTemplate.delivery_price || 0) : 0
    const total = subtotal + deliveryCost

    const fallbackDeliveryDate = formTemplate.delivery_date_type === 'date'
      ? nowInputDate()
      : nowInputDateTime()

    const deliveryDate = String(customerData.delivery_date || fallbackDeliveryDate)

    const { data: insertedOrder, error: orderError } = await supabase
      .from('orders')
      .insert({
        id: orderId,
        form_template_id: formTemplate.id,
        order_type: formTemplate.type,
        fulfillment_type: fulfillmentType,
        delivery_date: deliveryDate,
        delivery_date_type: formTemplate.delivery_date_type,
        total_amount: total,
        form_data: {
          ...customerData,
          contact: {
            nombre: customerName,
            whatsapp: customerData.whatsapp || customerData.phone || '',
            direccion: customerData.contact_direccion || customerData.direccion || '',
            requiere_domicilio: requiresDelivery,
            fulfillment_type: fulfillmentType,
            delivery_date: deliveryDate,
            delivery_time_slot: customerData.delivery_time_slot || '',
          },
          costs: {
            subtotal,
            delivery_cost: deliveryCost,
            total,
          },
        },
        status: 'pending',
      })
      .select('id, order_number')
      .single()

    if (orderError || !insertedOrder) {
      return NextResponse.json({ error: orderError?.message || 'No se pudo crear la orden' }, { status: 400 })
    }

    const { error: itemsError } = await supabase
      .from('order_items')
      .insert(orderItems)

    if (itemsError) {
      await supabase.from('orders').delete().eq('id', orderId)
      return NextResponse.json({ error: itemsError.message || 'No se pudieron crear los items' }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      orderId: insertedOrder.id,
      orderNumber: insertedOrder.order_number,
    })
  } catch (error: any) {
    return NextResponse.json({
      error: error?.message || 'Error inesperado al crear la orden rápida',
    }, { status: 500 })
  }
}
