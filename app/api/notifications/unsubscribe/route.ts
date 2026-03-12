import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  try {
    const { endpoint } = await request.json()
    if (!endpoint) {
      return NextResponse.json({ error: 'endpoint requerido' }, { status: 400 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { error } = await supabase
      .from('web_push_subscriptions')
      .delete()
      .eq('endpoint', endpoint)

    if (error) {
      console.error('Error removing subscription:', error)
      return NextResponse.json({ error: 'Error removing subscription' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (_e) {
    console.error('Error in unsubscribe route:', _e)
    return NextResponse.json({ error: 'Error' }, { status: 500 })
  }
}
