// PASO 1 — Carga memoizada de permisos efectivos y catálogo RBAC
// Depende de: /workspaces/devcontainers/pedidos-app/lib/supabase/server.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/lib/rbac/require-permission.ts

import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'

type PermissionRow = {
  codename: string
}

export const getAllPermissionCodenames = cache(async (): Promise<Set<string>> => {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('permissions')
    .select('codename')

  if (error) {
    throw new Error(error.message)
  }

  const rows = (data ?? []) as PermissionRow[]
  return new Set(rows.map((row) => row.codename))
})

export const getEmployeePermissions = cache(
  async (userId: string, businessId: string): Promise<Set<string>> => {
    const supabase = await createClient()

    const { data, error } = await supabase.rpc('get_employee_permissions', {
      p_user_id: userId,
      p_business_id: businessId,
    })

    if (error) {
      throw new Error(error.message)
    }

    const rows = (data ?? []) as PermissionRow[]
    return new Set(rows.map((row) => row.codename))
  }
)
