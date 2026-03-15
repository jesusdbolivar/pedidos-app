// PASO 5 — Gestión de roles por negocio en contexto super admin
// Depende de: /workspaces/devcontainers/pedidos-app/components/roles/business-roles-manager.tsx
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/admin/tenants/[tenantId]/roles/page.tsx

'use client'

import { useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { BusinessRolesManager } from '@/components/roles/business-roles-manager'

type RoleItem = {
  id: string
  name: string
  businessId: string | null
  isSystemDefault: boolean
  permissionIds: string[]
  activeAssignmentsCount: number
  activeAssignmentBusinessNames: string[]
}

type PermissionItem = {
  id: string
  codename: string
  action: string
  moduleName: string
}

type BusinessBlock = {
  businessId: string
  businessName: string
  businessSlug: string
  roles: RoleItem[]
}

type TenantRolesByBusinessProps = {
  businesses: BusinessBlock[]
  permissions: PermissionItem[]
}

export function TenantRolesByBusiness({ businesses, permissions }: TenantRolesByBusinessProps) {
  const sortedBusinesses = useMemo(
    () => [...businesses].sort((a, b) => a.businessName.localeCompare(b.businessName)),
    [businesses]
  )

  const [activeBusinessId, setActiveBusinessId] = useState<string>(sortedBusinesses[0]?.businessId ?? '')

  const activeBusiness = sortedBusinesses.find((business) => business.businessId === activeBusinessId)

  if (sortedBusinesses.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">Este tenant no tiene negocios activos para administrar roles.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Seleccionar negocio</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 max-w-md">
            <Label htmlFor="admin-tenant-roles-business">Negocio activo</Label>
            <Select value={activeBusinessId} onValueChange={setActiveBusinessId}>
              <SelectTrigger id="admin-tenant-roles-business">
                <SelectValue placeholder="Selecciona un negocio" />
              </SelectTrigger>
              <SelectContent>
                {sortedBusinesses.map((business) => (
                  <SelectItem key={business.businessId} value={business.businessId}>
                    {business.businessName} /{business.businessSlug}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {activeBusiness ? (
        <BusinessRolesManager
          businessId={activeBusiness.businessId}
          roles={activeBusiness.roles}
          permissions={permissions}
        />
      ) : (
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Selecciona un negocio para gestionar sus roles.</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
