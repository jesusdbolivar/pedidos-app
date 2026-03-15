import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { requirePermission } from '@/lib/rbac/require-permission'
import { handleStatusChange } from '@/app/actions/inventory'

const STATUS_FLOW = ['pending', 'confirmed', 'preparing', 'ready', 'delivered', 'completed'] as const
const NEGATIVE_STATUSES = new Set(['cancelled'])
const ALLOWED_STATUSES = new Set([
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'delivered',
  'completed',
  'cancelled',
])

function statusRank(status: string | undefined | null): number {
  if (!status) return -1
  if (NEGATIVE_STATUSES.has(status)) return -1
  return STATUS_FLOW.indexOf(status as any)
}

function hasReachedDeduction(status: string | undefined | null, deductionStatus: string): boolean {
  const threshold = statusRank(deductionStatus)
  const current = statusRank(status)
  if (threshold < 0 || current < 0) return false
  return current >= threshold
}

type StockShortage = {
  itemType: 'ingredient' | 'consumable'
  itemId: string
  itemName: string
  required: number
  available: number
  unit: 'g' | 'ml' | 'unit'
}

async function findOrderStockShortages(
  supabase: Awaited<ReturnType<typeof createClient>>,
  orderId: string,
  businessId: string
): Promise<StockShortage[]> {
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .select('fulfillment_type')
    .eq('id', orderId)
    .single()

  if (orderError) {
    throw new Error('No se pudo consultar el pedido para validar inventario')
  }

  const { data: items, error: itemsError } = await supabase
    .from('order_items')
    .select('product_id, variant_id, quantity')
    .eq('order_id', orderId)

  if (itemsError) {
    throw new Error('No se pudieron consultar los items de la orden')
  }

  const ingredientsToDeduct: Record<string, number> = {}
  const consumablesToDeduct: Record<string, number> = {}

  for (const item of items || []) {
    if (!item.product_id) continue

    let queryIng = supabase
      .from('product_ingredients')
      .select('ingredient_id, quantity_in_base_unit')
      .eq('product_id', item.product_id)

    if (item.variant_id) {
      queryIng = queryIng.or(`variant_id.eq.${item.variant_id},variant_id.is.null`)
    } else {
      queryIng = queryIng.is('variant_id', null)
    }

    const { data: ingData } = await queryIng
    if (ingData) {
      const resolvedIngredients = (() => {
        if (!item.variant_id) return ingData.filter((r: any) => Number(r.quantity_in_base_unit || 0) > 0)

        const variantRows = ingData.filter((r: any) => r.variant_id === item.variant_id)
        const overriddenIds = new Set(variantRows.map((r: any) => r.ingredient_id))
        const baseRows = ingData.filter((r: any) => r.variant_id == null && !overriddenIds.has(r.ingredient_id))
        return [...baseRows, ...variantRows].filter((r: any) => Number(r.quantity_in_base_unit || 0) > 0)
      })()

      for (const ing of resolvedIngredients as any[]) {
        if (!ingredientsToDeduct[ing.ingredient_id]) ingredientsToDeduct[ing.ingredient_id] = 0
        ingredientsToDeduct[ing.ingredient_id] += Number(ing.quantity_in_base_unit) * item.quantity
      }
    }

    let queryCons = supabase
      .from('product_consumables')
      .select('consumable_id, consumable_quantity, applies_to_product_qty, applies_on')
      .eq('product_id', item.product_id)

    if (item.variant_id) {
      queryCons = queryCons.or(`variant_id.eq.${item.variant_id},variant_id.is.null`)
    } else {
      queryCons = queryCons.is('variant_id', null)
    }

    const { data: consData } = await queryCons
    if (consData) {
      const resolvedConsumables = (() => {
        if (!item.variant_id) return consData.filter((r: any) => Number(r.consumable_quantity || 0) > 0)

        const variantRows = consData.filter((r: any) => r.variant_id === item.variant_id)
        const overriddenIds = new Set(variantRows.map((r: any) => r.consumable_id))
        const baseRows = consData.filter((r: any) => r.variant_id == null && !overriddenIds.has(r.consumable_id))
        return [...baseRows, ...variantRows].filter((r: any) => Number(r.consumable_quantity || 0) > 0)
      })()

      const fulfillmentType = order?.fulfillment_type || 'takeaway'
      for (const cons of resolvedConsumables as any[]) {
        const appliesOn: string[] = Array.isArray(cons.applies_on) 
          ? cons.applies_on 
          : [cons.applies_on as string];
          
        if (appliesOn.includes('always') || appliesOn.includes(fulfillmentType)) {
          const itemsNeeded = Math.ceil(item.quantity / (Number(cons.applies_to_product_qty) || 1));
          const qtyToApply = itemsNeeded * (Number(cons.consumable_quantity) || 1);
          
          if (!consumablesToDeduct[cons.consumable_id]) consumablesToDeduct[cons.consumable_id] = 0
          consumablesToDeduct[cons.consumable_id] += qtyToApply
        }
      }
    }
  }

  const shortages: StockShortage[] = []

  const ingredientIds = Object.keys(ingredientsToDeduct)
  if (ingredientIds.length > 0) {
    const { data: ingredients } = await supabase
      .from('ingredients')
      .select('id, name, stock_in_base_unit, unit_type:unit_types(base_unit)')
      .in('id', ingredientIds)
      .eq('business_id', businessId)

    for (const ing of ingredients || []) {
      const required = ingredientsToDeduct[ing.id] || 0
      const available = Number(ing.stock_in_base_unit || 0)
      if (required > available) {
        shortages.push({
          itemType: 'ingredient',
          itemId: ing.id,
          itemName: ing.name,
          required,
          available,
          unit: ((ing as any).unit_type?.base_unit || 'g') as 'g' | 'ml' | 'unit',
        })
      }
    }
  }

  const consumableIds = Object.keys(consumablesToDeduct)
  if (consumableIds.length > 0) {
    const { data: consumables } = await supabase
      .from('consumables')
      .select('id, name, stock_units')
      .in('id', consumableIds)
      .eq('business_id', businessId)

    for (const cons of consumables || []) {
      const required = consumablesToDeduct[cons.id] || 0
      const available = Number(cons.stock_units || 0)
      if (required > available) {
        shortages.push({
          itemType: 'consumable',
          itemId: cons.id,
          itemName: cons.name,
          required,
          available,
          unit: 'unit',
        })
      }
    }
  }

  return shortages
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { orderId, status, forceNegative } = body

    if (!orderId || !status) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 })
    }

    if (!ALLOWED_STATUSES.has(status)) {
      return NextResponse.json({ error: 'Estado de pedido no valido' }, { status: 400 })
    }

    const authClient = await createClient()
    const {
      data: { user },
    } = await authClient.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const supabase = createServiceClient()

    // Load order with nested form_template -> business (tenant_id)
    // Also include form_template_id to allow fallback queries if nested relation is missing
    const { data: order, error: fetchError } = await supabase
      .from('orders')
      .select(`id, status, form_template_id, form_template:form_templates(id, business:businesses(id, tenant_id))`)
      .eq('id', orderId)
      .single()

    if (fetchError || !order) {
      return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 })
    }

    // Supabase may return nested arrays for relationships. Normalize to extract business.
    // Using `any` because types from Supabase are loose here.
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
    } catch (_err) {
      business = null
    }

    // Fallback: if we couldn't get business tenant_id from nested relations, fetch directly
    if (!business && (order as any).form_template_id) {
      const { data: ft, error: ftError } = await supabase
        .from('form_templates')
        .select('business:businesses(id, tenant_id)')
        .eq('id', (order as any).form_template_id)
        .single()

      if (!ftError && ft?.business && Array.isArray(ft.business)) {
        business = ft.business[0]
      }
    }

    if (!business) {
      return NextResponse.json({ error: 'Pedido sin negocio asociado' }, { status: 400 })
    }

    const canEditStatus = await requirePermission({
      userId: user.id,
      businessId: business.id,
      codename: 'orders.editar_estado',
    })

    if (!canEditStatus.authorized) {
      return NextResponse.json({ error: 'No autorizado para actualizar estado de pedidos' }, { status: 403 })
    }

    // Pre-chequeo de faltantes para bloqueo no obstructivo antes de deducir inventario.
    const { data: settings, error: settingsError } = await supabase
      .from('business_inventory_settings')
      .select('is_inventory_enabled, deduction_status')
      .eq('business_id', business.id)
      .single()

    if (settingsError && settingsError.code !== 'PGRST116') {
      return NextResponse.json({ error: 'Error al validar configuración de inventario' }, { status: 500 })
    }

    const deductionStatus = settings?.deduction_status || 'confirmed'
    const oldStatus = (order as any).status as string | undefined
    const shouldDeduct =
      settings?.is_inventory_enabled &&
      !hasReachedDeduction(oldStatus, deductionStatus) &&
      hasReachedDeduction(status, deductionStatus)

    if (shouldDeduct && !forceNegative) {
      const shortages = await findOrderStockShortages(supabase, orderId, business.id)
      if (shortages.length > 0) {
        return NextResponse.json(
          {
            error: 'INSUFFICIENT_STOCK',
            message: 'Hay faltantes de inventario para preparar este pedido.',
            shortages,
          },
          { status: 409 }
        )
      }
    }

    const { error: updateError } = await supabase
      .from('orders')
      .update({ status })
      .eq('id', orderId)

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    if (business && business.id) {
      await handleStatusChange(orderId, business.id, status, oldStatus)
    }

    return NextResponse.json({ success: true })
  } catch (_e) {
    return NextResponse.json({ error: _e instanceof Error ? _e.message : 'Error' }, { status: 500 })
  }
}
