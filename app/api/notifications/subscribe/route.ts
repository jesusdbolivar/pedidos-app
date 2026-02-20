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

    // Upsert subscription: if the same endpoint already exists (e.g. previous user/device),
    // update the record instead of returning an error. This avoids conflicts when the
    // browser's PushSubscription (same endpoint) is reused across different app accounts.
    const { error } = await supabase
      .from('web_push_subscriptions')
      .upsert(
        { business_id: businessId, endpoint: subscription.endpoint, keys: subscription.keys },
        { onConflict: 'endpoint' }
      )

    if (error) {
      console.error('Error saving/updating subscription:', error)
      return NextResponse.json({ error: 'Error saving subscription' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('Error in subscribe route:', e)
    return NextResponse.json({ error: 'Error' }, { status: 500 })
  }
}
