import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/admin'

const DEFAULT_MESSAGE = 'Si quieres apoyar a que el proyecto continue puedes realizar tu donacion a la siguiente llave Bre-B: @jdbn09'

export async function GET() {
  try {
    const supabase = createServiceClient()
    // Read each setting explicitly to avoid ambiguity
    const { data: msgRow } = await supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'donation_message')
      .single()

    const { data: visRow } = await supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'donation_visible')
      .single()

    const value = msgRow?.value ?? null
    const visibleRaw = visRow?.value
    const visible = typeof visibleRaw === 'string'
      ? visibleRaw.toLowerCase() === 'true'
      : typeof visibleRaw === 'boolean'
      ? visibleRaw
      : Boolean(visibleRaw ?? true)

    return NextResponse.json({ value: value ?? DEFAULT_MESSAGE, visible })
  } catch (_error) {
    console.error('Error fetching donation message', _error)
    return NextResponse.json({ value: DEFAULT_MESSAGE, visible: true })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { value, visible } = body as { value?: string; visible?: boolean }
    const supabase = createServiceClient()

    // upsert message
    if (typeof value !== 'undefined') {
      const { error } = await supabase
        .from('system_settings')
        .upsert({ key: 'donation_message', value }, { onConflict: 'key' })
      if (error) throw error
    }

    if (typeof visible !== 'undefined') {
      const { error } = await supabase
        .from('system_settings')
        .upsert({ key: 'donation_visible', value: String(visible) }, { onConflict: 'key' })
      if (error) throw error
    }

    return NextResponse.json({ success: true, value: value ?? null, visible: typeof visible === 'boolean' ? visible : null })
  } catch (_error) {
    console.error('Error updating donation message', _error)
    return NextResponse.json({ error: 'failed' }, { status: 500 })
  }
}
