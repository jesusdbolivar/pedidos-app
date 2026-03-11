import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const business_id = searchParams.get('business_id')
    const form_template_id = searchParams.get('form_template_id')
    
    if (!business_id) return NextResponse.json({ error: 'business_id is required' }, { status: 400 })

    const supabase = await createClient()

    // If form_template_id is provided, only return categories that have at least one product
    // belonging to this form (either not assigned to any form or assigned to this specific form)
    if (form_template_id) {
      // First, get all product IDs that belong to this form
      const { data: products, error: productsError } = await supabase
        .from('products')
        .select('id')
        .eq('business_id', business_id)
        .eq('is_active', true)
        .is('deleted_at', null)
        .or(`form_template_ids.is.null,form_template_ids.eq.{},form_template_ids.cs.{${form_template_id}}`)

      if (productsError) {
        console.error('Error fetching products for category filter', productsError)
        return NextResponse.json({ error: 'Error fetching products' }, { status: 500 })
      }

      const productIds = (products || []).map(p => p.id)

      if (productIds.length === 0) {
        // No products for this form, return empty categories
        return NextResponse.json({ categories: [] })
      }

      // Now get categories that have at least one of these products
      const { data: productCategories, error: pcError } = await supabase
        .from('product_categories')
        .select('category_id')
        .in('product_id', productIds)

      if (pcError) {
        console.error('Error fetching product_categories', pcError)
        return NextResponse.json({ error: 'Error fetching categories' }, { status: 500 })
      }

      const categoryIds = [...new Set((productCategories || []).map(pc => pc.category_id))]

      if (categoryIds.length === 0) {
        return NextResponse.json({ categories: [] })
      }

      // Finally, get the actual category data
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .eq('business_id', business_id)
        .in('id', categoryIds)
        .order('name', { ascending: true })

      if (error) {
        console.error('Error fetching categories', error)
        return NextResponse.json({ error: 'Error fetching categories' }, { status: 500 })
      }

      return NextResponse.json({ categories: data || [] })
    }

    // If no form_template_id, return all categories (legacy behavior)
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('business_id', business_id)
      .order('name', { ascending: true })

    if (error) {
      console.error('Error fetching categories', error)
      return NextResponse.json({ error: 'Error fetching categories' }, { status: 500 })
    }

    return NextResponse.json({ categories: data || [] })
  } catch (_err) {
    console.error('GET /api/categories error', _err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { business_id, name } = body
    if (!business_id || !name) return NextResponse.json({ error: 'business_id and name are required' }, { status: 400 })

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

    const service = createServiceClient()

    // Insert and return the created category. Use lower(name) uniqueness constraint handled by DB.
    const { data, error } = await service
      .from('categories')
      .insert({ business_id, name })
      .select()
      .maybeSingle()

    if (error) {
      console.error('Error creating category', error)
      return NextResponse.json({ error: error.message || 'Error creating category' }, { status: 500 })
    }

    return NextResponse.json({ category: data })
  } catch (_err) {
    console.error('POST /api/categories error', _err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
