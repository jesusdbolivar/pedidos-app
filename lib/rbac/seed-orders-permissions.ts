// PASO 5 — Auto-seed de permisos de pedidos para RBAC
// Depende de: /workspaces/devcontainers/pedidos-app/lib/supabase/admin.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/app/api/permissions/route.ts

import { createServiceClient } from '@/lib/supabase/admin'

type ModuleRow = { id: string }

export async function ensureOrdersPermissionsSeeded(): Promise<void> {
  const admin = createServiceClient()

  const { data: moduleRow, error: moduleError } = await admin
    .from('sys_modules')
    .upsert(
      {
        name: 'orders',
        description: 'Gestion operativa de pedidos',
        is_system: true,
      },
      { onConflict: 'name' }
    )
    .select('id')
    .single<ModuleRow>()

  if (moduleError || !moduleRow) {
    throw new Error(moduleError?.message ?? 'No fue posible asegurar modulo orders')
  }

  const rows = [
    {
      module_id: moduleRow.id,
      action: 'ver',
      codename: 'orders.ver',
      description: 'Permite ver pedidos del negocio',
      is_system: true,
    },
    {
      module_id: moduleRow.id,
      action: 'crear',
      codename: 'orders.crear',
      description: 'Permite crear pedidos del negocio',
      is_system: true,
    },
    {
      module_id: moduleRow.id,
      action: 'editar_estado',
      codename: 'orders.editar_estado',
      description: 'Permite actualizar estado de pedidos',
      is_system: true,
    },
  ]

  const { error: permissionsError } = await admin
    .from('permissions')
    .upsert(rows, { onConflict: 'codename' })

  if (permissionsError) {
    throw new Error(permissionsError.message)
  }
}
