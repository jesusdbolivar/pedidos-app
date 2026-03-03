import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const business_id = searchParams.get('business_id')
    if (!business_id) return NextResponse.json({ error: 'business_id is required' }, { status: 400 })

    const supabase = await createClient()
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
  } catch (err) {
    console.error('GET /api/categories error', err)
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
  } catch (err) {
    console.error('POST /api/categories error', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
