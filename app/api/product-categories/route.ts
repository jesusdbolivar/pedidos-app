import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { pairs } = body // pairs: [{ product_id, category_id }]
    if (!pairs || !Array.isArray(pairs) || pairs.length === 0) {
      return NextResponse.json({ error: 'pairs array required' }, { status: 400 })
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

    const service = createServiceClient()
    const payloads = pairs.map((p: any) => ({ product_id: p.product_id, category_id: p.category_id }))

    const { error } = await service
      .from('product_categories')
      .upsert(payloads, { onConflict: 'product_id,category_id' })

    if (error) {
      console.error('Error upserting product_categories', error)
      return NextResponse.json({ error: error.message || 'Error saving relations' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (_err) {
    console.error('POST /api/product-categories error', _err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json()
    const { pairs } = body // pairs: [{ product_id, category_id }]
    if (!pairs || !Array.isArray(pairs) || pairs.length === 0) {
      return NextResponse.json({ error: 'pairs array required' }, { status: 400 })
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

    const service = createServiceClient()

    // perform deletes in batch
    for (const p of pairs) {
      await service
        .from('product_categories')
        .delete()
        .eq('product_id', p.product_id)
        .eq('category_id', p.category_id)
    }

    return NextResponse.json({ success: true })
  } catch (_err) {
    console.error('DELETE /api/product-categories error', _err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const business_id = searchParams.get('business_id')
    if (!business_id) return NextResponse.json({ error: 'business_id is required' }, { status: 400 })

    const supabase = await createClient()
    // product_categories doesn't have business_id column; join via categories
    const { data, error } = await supabase
      .from('product_categories')
      .select('product_id,category_id,categories(business_id)')
      .eq('categories.business_id', business_id)

    if (error) {
      console.error('Error fetching product_categories', error)
      return NextResponse.json({ error: 'Error fetching relations' }, { status: 500 })
    }

    // Normalize to simple pairs [{ product_id, category_id }]
    const pairs = (data || []).map((r: any) => ({ product_id: r.product_id, category_id: r.category_id }))
    return NextResponse.json({ pairs })
  } catch (_err) {
    console.error('GET /api/product-categories error', _err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

