// PASO 4 — Gestión de empleados por negocio en contexto super admin
// Depende de: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/businesses/[businessId]/employees/actions.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/admin/tenants/[tenantId]/employees/page.tsx

'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import {
  setEmployeePermissionOverrideAction,
  setEmployeeRolesAction,
  updateEmployeeStatusAction,
} from '@/app/(dashboard)/dashboard/businesses/[businessId]/employees/actions'

type Role = {
  id: string
  name: string
}

type Permission = {
  id: string
  codename: string
  moduleName: string
}

type Employee = {
  employeeId: string
  name: string
  username: string
  status: 'active' | 'suspended'
  roleIds: string[]
  roleNames: string[]
  directPermissionOverrides: Record<string, 'grant' | 'revoke'>
}

type BusinessBlock = {
  businessId: string
  businessName: string
  businessSlug: string
  roles: Role[]
  permissions: Permission[]
  employees: Employee[]
}

type TenantEmployeesByBusinessProps = {
  businesses: BusinessBlock[]
}

export function TenantEmployeesByBusiness({ businesses }: TenantEmployeesByBusinessProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [expandedBusinessId, setExpandedBusinessId] = useState<string | null>(businesses[0]?.businessId ?? null)
  const [roleSelectionByEmployee, setRoleSelectionByEmployee] = useState<Record<string, Record<string, boolean>>>({})
  const [overrideSelectionByEmployee, setOverrideSelectionByEmployee] = useState<
    Record<string, Record<string, 'grant' | 'revoke' | 'none'>>
  >({})

  const sortedBusinesses = useMemo(
    () => [...businesses].sort((a, b) => a.businessName.localeCompare(b.businessName)),
    [businesses]
  )

  const getRoleSelection = (businessId: string, employee: Employee, roles: Role[]) => {
    const key = `${businessId}:${employee.employeeId}`
    if (roleSelectionByEmployee[key]) {
      return roleSelectionByEmployee[key]
    }

    const map: Record<string, boolean> = {}
    for (const role of roles) {
      map[role.id] = employee.roleIds.includes(role.id)
    }
    return map
  }

  const getOverrideSelection = (businessId: string, employee: Employee, permissions: Permission[]) => {
    const key = `${businessId}:${employee.employeeId}`
    if (overrideSelectionByEmployee[key]) {
      return overrideSelectionByEmployee[key]
    }

    const map: Record<string, 'grant' | 'revoke' | 'none'> = {}
    for (const permission of permissions) {
      map[permission.id] = employee.directPermissionOverrides[permission.id] ?? 'none'
    }
    return map
  }

  const updateEmployeeStatus = (businessId: string, employeeId: string, nextStatus: 'active' | 'suspended') => {
    startTransition(async () => {
      const result = await updateEmployeeStatusAction({ businessId, employeeId, status: nextStatus })
      if (!result.success) {
        toast.error(result.error ?? 'No fue posible actualizar el estado')
        return
      }
      toast.success(nextStatus === 'active' ? 'Empleado activado' : 'Empleado suspendido')
      router.refresh()
    })
  }

  const saveRoles = (businessId: string, employeeId: string, roleMap: Record<string, boolean>) => {
    const roleIds = Object.entries(roleMap)
      .filter(([, checked]) => checked)
      .map(([roleId]) => roleId)

    startTransition(async () => {
      const result = await setEmployeeRolesAction({ businessId, employeeId, roleIds })
      if (!result.success) {
        toast.error(result.error ?? 'No fue posible actualizar los roles')
        return
      }
      toast.success('Roles actualizados')
      router.refresh()
    })
  }

  const saveOverride = (
    businessId: string,
    employeeId: string,
    permissionId: string,
    mode: 'grant' | 'revoke' | 'none'
  ) => {
    startTransition(async () => {
      const result = await setEmployeePermissionOverrideAction({
        businessId,
        employeeId,
        permissionId,
        mode: mode === 'none' ? 'clear' : mode,
      })

      if (!result.success) {
        toast.error(result.error ?? 'No fue posible actualizar el override')
        return
      }

      toast.success('Permiso directo actualizado')
      router.refresh()
    })
  }

  if (sortedBusinesses.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">Este tenant no tiene negocios activos.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {sortedBusinesses.map((business) => {
        const isExpanded = expandedBusinessId === business.businessId
        return (
          <Card key={business.businessId}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-3">
                <div>
                  <p>{business.businessName}</p>
                  <p className="text-xs text-muted-foreground font-normal">/{business.businessSlug}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setExpandedBusinessId(isExpanded ? null : business.businessId)}
                >
                  {isExpanded ? 'Ocultar' : 'Expandir'}
                </Button>
              </CardTitle>
            </CardHeader>

            {isExpanded && (
              <CardContent className="space-y-4">
                {business.employees.length > 0 ? (
                  business.employees.map((employee) => {
                    const roleKey = `${business.businessId}:${employee.employeeId}`
                    const currentRoleSelection = getRoleSelection(business.businessId, employee, business.roles)
                    const currentOverrideSelection = getOverrideSelection(
                      business.businessId,
                      employee,
                      business.permissions
                    )

                    return (
                      <div key={employee.employeeId} className="rounded-md border p-4 space-y-4">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium">{employee.name}</span>
                            <Badge variant="outline">@{employee.username}</Badge>
                            <Badge variant={employee.status === 'active' ? 'default' : 'destructive'}>
                              {employee.status}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2">
                            <Label htmlFor={`status-${roleKey}`} className="text-sm">
                              Estado
                            </Label>
                            <Switch
                              id={`status-${roleKey}`}
                              checked={employee.status === 'active'}
                              onCheckedChange={(checked) =>
                                updateEmployeeStatus(
                                  business.businessId,
                                  employee.employeeId,
                                  checked ? 'active' : 'suspended'
                                )
                              }
                              disabled={isPending}
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <p className="text-sm font-semibold">Roles</p>
                          <div className="grid gap-2 md:grid-cols-2">
                            {business.roles.map((role) => (
                              <label key={role.id} className="flex items-center justify-between rounded-md border p-2">
                                <span className="text-sm">{role.name}</span>
                                <Switch
                                  checked={Boolean(currentRoleSelection[role.id])}
                                  onCheckedChange={(checked) => {
                                    setRoleSelectionByEmployee((prev) => ({
                                      ...prev,
                                      [roleKey]: {
                                        ...currentRoleSelection,
                                        [role.id]: checked,
                                      },
                                    }))
                                  }}
                                />
                              </label>
                            ))}
                          </div>
                          <Button
                            size="sm"
                            onClick={() => saveRoles(business.businessId, employee.employeeId, currentRoleSelection)}
                            disabled={isPending}
                          >
                            Guardar roles
                          </Button>
                        </div>

                        <div className="space-y-2">
                          <p className="text-sm font-semibold">Permisos directos</p>
                          <div className="grid gap-2">
                            {business.permissions.map((permission) => {
                              const mode = currentOverrideSelection[permission.id] ?? 'none'
                              return (
                                <div key={permission.id} className="rounded-md border p-2">
                                  <p className="text-sm font-medium">{permission.codename}</p>
                                  <div className="flex flex-wrap gap-2 mt-2">
                                    <Button
                                      size="sm"
                                      variant={mode === 'grant' ? 'default' : 'outline'}
                                      onClick={() => {
                                        setOverrideSelectionByEmployee((prev) => ({
                                          ...prev,
                                          [roleKey]: {
                                            ...currentOverrideSelection,
                                            [permission.id]: 'grant',
                                          },
                                        }))
                                        saveOverride(
                                          business.businessId,
                                          employee.employeeId,
                                          permission.id,
                                          'grant'
                                        )
                                      }}
                                      disabled={isPending}
                                    >
                                      Otorgado
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant={mode === 'revoke' ? 'destructive' : 'outline'}
                                      onClick={() => {
                                        setOverrideSelectionByEmployee((prev) => ({
                                          ...prev,
                                          [roleKey]: {
                                            ...currentOverrideSelection,
                                            [permission.id]: 'revoke',
                                          },
                                        }))
                                        saveOverride(
                                          business.businessId,
                                          employee.employeeId,
                                          permission.id,
                                          'revoke'
                                        )
                                      }}
                                      disabled={isPending}
                                    >
                                      Revocado
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant={mode === 'none' ? 'secondary' : 'outline'}
                                      onClick={() => {
                                        setOverrideSelectionByEmployee((prev) => ({
                                          ...prev,
                                          [roleKey]: {
                                            ...currentOverrideSelection,
                                            [permission.id]: 'none',
                                          },
                                        }))
                                        saveOverride(
                                          business.businessId,
                                          employee.employeeId,
                                          permission.id,
                                          'none'
                                        )
                                      }}
                                      disabled={isPending}
                                    >
                                      Sin override
                                    </Button>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                    )
                  })
                ) : (
                  <p className="text-sm text-muted-foreground">Este negocio no tiene empleados vinculados.</p>
                )}
              </CardContent>
            )}
          </Card>
        )
      })}
    </div>
  )
}
