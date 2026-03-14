// PASO 1 — API para actualizar items de un pedido (admin)
// Depende de: lib/supabase/server.ts, lib/supabase/admin.ts, lib/auth-server.ts
// Es importado por: components/orders/order-details-dialog.tsx

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { getCurrentUser, isAdmin } from '@/lib/auth-server'

interface ItemPayload {
  product_id: string
  variant_id?: string | null
  quantity: number
  unit_price: number // UI sends the price, but DB trigger might override it. It's safer to let trigger handle price if variant is present, but for now we pass what UI sees.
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
      if (!item.product_id || typeof item.quantity !== 'number' || item.quantity < 1) {
        return NextResponse.json({ error: 'Cada item debe tener product_id y quantity >= 1' }, { status: 400 })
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
    // Note: This is destructive. It removes previous items. 
    // Ideally we should soft-delete or handle diffs, but for simple "save state" editing, this works.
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
      .select('id, name')
      .in('id', productIds)

    if (productsError) {
      return NextResponse.json({ error: 'Error al obtener productos: ' + productsError.message }, { status: 500 })
    }

    const productsMap = new Map(products?.map(p => [p.id, p]) || [])

    // ── Insert new items with snapshot ──
    // Note: The database trigger will recalculate unit_price and snapshot_product_price/name
    // BUT we should pass the product_id and variants correctly.
    // We pass unit_price as fallback or for reference, but the trigger is authoritative on pricing logic usually.
    // However, the trigger I wrote uses unit_price if provided? No, it overrides it:
    // "NEW.unit_price := v_final_price;"
    // So the UI price is actually ignored by the DB trigger logic I wrote earlier?
    // Let's checking the trigger logic again...
    // "v_final_price := COALESCE(v_variant.price_override, v_base_price);"
    // Yes, the trigger enforces the catalog price. This might be annoying if admin wants to give a discount manually.
    // For now, let's assume strict catalog pricing is desired as per the trigger.

    // If we want to allow manual price overrides, we'd need to modify the trigger to accept an override flag or similar.
    // But for this task, the request is about fixing variants not appearing.

    const newItems = items.map((item) => {
      const product = productsMap.get(item.product_id)
      return {
        order_id: orderId,
        product_id: item.product_id,
        variant_id: item.variant_id || null, // Pass variant_id!
        quantity: item.quantity,
        unit_price: item.unit_price, // Will likely be overwritten by trigger
        subtotal: item.unit_price * item.quantity, // Will be overwritten by trigger
        // Snapshot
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

    // ── Recalculate total from DB ──
    // Since the trigger changes prices, we should fetch the inserted items to get the real subtotal.
    const { data: insertedItems, error: fetchInsertedError } = await adminDb
      .from('order_items')
      .select('subtotal')
      .eq('order_id', orderId)
    
    let itemsSubtotal = 0
    if (!fetchInsertedError && insertedItems) {
      itemsSubtotal = insertedItems.reduce((sum, i) => sum + (i.subtotal ?? 0), 0)
    } else {
       // Fallback to UI values if fetch fails (unlikely)
       itemsSubtotal = newItems.reduce((sum, i) => sum + i.subtotal, 0)
    }

    // ── Update total_amount and form_data.costs on the order ──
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
