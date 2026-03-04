import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getEffectiveStatus } from '@/lib/form-status'

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const formId = searchParams.get('formId')

    if (!formId) {
      return NextResponse.json({ error: 'formId requerido' }, { status: 400 })
    }

    const supabase = await createClient()

    const { data: form, error } = await supabase
      .from('form_templates')
      .select('id, status, auto_close_by_schedule, available_days, delivery_time_slots')
      .eq('id', formId)
      .single()

    if (error || !form) {
      return NextResponse.json({ error: 'Formulario no encontrado' }, { status: 404 })
    }

    const effectiveStatus = getEffectiveStatus(form as any)

    return NextResponse.json({ status: effectiveStatus })
  } catch (err) {
    console.error('[check-form-status]', err)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
