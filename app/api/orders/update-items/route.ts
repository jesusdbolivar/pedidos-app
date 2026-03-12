// PASO 1 — API para actualizar items de un pedido (admin)
// Depende de: lib/supabase/server.ts, lib/supabase/admin.ts, lib/auth-server.ts
// Es importado por: components/orders/order-details-dialog.tsx

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { getCurrentUser, isAdmin } from '@/lib/auth-server'

interface ItemPayload {
  product_id: string
  quantity: number
  unit_price: number
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { orderId, items, delivery_cost, requires_delivery } = body as { orderId: string; items: ItemPayload[]; delivery_cost?: number | null; requires_delivery?: boolean }

    if (!orderId || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'orderId y al menos un item son requeridos' }, { status: 400 })
    }

    // Validate each item
    for (const item of items) {
      if (!item.product_id || typeof item.quantity !== 'number' || item.quantity < 1 || typeof item.unit_price !== 'number') {
        return NextResponse.json({ error: 'Cada item debe tener product_id, quantity >= 1 y unit_price válido' }, { status: 400 })
      }
    }

    const supabase = await createClient()

    // ── Authorization: verify the current user owns the business behind this order ──
    const { data: order, error: fetchError } = await supabase
      .from('orders')
      .select('id, form_template_id, form_data, form_template:form_templates(id, delivery_price, business:businesses(tenant_id))')
      .eq('id', orderId)
      .single()

    if (fetchError || !order) {
      return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 })
    }

    let business: any = null
    try {
      const formTemplate = (order as any).form_template
      if (Array.isArray(formTemplate)) {
        const ft = formTemplate[0]
        if (ft?.business && Array.isArray(ft.business)) business = ft.business[0]
        else if (ft?.business) business = ft.business
      } else if (formTemplate) {
        if (formTemplate.business && Array.isArray(formTemplate.business)) business = formTemplate.business[0]
        else business = formTemplate.business ?? null
      }
    } catch {
      business = null
    }

    if (!business && (order as any).form_template_id) {
      const { data: ft } = await supabase
        .from('form_templates')
        .select('business:businesses(tenant_id)')
        .eq('id', (order as any).form_template_id)
        .single()

      if (ft?.business && Array.isArray(ft.business)) {
        business = ft.business[0]
      }
    }

    const { user, tenant } = await getCurrentUser()
    if (!tenant || !user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const superAdmin = await isAdmin(user.id)
    if (!business || (!superAdmin && tenant.id !== business.tenant_id)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Use service client for mutations to bypass RLS
    const adminDb = createServiceClient()

    // ── Delete existing items ──
    const { error: deleteError } = await adminDb
      .from('order_items')
      .delete()
      .eq('order_id', orderId)

    if (deleteError) {
      return NextResponse.json({ error: 'Error al eliminar items existentes: ' + deleteError.message }, { status: 500 })
    }

    // ── Fetch product details for snapshot ──
    const productIds = items.map(i => i.product_id)
    const { data: products, error: productsError } = await adminDb
      .from('products')
      .select('id, name, price_normal')
      .in('id', productIds)

    if (productsError) {
      return NextResponse.json({ error: 'Error al obtener productos: ' + productsError.message }, { status: 500 })
    }

    const productsMap = new Map(products?.map(p => [p.id, p]) || [])

    // ── Insert new items with snapshot ──
    const newItems = items.map((item) => {
      const product = productsMap.get(item.product_id)
      return {
        order_id: orderId,
        product_id: item.product_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
        subtotal: item.unit_price * item.quantity,
        // Snapshot: copiar nombre y precio al momento del pedido
        snapshot_product_name: product?.name || '[Producto no encontrado]',
        snapshot_product_price: item.unit_price,
      }
    })

    const { error: insertError } = await adminDb
      .from('order_items')
      .insert(newItems)

    if (insertError) {
      return NextResponse.json({ error: 'Error al insertar nuevos items: ' + insertError.message }, { status: 500 })
    }

    // ── Update total_amount and form_data.costs on the order ──
    const itemsSubtotal = newItems.reduce((sum, i) => sum + i.subtotal, 0)
    const finalDeliveryCost = typeof delivery_cost === 'number' ? delivery_cost : 0
    const totalAmount = itemsSubtotal + finalDeliveryCost

    // Build updated form_data with new costs and delivery flag
    const currentFormData = (order as any).form_data || {}
    const updatedFormData = {
      ...currentFormData,
      contact_requiere_domicilio: requires_delivery ? 'Si' : 'No',
      costs: {
        subtotal: itemsSubtotal,
        delivery_cost: finalDeliveryCost,
        total: totalAmount,
      },
    }

    const { error: updateError } = await adminDb
      .from('orders')
      .update({ total_amount: totalAmount, form_data: updatedFormData })
      .eq('id', orderId)

    if (updateError) {
      return NextResponse.json({ error: 'Error al actualizar total: ' + updateError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, total_amount: totalAmount })
  } catch (_e) {
    return NextResponse.json({ error: _e instanceof Error ? _e.message : 'Error' }, { status: 500 })
  }
}
