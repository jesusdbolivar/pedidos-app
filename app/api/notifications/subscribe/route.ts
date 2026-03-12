import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    // Prefer tenantId (global per user/tenant). businessId is accepted for backward compat
    const { businessId, tenantId, subscription } = body
    if ((!tenantId && !businessId) || !subscription) {
      return NextResponse.json({ error: 'tenantId (or businessId) and subscription required' }, { status: 400 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Upsert subscription: if the same endpoint already exists (e.g. previous user/device),
    // update the record instead of returning an error. This avoids conflicts when the
    // browser's PushSubscription (same endpoint) is reused across different app accounts.
    // Store subscription scoped to tenant (global for the user's tenant). Keep business_id if provided.
    const payload: any = {
      endpoint: subscription.endpoint,
      keys: subscription.keys,
    }
    if (tenantId) payload.tenant_id = tenantId
    if (businessId) payload.business_id = businessId

    const { error } = await supabase
      .from('web_push_subscriptions')
      .upsert(payload, { onConflict: 'endpoint' })

    if (error) {
      console.error('Error saving/updating subscription:', error)
      return NextResponse.json({ error: 'Error saving subscription' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (_e) {
    console.error('Error in subscribe route:', _e)
    return NextResponse.json({ error: 'Error' }, { status: 500 })
  }
}
