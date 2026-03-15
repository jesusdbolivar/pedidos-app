// PASO 5 — Listado paginado y filtrable de pedidos para empleado
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/require-permission.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/components/orders/employee-orders-list.tsx

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { requirePermission } from '@/lib/rbac/require-permission'

const ALLOWED_PAGE_SIZES = new Set([10, 20, 50, 100])

export async function GET(req: Request) {
  try {
    const authClient = await createClient()
    const {
      data: { user },
    } = await authClient.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const businessId = searchParams.get('businessId') || ''
    const page = Math.max(1, Number(searchParams.get('page') || 1))
    const rawPageSize = Number(searchParams.get('pageSize') || 20)
    const pageSize = ALLOWED_PAGE_SIZES.has(rawPageSize) ? rawPageSize : 20
    const status = searchParams.get('status') || 'all'
    const formId = searchParams.get('formId') || 'all'
    const searchTerm = (searchParams.get('search') || '').trim()

    if (!businessId) {
      return NextResponse.json({ error: 'businessId es requerido' }, { status: 400 })
    }

    const canView = await requirePermission({
      userId: user.id,
      businessId,
      codename: 'orders.ver',
    })

    if (!canView.authorized) {
      return NextResponse.json({ error: 'No autorizado para ver pedidos' }, { status: 403 })
    }

    const admin = createServiceClient()

    const { data: forms, error: formsError } = await admin
      .from('form_templates')
      .select('id, name, whatsapp_message_template')
      .eq('business_id', businessId)
      .is('deleted_at', null)

    if (formsError) {
      return NextResponse.json({ error: formsError.message }, { status: 500 })
    }

    const formMap = new Map((forms || []).map((f: any) => [f.id, f]))
    const formIds = Array.from(formMap.keys())

    if (formIds.length === 0) {
      return NextResponse.json({ orders: [], totalCount: 0 })
    }

    const selectedFormIds = formId !== 'all'
      ? (formMap.has(formId) ? [formId] : [])
      : formIds

    if (selectedFormIds.length === 0) {
      return NextResponse.json({ orders: [], totalCount: 0 })
    }

    let query = admin
      .from('orders')
      .select('id, order_number, status, created_at, delivery_date, delivery_date_type, total_amount, payment_proof_url, gdrive_file_url, form_data, form_template_id, items:order_items(quantity)', { count: 'exact' })
      .in('form_template_id', selectedFormIds)
      .order('created_at', { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1)

    if (status !== 'all') {
      query = query.eq('status', status)
    }

    if (searchTerm) {
      const safeSearch = searchTerm.replace(/,/g, ' ').replace(/%/g, '').replace(/\*/g, '').trim()
      const phoneDigits = safeSearch.replace(/\D/g, '')
      const orFilters = [
        `order_number.ilike.%${safeSearch}%`,
        `form_data->>nombre_completo.ilike.%${safeSearch}%`,
        `form_data->>nombre.ilike.%${safeSearch}%`,
        `form_data->>name.ilike.%${safeSearch}%`,
        `form_data->>whatsapp.ilike.%${safeSearch}%`,
        `form_data->>contact_whatsapp.ilike.%${safeSearch}%`,
        `form_data->>telefono.ilike.%${safeSearch}%`,
        `form_data->customer_data->>contact_whatsapp.ilike.%${safeSearch}%`,
        `form_data->customer_data->>telefono.ilike.%${safeSearch}%`,
      ]

      if (phoneDigits) {
        orFilters.push(
          `form_data->>whatsapp.ilike.%${phoneDigits}%`,
          `form_data->>contact_whatsapp.ilike.%${phoneDigits}%`,
          `form_data->>telefono.ilike.%${phoneDigits}%`,
          `form_data->customer_data->>contact_whatsapp.ilike.%${phoneDigits}%`,
          `form_data->customer_data->>telefono.ilike.%${phoneDigits}%`
        )
      }

      query = query.or(orFilters.join(','))
    }

    const { data: rows, error, count } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const orders = (rows || []).map((order: any) => {
      const form = formMap.get(order.form_template_id)
      return {
        id: order.id,
        orderNumber: order.order_number,
        status: order.status,
        createdAt: order.created_at,
        deliveryDate: order.delivery_date,
        deliveryDateType: order.delivery_date_type,
        totalAmount: Number(order.total_amount || 0),
        paymentProofUrl: order.payment_proof_url,
        gdriveFileUrl: order.gdrive_file_url,
        formData: order.form_data || {},
        totalItems: Array.isArray(order.items)
          ? order.items.reduce((sum: number, item: any) => sum + (Number(item?.quantity) || 0), 0)
          : 0,
        customerName:
          order.form_data?.contact?.nombre ||
          order.form_data?.nombre_completo ||
          order.form_data?.nombre ||
          order.form_data?.name ||
          'Cliente sin nombre',
        formName: form?.name ?? 'Formulario',
        whatsappMessageTemplate: form?.whatsapp_message_template ?? null,
      }
    })

    return NextResponse.json({
      orders,
      totalCount: count || 0,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al consultar pedidos'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
