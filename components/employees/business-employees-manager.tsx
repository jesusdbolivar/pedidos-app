// PASO 3 — UI de gestión de empleados por negocio (tenant)
// Depende de: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/businesses/[businessId]/employees/actions.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/businesses/[businessId]/employees/page.tsx

'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { z } from 'zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Checkbox } from '@/components/ui/checkbox'
import {
  createEmployeeAction,
  deleteNativeEmployeeAction,
  inheritEmployeesAction,
  setEmployeePermissionOverrideAction,
  setEmployeeRolesAction,
  unlinkInheritedEmployeeAction,
  updateEmployeeNameAction,
  updateEmployeeStatusAction,
} from '@/app/(dashboard)/dashboard/businesses/[businessId]/employees/actions'

type EmployeeListItem = {
  businessEmployeeId: string
  employeeId: string
  name: string
  username: string
  employeeStatus: 'active' | 'suspended'
  relationStatus: string
  isOwnerCreated: boolean
  roleIds: string[]
  roleNames: string[]
  directPermissionOverrides: Record<string, 'grant' | 'revoke'>
}

type RoleItem = {
  id: string
  name: string
  businessId: string | null
  isSystemDefault: boolean
}

type PermissionItem = {
  id: string
  codename: string
  action: string
  moduleName: string
}

type InheritableEmployee = {
  id: string
  name: string
  username: string
  status: 'active' | 'suspended'
}

type BusinessEmployeesManagerProps = {
  businessId: string
  employees: EmployeeListItem[]
  roles: RoleItem[]
  permissions: PermissionItem[]
  inheritableEmployees: InheritableEmployee[]
}

