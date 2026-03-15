// PASO 1 — Tipos base para contexto RBAC con super admin
// Depende de: /workspaces/devcontainers/pedidos-app/types/database.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/lib/rbac/require-permission.ts

export type PermissionContext = {
  userId: string
  businessId: string
  codename: string
}

export type PermissionResult =
  | { authorized: true }
  | { authorized: false; reason: 'no_session' | 'not_employee' | 'permission_denied' }

export type ActorType = 'super_admin' | 'owner' | 'employee'

export type BusinessActorContext = {
  userId: string
  businessId: string
  tenantId: string
  actorType: ActorType
  businessEmployeeId: string | null
}
