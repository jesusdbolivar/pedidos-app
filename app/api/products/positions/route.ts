import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const business_id = searchParams.get('business_id')
    const form_template_id = searchParams.get('form_template_id')

    if (!business_id || !form_template_id) {
      return NextResponse.json({ error: 'business_id and form_template_id are required' }, { status: 400 })
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const service = createServiceClient()
    const { data, error } = await service
      .from('product_form_positions')
      .select('product_id, order_index')
      .eq('business_id', business_id)
      .eq('form_template_id', form_template_id)

    if (error) {
      console.error('Error fetching product_form_positions', error)
      return NextResponse.json({ error: 'Error fetching positions' }, { status: 500 })
    }

    return NextResponse.json({ positions: data || [] })
  } catch (err) {
    console.error('GET /api/products/positions error', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { business_id, product_id, form_template_id, order_index } = body

    if (!business_id || !product_id || !form_template_id) {
      return NextResponse.json({ error: 'business_id, product_id and form_template_id are required' }, { status: 400 })
    }

    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    // Verify business belongs to user
    const { data: business } = await supabase
      .from('businesses')
      .select('id')
      .eq('id', business_id)
      .eq('tenant_id', user.id)
      .single()

    if (!business) {
      return NextResponse.json({ error: 'Business not found' }, { status: 404 })
    }
    // Rebuild ordering for the form to avoid conflicts:
    // 1) Fetch all existing positions for this business+form
    // 2) Remove the moved product from the list
    // 3) Insert it at the requested index (or remove if order_index is null)
    // 4) Recompute sequential order_index (0-based) and upsert all
    const service = createServiceClient()

    const { data: existingPositions, error: fetchErr } = await service
      .from('product_form_positions')
      .select('product_id,order_index')
      .eq('business_id', business_id)
      .eq('form_template_id', form_template_id)
      .order('order_index', { ascending: true, nullsFirst: false })

    if (fetchErr) {
      console.error('Error fetching existing positions before upsert', fetchErr)
      return NextResponse.json({ error: 'Error processing positions' }, { status: 500 })
    }

    const list: { product_id: string; order_index: number | null }[] = (existingPositions || []).map((r: any) => ({ product_id: r.product_id, order_index: r.order_index }))

    // If requested to remove position (null), just remove from list
    if (order_index === null || order_index === undefined) {
      const remaining = list.filter(i => i.product_id !== product_id)
      // Reindex sequentially
      const payloads = remaining.map((it, idx) => ({ business_id, product_id: it.product_id, form_template_id, order_index: idx }))
      if (payloads.length > 0) {
        const { error: upsertErr } = await service
          .from('product_form_positions')
          .upsert(payloads, { onConflict: 'product_id,form_template_id' })
        if (upsertErr) {
          console.error('Error reindexing positions after delete', upsertErr)
          return NextResponse.json({ error: 'Error saving positions' }, { status: 500 })
        }
      }
      // Delete explicit row for the product (if exists)
      await service
        .from('product_form_positions')
        .delete()
        .eq('business_id', business_id)
        .eq('form_template_id', form_template_id)
        .eq('product_id', product_id)

      return NextResponse.json({ success: true })
    }

    const newIndex = Number(order_index)
    // Build list without the moved product
    const without = list.filter(i => i.product_id !== product_id)
    // Clamp insertion index
    const insertAt = Math.max(0, Math.min(newIndex, without.length))
    // Insert product_id at desired position
    without.splice(insertAt, 0, { product_id, order_index: null })
    // Reindex sequentially
    const payloads = without.map((it, idx) => ({ business_id, product_id: it.product_id, form_template_id, order_index: idx }))

    const { error: upsertErr } = await service
      .from('product_form_positions')
      .upsert(payloads, { onConflict: 'product_id,form_template_id' })

    if (upsertErr) {
      console.error('Error upserting reordered positions', upsertErr)
      return NextResponse.json({ error: upsertErr.message || 'Error saving positions' }, { status: 500 })
    }

    // Re-query the positions from the DB to return the authoritative ordering
    const { data: savedPositions, error: fetchSavedErr } = await service
      .from('product_form_positions')
      .select('product_id,order_index')
      .eq('business_id', business_id)
      .eq('form_template_id', form_template_id)
      .order('order_index', { ascending: true, nullsFirst: false })

    if (fetchSavedErr) {
      console.error('Error fetching saved positions after upsert', fetchSavedErr)
      // still return success but include payloads as a fallback
      return NextResponse.json({ success: true, positions: payloads })
    }

    return NextResponse.json({ success: true, positions: savedPositions || [] })
  } catch (err) {
    console.error('POST /api/products/positions error', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
