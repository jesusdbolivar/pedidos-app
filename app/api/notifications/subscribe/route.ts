import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { businessId, subscription } = body
    if (!businessId || !subscription) {
      return NextResponse.json({ error: 'businessId and subscription required' }, { status: 400 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Insert subscription; table 'web_push_subscriptions' should exist with columns:
    // id (uuid), business_id (text), endpoint (text), keys (json), created_at
    const { error } = await supabase
      .from('web_push_subscriptions')
      .insert({ business_id: businessId, endpoint: subscription.endpoint, keys: subscription.keys })

    if (error) {
      console.error('Error saving subscription:', error)
      return NextResponse.json({ error: 'Error saving subscription' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('Error in subscribe route:', e)
    return NextResponse.json({ error: 'Error' }, { status: 500 })
  }
}
