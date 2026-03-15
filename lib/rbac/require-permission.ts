// PASO 1 — Guard de autorización con bypass super admin y owner
// Depende de: /workspaces/devcontainers/pedidos-app/lib/rbac/permissions.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/app/api/auth/my-permissions/route.ts

import { getEmployeePermissions } from '@/lib/rbac/permissions'
import { getBusinessActorContext } from '@/lib/rbac/context'
import type { PermissionContext, PermissionResult } from '@/lib/rbac/types'

export async function requirePermission(ctx: PermissionContext): Promise<PermissionResult> {
  if (!ctx.userId) {
    return { authorized: false, reason: 'no_session' }
  }

  const actorContext = await getBusinessActorContext(ctx.userId, ctx.businessId)
  if (!actorContext) {
    return { authorized: false, reason: 'not_employee' }
  }

  if (actorContext.actorType === 'super_admin' || actorContext.actorType === 'owner') {
    return { authorized: true }
  }

  const permissions = await getEmployeePermissions(ctx.userId, ctx.businessId)
  if (!permissions.has(ctx.codename)) {
    return { authorized: false, reason: 'permission_denied' }
  }

  return { authorized: true }
}
