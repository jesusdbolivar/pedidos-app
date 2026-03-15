// PASO 2 — Endpoint para fijar negocio activo en cookie HttpOnly
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/context.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/components/employee/employee-business-selector.tsx

import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { getBusinessActorContext } from '@/lib/rbac/context'

type SetActiveBusinessPayload = {
  businessId?: string
}

export async function POST(request: Request) {
  const body = (await request.json()) as SetActiveBusinessPayload
  const businessId = body.businessId

  if (!businessId) {
    return NextResponse.json({ error: 'businessId es requerido' }, { status: 400 })
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
  }

  const actorContext = await getBusinessActorContext(user.id, businessId)
  if (!actorContext) {
    return NextResponse.json({ error: 'Sin acceso a este negocio' }, { status: 403 })
  }

  const cookieStore = await cookies()
  cookieStore.set('active_business_id', businessId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })

  return NextResponse.json({ ok: true })
}