const createSchema = z.object({
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
  username: z
    .string()
    .min(3, 'El username debe tener al menos 3 caracteres')
    .max(50, 'El username no puede superar 50 caracteres')
    .regex(/^[a-z0-9._-]+$/, 'Solo letras minúsculas, números, punto, guion y guion bajo'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
})

export function BusinessEmployeesManager({
  businessId,
  employees,
  roles,
  permissions,
  inheritableEmployees,
}: BusinessEmployeesManagerProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const [createOpen, setCreateOpen] = useState(false)
  const [inheritOpen, setInheritOpen] = useState(false)
  const [manageOpen, setManageOpen] = useState(false)
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeListItem | null>(null)
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')

  const [createForm, setCreateForm] = useState({ name: '', username: '', password: '' })
  const [createFieldErrors, setCreateFieldErrors] = useState<Record<string, string>>({})

  const [inheritSearch, setInheritSearch] = useState('')
  const [inheritSelection, setInheritSelection] = useState<Record<string, boolean>>({})

  const [roleSelection, setRoleSelection] = useState<Record<string, boolean>>({})
  const [permissionOverrides, setPermissionOverrides] = useState<Record<string, 'grant' | 'revoke' | 'none'>>({})

  const groupedPermissions = useMemo(() => {
    const map = new Map<string, PermissionItem[]>()
    for (const permission of permissions) {
      if (!map.has(permission.moduleName)) {
        map.set(permission.moduleName, [])
      }
      map.get(permission.moduleName)!.push(permission)
    }
    return Array.from(map.entries()).map(([moduleName, items]) => ({
      moduleName,
      items: items.sort((a, b) => a.codename.localeCompare(b.codename)),
    }))
  }, [permissions])

  const filteredInheritable = useMemo(() => {
    const query = inheritSearch.trim().toLowerCase()
    if (!query) {
      return inheritableEmployees
    }
    return inheritableEmployees.filter((employee) => {
      const haystack = `${employee.name} ${employee.username}`.toLowerCase()
      return haystack.includes(query)
    })
  }, [inheritableEmployees, inheritSearch])

  const openManagePanel = (employee: EmployeeListItem) => {
    setSelectedEmployee(employee)

    const roleMap: Record<string, boolean> = {}
    for (const role of roles) {
      roleMap[role.id] = employee.roleIds.includes(role.id)
    }
    setRoleSelection(roleMap)

    const permissionMap: Record<string, 'grant' | 'revoke' | 'none'> = {}
    for (const permission of permissions) {
      const currentOverride = employee.directPermissionOverrides[permission.id]
      permissionMap[permission.id] = currentOverride ?? 'none'
    }
    setPermissionOverrides(permissionMap)
    setManageOpen(true)
  }

  const refreshAfterSuccess = () => {
    router.refresh()
  }

  const handleCreateEmployee = () => {
    const parsed = createSchema.safeParse(createForm)
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0]
        if (typeof key === 'string' && !fieldErrors[key]) {
          fieldErrors[key] = issue.message
        }
      }
      setCreateFieldErrors(fieldErrors)
      return
    }

    setCreateFieldErrors({})

    startTransition(async () => {
      const result = await createEmployeeAction({
        businessId,
        name: parsed.data.name,
        username: parsed.data.username,
        password: parsed.data.password,
      })

      if (!result.success) {
        setCreateFieldErrors(result.fieldErrors ?? {})
        toast.error(result.error ?? 'No fue posible crear el empleado')
        return
      }

      toast.success('Empleado creado correctamente')
      setCreateForm({ name: '', username: '', password: '' })
      setCreateOpen(false)
      refreshAfterSuccess()
    })
  }

  const handleInheritEmployees = () => {
    const employeeIds = Object.entries(inheritSelection)
      .filter(([, checked]) => checked)
      .map(([employeeId]) => employeeId)

    if (employeeIds.length === 0) {
      toast.error('Selecciona al menos un empleado para heredar')
      return
    }

    startTransition(async () => {
      const result = await inheritEmployeesAction({ businessId, employeeIds })
      if (!result.success) {
        toast.error(result.error ?? 'No fue posible heredar empleados')
        return
      }

      toast.success('Empleados heredados correctamente')
      setInheritSelection({})
      setInheritSearch('')
      setInheritOpen(false)
      refreshAfterSuccess()
    })
  }

  const handleStartEditName = (employee: EmployeeListItem) => {
    setEditingEmployeeId(employee.employeeId)
    setEditingName(employee.name)
  }

  const handleSaveEditName = (employeeId: string) => {
    if (!editingName.trim()) {
      toast.error('El nombre no puede estar vacío')
      return
    }

    startTransition(async () => {
      const result = await updateEmployeeNameAction({
        businessId,
        employeeId,
        name: editingName.trim(),
      })

      if (!result.success) {
        toast.error(result.error ?? 'No fue posible actualizar el nombre')
        return
      }

      toast.success('Nombre actualizado')
      setEditingEmployeeId(null)
      setEditingName('')
      refreshAfterSuccess()
    })
  }

  const handleToggleStatus = (employee: EmployeeListItem, nextStatus: 'active' | 'suspended') => {
    startTransition(async () => {
      const result = await updateEmployeeStatusAction({
        businessId,
        employeeId: employee.employeeId,
        status: nextStatus,
      })

      if (!result.success) {
        toast.error(result.error ?? 'No fue posible actualizar el estado')
        return
      }

      toast.success(nextStatus === 'active' ? 'Empleado activado' : 'Empleado suspendido')
      refreshAfterSuccess()
    })
  }

  const handleSaveRoles = () => {
    if (!selectedEmployee) return

    const roleIds = Object.entries(roleSelection)
      .filter(([, checked]) => checked)
      .map(([roleId]) => roleId)

    startTransition(async () => {
      const result = await setEmployeeRolesAction({
        businessId,
        employeeId: selectedEmployee.employeeId,
        roleIds,
      })

      if (!result.success) {
        toast.error(result.error ?? 'No fue posible actualizar roles')
        return
      }

      toast.success('Roles actualizados')
      refreshAfterSuccess()
    })
  }

  const handleOverrideChange = (permissionId: string, mode: 'grant' | 'revoke' | 'none') => {
    if (!selectedEmployee) return

    setPermissionOverrides((prev) => ({ ...prev, [permissionId]: mode }))

    startTransition(async () => {
      const result = await setEmployeePermissionOverrideAction({
        businessId,
        employeeId: selectedEmployee.employeeId,
        permissionId,
        mode: mode === 'none' ? 'clear' : mode,
      })

      if (!result.success) {
        toast.error(result.error ?? 'No fue posible actualizar el permiso directo')
        return
      }

      toast.success('Permiso directo actualizado')
      refreshAfterSuccess()
    })
  }

  const handleRemoveEmployee = (employee: EmployeeListItem) => {
    const actionName = employee.isOwnerCreated ? 'eliminar' : 'desvincular'
    const confirmed = window.confirm(
      employee.isOwnerCreated
        ? `¿Seguro que quieres eliminar al empleado ${employee.name}? Esta acción es global en el tenant.`
        : `¿Seguro que quieres desvincular al empleado heredado ${employee.name} de este negocio?`
    )

    if (!confirmed) return

    startTransition(async () => {
      const result = employee.isOwnerCreated
        ? await deleteNativeEmployeeAction({ businessId, employeeId: employee.employeeId })
        : await unlinkInheritedEmployeeAction({ businessId, employeeId: employee.employeeId })

      if (!result.success) {
        toast.error(result.error ?? `No fue posible ${actionName} el empleado`)
        return
      }

      toast.success(employee.isOwnerCreated ? 'Empleado eliminado' : 'Empleado desvinculado')
      refreshAfterSuccess()
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => setCreateOpen(true)}>Crear empleado</Button>
        <Button variant="outline" onClick={() => setInheritOpen(true)}>
          Heredar empleado existente
        </Button>
      </div>

      <div className="grid gap-4">
        {employees.map((employee) => (
          <Card key={employee.businessEmployeeId}>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2 flex-wrap">
                {editingEmployeeId === employee.employeeId ? (
                  <div className="flex items-center gap-2 w-full">
                    <Input
                      value={editingName}
                      onChange={(event) => setEditingName(event.target.value)}
                      className="max-w-sm"
                    />
                    <Button size="sm" onClick={() => handleSaveEditName(employee.employeeId)} disabled={isPending}>
                      Guardar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingEmployeeId(null)
                        setEditingName('')
                      }}
                    >
                      Cancelar
                    </Button>
                  </div>
                ) : (
                  <>
                    <span>{employee.name}</span>
                    <Badge variant="outline">@{employee.username}</Badge>
                    <Badge variant={employee.employeeStatus === 'active' ? 'default' : 'destructive'}>
                      {employee.employeeStatus === 'active' ? 'Activo' : 'Suspendido'}
                    </Badge>
                    <Badge variant={employee.isOwnerCreated ? 'default' : 'secondary'}>
                      {employee.isOwnerCreated ? 'Nativo' : 'Heredado'}
                    </Badge>
                  </>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium mb-2">Roles asignados</p>
                <div className="flex flex-wrap gap-2">
                  {employee.roleNames.length > 0 ? (
                    employee.roleNames.map((roleName) => (
                      <Badge key={roleName} variant="outline">
                        {roleName}
                      </Badge>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">Sin roles asignados</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 items-center">
                <Button size="sm" variant="outline" onClick={() => handleStartEditName(employee)} disabled={isPending}>
                  Editar nombre
                </Button>
                <div className="flex items-center gap-2 rounded-md border px-3 py-1.5">
                  <Label htmlFor={`status-${employee.employeeId}`} className="text-sm">
                    Estado
                  </Label>
                  <Switch
                    id={`status-${employee.employeeId}`}
                    checked={employee.employeeStatus === 'active'}
                    onCheckedChange={(checked) =>
                      handleToggleStatus(employee, checked ? 'active' : 'suspended')
                    }
                    disabled={isPending}
                  />
                </div>
                <Button size="sm" variant="outline" onClick={() => openManagePanel(employee)} disabled={isPending}>
                  Gestionar roles y permisos
                </Button>
                <Button
                  size="sm"
                  variant={employee.isOwnerCreated ? 'destructive' : 'outline'}
                  onClick={() => handleRemoveEmployee(employee)}
                  disabled={isPending}
                >
                  {employee.isOwnerCreated ? 'Eliminar' : 'Desvincular'}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}

        {employees.length === 0 && (
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">No hay empleados vinculados a este negocio.</p>
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Crear empleado</DialogTitle>
            <DialogDescription>
              El empleado se creará como nativo del negocio y sin roles asignados inicialmente.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="employee-name">Nombre completo</Label>
              <Input
                id="employee-name"
                value={createForm.name}
                onChange={(event) => setCreateForm((prev) => ({ ...prev, name: event.target.value }))}
              />
              {createFieldErrors.name && <p className="text-xs text-red-600">{createFieldErrors.name}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="employee-username">Username</Label>
              <Input
                id="employee-username"
                value={createForm.username}
                onChange={(event) =>
                  setCreateForm((prev) => ({ ...prev, username: event.target.value.toLowerCase() }))
                }
              />
              {createFieldErrors.username && <p className="text-xs text-red-600">{createFieldErrors.username}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="employee-password">Contraseña inicial</Label>
              <Input
                id="employee-password"
                type="password"
                value={createForm.password}
                onChange={(event) => setCreateForm((prev) => ({ ...prev, password: event.target.value }))}
              />
              {createFieldErrors.password && <p className="text-xs text-red-600">{createFieldErrors.password}</p>}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleCreateEmployee} disabled={isPending}>
              Crear
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={inheritOpen} onOpenChange={setInheritOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Heredar empleado existente</DialogTitle>
            <DialogDescription>
              Selecciona empleados del tenant que aún no estén vinculados a este negocio.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <Input
              placeholder="Buscar por nombre o username"
              value={inheritSearch}
              onChange={(event) => setInheritSearch(event.target.value)}
            />

            <div className="max-h-72 overflow-auto space-y-2 rounded-md border p-3">
              {filteredInheritable.length > 0 ? (
                filteredInheritable.map((employee) => (
                  <label
                    key={employee.id}
                    className="flex items-center justify-between gap-3 rounded-md border p-2 cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-medium">{employee.name}</p>
                      <p className="text-xs text-muted-foreground">@{employee.username}</p>
                    </div>
                    <Checkbox
                      checked={Boolean(inheritSelection[employee.id])}
                      onCheckedChange={(checked) =>
                        setInheritSelection((prev) => ({
                          ...prev,
                          [employee.id]: Boolean(checked),
                        }))
                      }
                    />
                  </label>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No hay empleados disponibles para heredar.</p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setInheritOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleInheritEmployees} disabled={isPending}>
              Confirmar herencia
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={manageOpen} onOpenChange={setManageOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Gestionar roles y permisos</DialogTitle>
            <DialogDescription>
              Ajusta roles del negocio y permisos directos para {selectedEmployee?.name ?? 'el empleado'}.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Roles disponibles</h3>
              <div className="space-y-2 rounded-md border p-3 max-h-72 overflow-auto">
                {roles.length > 0 ? (
                  roles.map((role) => (
                    <label key={role.id} className="flex items-center justify-between gap-3 rounded-md border p-2">
                      <div>
                        <p className="text-sm font-medium">{role.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {role.businessId ? 'Rol del negocio actual' : 'Rol global del tenant'}
                        </p>
                      </div>
                      <Switch
                        checked={Boolean(roleSelection[role.id])}
                        onCheckedChange={(checked) =>
                          setRoleSelection((prev) => ({
                            ...prev,
                            [role.id]: checked,
                          }))
                        }
                      />
                    </label>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No hay roles disponibles.</p>
                )}
              </div>
              <Button onClick={handleSaveRoles} disabled={isPending}>
                Guardar roles
              </Button>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Permisos adicionales</h3>
              <div className="space-y-3 rounded-md border p-3 max-h-72 overflow-auto">
                {groupedPermissions.map((group) => (
                  <div key={group.moduleName} className="space-y-2">
                    <p className="text-xs font-semibold uppercase text-muted-foreground">{group.moduleName}</p>
                    <div className="space-y-2">
                      {group.items.map((permission) => {
                        const mode = permissionOverrides[permission.id] ?? 'none'
                        return (
                          <div key={permission.id} className="rounded-md border p-2">
                            <p className="text-sm font-medium">{permission.codename}</p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                variant={mode === 'grant' ? 'default' : 'outline'}
                                onClick={() => handleOverrideChange(permission.id, 'grant')}
                                disabled={isPending}
                              >
                                Otorgado
                              </Button>
                              <Button
                                size="sm"
                                variant={mode === 'revoke' ? 'destructive' : 'outline'}
                                onClick={() => handleOverrideChange(permission.id, 'revoke')}
                                disabled={isPending}
                              >
                                Revocado
                              </Button>
                              <Button
                                size="sm"
                                variant={mode === 'none' ? 'secondary' : 'outline'}
                                onClick={() => handleOverrideChange(permission.id, 'none')}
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
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setManageOpen(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
