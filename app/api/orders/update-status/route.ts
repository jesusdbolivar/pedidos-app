import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser, isAdmin } from '@/lib/auth-server'

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { orderId, status } = body

    if (!orderId || !status) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 })
    }

    const supabase = await createClient()

    // Load order with nested form_template -> business (tenant_id)
    // Also include form_template_id to allow fallback queries if nested relation is missing
    const { data: order, error: fetchError } = await supabase
      .from('orders')
      .select(`id, form_template_id, form_template:form_templates(id, business:businesses(tenant_id))`)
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
        .select('business:businesses(tenant_id)')
        .eq('id', (order as any).form_template_id)
        .single()

      if (!ftError && ft?.business && Array.isArray(ft.business)) {
        business = ft.business[0]
      }
    }

    const { user, tenant } = await getCurrentUser()
    if (!tenant || !user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Allow superadmins to update any order
    const superAdmin = await isAdmin(user.id)
    if (!business || (!superAdmin && tenant.id !== business.tenant_id)) {
      const wantsDebug = req.headers.get('x-debug') === '1'
      if (wantsDebug || process.env.NODE_ENV !== 'production') {
        return NextResponse.json(
          {
            error: 'Forbidden',
            debug: {
              userId: user.id,
              tenantId: tenant.id,
              businessTenantId: business?.tenant_id ?? null,
            },
          },
          { status: 403 }
        )
      }

      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { error: updateError } = await supabase
      .from('orders')
      .update({ status })
      .eq('id', orderId)

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (_e) {
    return NextResponse.json({ error: _e instanceof Error ? _e.message : 'Error' }, { status: 500 })
  }
}
