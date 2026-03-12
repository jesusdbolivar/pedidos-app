import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'

export async function PATCH(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 })

    const body = await request.json()
    const { name } = body
    if (!name) return NextResponse.json({ error: 'name is required' }, { status: 400 })

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

    const service = createServiceClient()

    // Update category name. Rely on DB unique constraint to reject duplicates.
    const { data, error } = await service
      .from('categories')
      .update({ name })
      .eq('id', id)
      .select()
      .maybeSingle()

    if (error) {
      console.error('Error updating category', error)
      return NextResponse.json({ error: error.message || 'Error updating category' }, { status: 500 })
    }

    return NextResponse.json({ category: data })
  } catch (_err) {
    console.error('PATCH /api/categories/[id] error', _err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 })

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

    const service = createServiceClient()
    const { error } = await service.from('categories').delete().eq('id', id)

    if (error) {
      console.error('Error deleting category', error)
      return NextResponse.json({ error: error.message || 'Error deleting category' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (_err) {
    console.error('DELETE /api/categories/[id] error', _err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
