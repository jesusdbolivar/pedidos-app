import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    // Check tenant-level subscription (global per user). Accept businessId for backward compat
    const tenantId = searchParams.get('tenantId')
    const businessId = searchParams.get('businessId')
    if (!tenantId && !businessId) {
      return NextResponse.json({ error: 'tenantId or businessId query param required' }, { status: 400 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const query = supabase
      .from('web_push_subscriptions')
      .select('id')
      .limit(1)

    if (tenantId) {
      query.eq('tenant_id', tenantId)
    } else {
      query.eq('business_id', businessId)
    }

    const { data, error } = await query

    if (error) {
      console.error('Error checking subscriptions:', error)
      return NextResponse.json({ error: 'Error checking subscriptions' }, { status: 500 })
    }

    return NextResponse.json({ hasSubscription: !!(data && data.length > 0) })
  } catch (_e) {
    console.error('Error in has-subscription route:', _e)
    return NextResponse.json({ error: 'Error' }, { status: 500 })
  }
}
