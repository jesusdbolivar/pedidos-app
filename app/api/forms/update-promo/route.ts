// PASO — API para actualizar imágenes promocionales de un formulario
// Depende de: lib/supabase/server.ts, lib/supabase/admin.ts, lib/auth-server.ts
// Es importado por: components/forms/PromoImagesEditor.tsx

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { getCurrentUser, isAdmin } from '@/lib/auth-server'

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { formId, promoUrls } = body as { formId: string; promoUrls: string[] }

    if (!formId) {
      return NextResponse.json({ error: 'formId requerido' }, { status: 400 })
    }
    if (!Array.isArray(promoUrls) || promoUrls.length > 3) {
      return NextResponse.json({ error: 'promoUrls debe ser arreglo de hasta 3 Elementos' }, { status: 400 })
    }

    const supabase = await createClient()

    // verify ownership
    const { data: form, error: fetchErr } = await supabase
      .from('form_templates')
      .select('id, business:businesses(tenant_id)')
      .eq('id', formId)
      .single()
    if (fetchErr || !form) {
      return NextResponse.json({ error: 'Formulario no encontrado' }, { status: 404 })
    }

    let business: any = null
    try {
      const b = (form as any).business
      if (Array.isArray(b)) business = b[0]
      else business = b
    } catch {}

    const { user, tenant } = await getCurrentUser()
    if (!tenant || !user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }
    const superAdmin = await isAdmin(user.id)
    if (!business || (!superAdmin && tenant.id !== business.tenant_id)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const adminDb = createServiceClient()
    const { error: updateErr } = await adminDb
      .from('form_templates')
      .update({ promo_image_urls: promoUrls })
      .eq('id', formId)
    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (_e) {
    return NextResponse.json({ error: _e instanceof Error ? _e.message : 'Error' }, { status: 500 })
  }
}