'use server'

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const pageParam = searchParams.get('page') || '0'
    const limitParam = searchParams.get('limit') || '10'
    const search = searchParams.get('search') || ''
    const business_id = searchParams.get('business_id')
    const form_template_id = searchParams.get('form_template_id')

    if (!business_id || !form_template_id) {
      return NextResponse.json(
        { error: 'business_id and form_template_id are required' },
        { status: 400 }
      )
    }

    const page = parseInt(pageParam, 10)
    const limit = parseInt(limitParam, 10)
    const from = page * limit
    const to = from + limit - 1

    const supabase = await createClient()

    // base query for products, we will apply pagination via range
    let query = supabase
      .from('products')
      .select('*', { count: 'exact' })
      .is('deleted_at', null)
      .eq('business_id', business_id)
      .eq('is_active', true)

    // Filter products by form_template_id:
    // Include products that either:
    // 1. Have no form assignments (form_template_ids is null or empty) - apply to all forms, OR
    // 2. Have the current form_template_id in their form_template_ids array
    query = query.or(`form_template_ids.is.null,form_template_ids.eq.{},form_template_ids.cs.{${form_template_id}}`)

    // If filtering by category, prefetch product ids in that category
    const category_id = searchParams.get('category_id')
    let categoryProductIds: string[] | null = null
    if (category_id) {
      const { data: pcData, error: pcErr } = await supabase
        .from('product_categories')
        .select('product_id')
        .eq('category_id', category_id)

      if (pcErr) {
        console.error('Error fetching product_categories for category filter', pcErr)
      } else {
        categoryProductIds = (pcData || []).map((r: any) => r.product_id)
      }
    }

    if (search) {
      query = query.ilike('name', `%${search}%`)
    }

    if (categoryProductIds) {
      if (categoryProductIds.length === 0) {
        // no products in this category
        return NextResponse.json({ products: [], total: 0, hasMore: false, positions: [] })
      }
      query = query.in('id', categoryProductIds)
    }

    // apply ordering by the default order_index + name. we'll resort results later
    query = query.order('order_index', { ascending: true, nullsFirst: false })
    query = query.order('name', { ascending: true })
    query = query.range(from, to)

    const { data: products, count, error } = await query
    if (error) {
      console.error('Error fetching products', error)
      return NextResponse.json({ error: 'Error fetching products' }, { status: 500 })
    }

    const total = count ?? 0

    // fetch positions for this business+form; we'll return them so the client
    // can perform a global sort when concatenating pages.
    const { data: positionsData, error: posError } = await supabase
      .from('product_form_positions')
      .select('product_id,order_index')
      .eq('business_id', business_id)
      .eq('form_template_id', form_template_id)

    if (posError) {
      console.error('Error fetching product positions', posError)
      // non-fatal, continue without positions
    }

    const hasMore = (page * limit + (products ? products.length : 0)) < total

    return NextResponse.json({ products: products || [], total, hasMore, positions: positionsData || [] })
  } catch (err) {
    console.error('GET /api/products error', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
