// PASO 4 — Helpers de autorización RBAC para API routes
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/require-permission.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/app/api/employees/route.ts

import { createClient } from '@/lib/supabase/server'
import { requirePermission } from '@/lib/rbac/require-permission'

export async function getApiUserId(): Promise<string | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return user?.id ?? null
}

export async function canAccessBusinessByPermission(params: {
  userId: string
  businessId: string
  codename: string
}) {
  return requirePermission({
    userId: params.userId,
    businessId: params.businessId,
    codename: params.codename,
  })
}
