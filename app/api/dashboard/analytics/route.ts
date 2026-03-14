// PASO 1 — Analytics por producto con variantes
// Depende de: /workspaces/devcontainers/pedidos-app/components/dashboard/dashboard-analytics.tsx
// Es importado por: /workspaces/devcontainers/pedidos-app/components/dashboard/dashboard-analytics.tsx
import { getUser } from '@/lib/auth-server'
import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  try {
    const user = await getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const supabase = await createClient()
    
    // Get query parameters for filters
    const searchParams = request.nextUrl.searchParams
    const businessId = searchParams.get('businessId')
    const statuses = searchParams.getAll('statuses')
    const paymentMethods = searchParams.getAll('paymentMethods')
    const fromDate = searchParams.get('fromDate')
    const toDate = searchParams.get('toDate')

    // Get user's businesses
    const businessQuery = supabase
      .from('businesses')
      .select('id, name')
      .eq('tenant_id', user.id)
      .is('deleted_at', null)

    const { data: businesses } = await businessQuery

    if (!businesses || businesses.length === 0) {
      return NextResponse.json({
        businesses: [],
        summary: {
          totalRevenue: 0,
          totalOrders: 0,
          totalCustomers: 0,
          averageOrderValue: 0,
        },
        revenueByBusiness: [],
        revenueByForm: [],
        revenueByProduct: [],
        ordersByStatus: [],
        revenueOverTime: [],
      })
    }

    const businessIds = businesses.map((b) => b.id)

    // Filter by business if specified
    let filteredBusinessIds = businessIds
    if (businessId && businessIds.includes(businessId)) {
      filteredBusinessIds = [businessId]
    }

    // Build date filters
    // convert incoming YYYY-MM-DD or ISO strings (converted on client)
    // to proper UTC boundaries considering Bogotá timezone.
    const dateFilters: any = {
      from: fromDate
        ? new Date(fromDate)
        : new Date(new Date().getFullYear(), 0, 1),
      to: toDate
        ? (() => {
            const dt = new Date(toDate)
            // client already sent end-of-day adjustment, but if not we can
            // ensure inclusive by adding 1ms less than a day
            return new Date(dt.getTime())
          })()
        : new Date(),
    }

    // Get form templates for the filtered businesses
    const { data: formTemplates } = await supabase
      .from('form_templates')
      .select('id, name, business_id')
      .in('business_id', filteredBusinessIds)
      .is('deleted_at', null)

    const formIds = formTemplates?.map((f) => f.id) || []

    // Build orders query
    let ordersQuery = supabase
      .from('orders')
      .select(
        `
        id,
        form_data,
        form_template_id,
        total_amount,
        status,
        order_type,
        created_at,
        form_templates(name, business_id),
        order_items(product_id, variant_id, quantity, unit_price, subtotal, snapshot_product_name, variant_name_snapshot, snapshot_product_price)
      `,
        { count: 'exact' }
      )
      .in('form_template_id', formIds.length > 0 ? formIds : [''])
      .gte('created_at', dateFilters.from.toISOString())
      .lte('created_at', dateFilters.to.toISOString())
      .is('deleted_at', null)

    // Apply status filter if specified
    if (statuses && statuses.length > 0) {
      ordersQuery = ordersQuery.in('status', statuses)
    }

    const { data: orders, count: ordersCount } = await ordersQuery

    // Filter by payment method in-memory (forma_de_pago is inside form_data JSONB)
    let filteredOrders = orders || []
    if (paymentMethods && paymentMethods.length > 0) {
      filteredOrders = filteredOrders.filter((order) => {
        const formData = order.form_data as any
        const method = (formData?.forma_de_pago || formData?.payment_method || '').toString().trim()
        return paymentMethods.includes(method)
      })
    }
    const effectiveOrdersCount = paymentMethods.length > 0 ? filteredOrders.length : (ordersCount || 0)

    // Derive unique customers from form_data phones/emails
    const uniqueCustomers = new Set<string>()
    filteredOrders.forEach((order) => {
      const fd = order.form_data as any
      const phone = fd?.contact_whatsapp || fd?.phone || fd?.telefono
      const email = fd?.contact_email || fd?.email || fd?.correo
      if (phone) uniqueCustomers.add(phone)
      else if (email) uniqueCustomers.add(email.toLowerCase())
    })
    const customersCount = uniqueCustomers.size

    // Calculate metrics
    const totalRevenue = filteredOrders.reduce((sum, order) => sum + (order.total_amount || 0), 0)
    const totalOrders = effectiveOrdersCount
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0

    // Domicilio metrics: detectar pedidos que solicitan domicilio
    const isDeliveryRequested = (obj: any): boolean => {
      if (!obj) return false

      // If it's a direct boolean/number/string value
      if (typeof obj === 'boolean') return obj === true
      if (typeof obj === 'number') return obj === 1
      if (typeof obj === 'string') {
        const v = obj.trim().toLowerCase()
        return v === 'si' || v === 'sí' || v === 'true' || v === '1' || v === 'yes'
      }

      // If it's an object or array, search recursively for keys or values indicating delivery
      if (Array.isArray(obj)) {
        return obj.some((item) => isDeliveryRequested(item))
      }

      if (typeof obj === 'object') {
        for (const key of Object.keys(obj)) {
          const lowerKey = key.toLowerCase()
          // keys commonly used in forms
          if (lowerKey.includes('domicilio') || lowerKey.includes('requiere') || lowerKey.includes('delivery')) {
            if (isDeliveryRequested(obj[key])) return true
          }
          // also check nested
          if (isDeliveryRequested(obj[key])) return true
        }
      }

      return false
    }

    let totalDeliveryRevenue = 0
    let totalDeliveryOrders = 0
    filteredOrders.forEach((order) => {
      const data = order.form_data || {}
      const requiresDelivery = isDeliveryRequested(data)
      if (requiresDelivery) {
        // Prefer the explicit delivery cost stored in form_data.costs.delivery_cost
        const deliveryCost = data?.costs && typeof data.costs.delivery_cost !== 'undefined'
          ? Number(data.costs.delivery_cost || 0)
          : null

        if (deliveryCost !== null) {
          totalDeliveryRevenue += deliveryCost
        } else {
          // Fallback: include entire order amount only if delivery cost not provided
          totalDeliveryRevenue += order.total_amount || 0
        }

        totalDeliveryOrders += 1
      }
    })

    // Revenue by Business
    const revenueByBusiness = businesses
      .filter((b) => filteredBusinessIds.includes(b.id))
      .map((business) => {
        const businessOrders = filteredOrders.filter(
          (o) => (o.form_templates as any)?.business_id === business.id
        )
        const revenue = businessOrders.reduce((sum, order) => sum + (order.total_amount || 0), 0)
        return {
          name: business.name,
          revenue: Math.round(revenue * 100) / 100,
          orders: businessOrders.length,
        }
      })
      .filter((item) => item.revenue > 0 || item.orders > 0)

    // Revenue by Form
    const formMap = new Map(formTemplates?.map((f) => [f.id, { name: f.name, businessId: f.business_id }]) || [])
    const revenueByForm = Array.from(
      filteredOrders.reduce((map, order) => {
        const formId = order.form_template_id
        const formName = formMap.get(formId)?.name || 'Unknown'
        const current = map.get(formId) || { name: formName, revenue: 0, orders: 0 }
        current.revenue += order.total_amount || 0
        current.orders += 1
        map.set(formId, current)
        return map
      }, new Map<string, any>())
    )
      .map(([_, data]) => ({
        name: data.name,
        revenue: Math.round(data.revenue * 100) / 100,
        orders: data.orders,
      }))
      .sort((a, b) => b.revenue - a.revenue)

    // Revenue by Product - Grouped by product + variant
    // Uses snapshots to preserve names even when products/variants were deleted.
    const productIds = new Set<string>()
    const variantIds = new Set<string>()
    filteredOrders.forEach((order) => {
      const items = order.order_items as any[]
      items?.forEach((item) => {
        if (item.product_id) {
          productIds.add(item.product_id)
        }
        if (item.variant_id) {
          variantIds.add(item.variant_id)
        }
      })
    })

    // Get product names for existing products
    const { data: products } = await supabase
      .from('products')
      .select('id, name')
      .in('id', Array.from(productIds))
      .is('deleted_at', null)

    const productMap = new Map(products?.map((p) => [p.id, p.name]) || [])

    const variantIdList = Array.from(variantIds)
    let variantMap = new Map<string, string>()
    if (variantIdList.length > 0) {
      const { data: variants } = await supabase
        .from('product_variants')
        .select('id, name')
        .in('id', variantIdList)

      variantMap = new Map(variants?.map((v) => [v.id, v.name]) || [])
    }

    // Build revenue by normalized product + variant name
    const productRevenue = new Map<string, any>()
    filteredOrders.forEach((order) => {
      const items = order.order_items as any[]
      items?.forEach((item) => {
        let productName: string
        if (item.product_id && productMap.has(item.product_id)) {
          productName = productMap.get(item.product_id)!
        } else {
          productName = item.snapshot_product_name || '[Producto eliminado]'
        }

        let variantName: string | null = null
        if (item.variant_id) {
          variantName =
            variantMap.get(item.variant_id) ||
            item.variant_name_snapshot ||
            null
        }

        const displayName = variantName ? `${productName} - ${variantName}` : productName
        const normalizedName = displayName.toUpperCase().trim()

        const current = productRevenue.get(normalizedName) || {
          displayName,
          revenue: 0,
          quantity: 0,
        }
        current.revenue += item.subtotal || 0
        current.quantity += item.quantity || 0
        productRevenue.set(normalizedName, current)
      })
    })

    const revenueByProduct = Array.from(productRevenue.values())
      .map((item) => ({
        name: item.displayName,
        revenue: Math.round(item.revenue * 100) / 100,
        quantity: item.quantity,
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10) // Top 10 products

    // Orders by Status
    const orderStatuses: string[] = [
      'pending',
      'confirmed',
      'preparing',
      'ready',
      'delivered',
      'completed',
      'cancelled',
    ]
    
    const ordersByStatus = orderStatuses.map((status) => ({
      status,
      count: filteredOrders.filter((o) => o.status === status).length,
    }))

    // Revenue over time (daily aggregation)
    const revenueByDay = new Map<string, any>()
    filteredOrders.forEach((order) => {
      // convert UTC timestamp to Bogotá local date string (YYYY-MM-DD)
      const date = new Date(order.created_at)
        .toLocaleDateString('en-CA', { timeZone: 'America/Bogota' })
      const current = revenueByDay.get(date) || { date, revenue: 0, orders: 0, efectivo: 0, transferencia: 0 }
      const amount = order.total_amount || 0
      current.revenue += amount
      current.orders += 1

      // Detect payment method from form_data
      const formData = order.form_data as any
      const paymentMethod = (formData?.forma_de_pago || formData?.payment_method || '').toString().trim().toLowerCase()
      if (paymentMethod === 'efectivo') {
        current.efectivo += amount
      } else if (paymentMethod === 'transferencia') {
        current.transferencia += amount
      }

      revenueByDay.set(date, current)
    })

    const revenueOverTime = Array.from(revenueByDay.values())
      .map((item) => ({
        date: item.date,
        revenue: Math.round(item.revenue * 100) / 100,
        orders: item.orders,
        efectivo: Math.round(item.efectivo * 100) / 100,
        transferencia: Math.round(item.transferencia * 100) / 100,
      }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

    return NextResponse.json({
      businesses: businesses.filter((b) => filteredBusinessIds.includes(b.id)),
      summary: {
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        totalOrders,
        // Domicilio summary
        totalDeliveryRevenue: Math.round(totalDeliveryRevenue * 100) / 100,
        totalDeliveryOrders,
        totalCustomers: customersCount || 0,
        averageOrderValue: Math.round(avgOrderValue * 100) / 100,
      },
      revenueByBusiness,
      revenueByForm,
      revenueByProduct,
      ordersByStatus,
      revenueOverTime,
    })
  } catch (_error) {
    console.error('Analytics error:', _error)
    return NextResponse.json({ error: 'Failed to fetch analytics' }, { status: 500 })
  }
}
