import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const businessId = searchParams.get('businessId')
    if (!businessId) {
      return NextResponse.json({ error: 'businessId query param required' }, { status: 400 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data, error } = await supabase
      .from('web_push_subscriptions')
      .select('id')
      .eq('business_id', businessId)
      .limit(1)

    if (error) {
      console.error('Error checking subscriptions:', error)
      return NextResponse.json({ error: 'Error checking subscriptions' }, { status: 500 })
    }

    return NextResponse.json({ hasSubscription: !!(data && data.length > 0) })
  } catch (e) {
    console.error('Error in has-subscription route:', e)
    return NextResponse.json({ error: 'Error' }, { status: 500 })
  }
}
