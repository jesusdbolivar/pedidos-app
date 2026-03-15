// PASO 5 — UI de gestión de roles por negocio (tenant)
// Depende de: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/businesses/[businessId]/roles/actions.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/businesses/[businessId]/roles/page.tsx

'use client'

import { useMemo, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { z } from 'zod'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { deleteRoleAction, createRoleAction, updateRoleAction } from '@/app/(dashboard)/dashboard/businesses/[businessId]/roles/actions'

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

type BusinessRolesManagerProps = {
  businessId: string
  roles: RoleItem[]
  permissions: PermissionItem[]
}

const roleSchema = z.object({
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(100, 'Nombre demasiado largo'),
  scope: z.enum(['tenant', 'business']),
})

export function BusinessRolesManager({ businessId, roles, permissions }: BusinessRolesManagerProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const [selectedRole, setSelectedRole] = useState<RoleItem | null>(null)
  const [roleName, setRoleName] = useState('')
  const [roleScope, setRoleScope] = useState<'tenant' | 'business'>('business')
  const [selectedPermissions, setSelectedPermissions] = useState<Record<string, boolean>>({})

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

  const resetCreateForm = () => {
    setRoleName('')
    setRoleScope('business')
    setSelectedPermissions({})
  }

  const openCreate = () => {
    resetCreateForm()
    setCreateOpen(true)
  }

  const openEdit = (role: RoleItem) => {
    setSelectedRole(role)
    setRoleName(role.name)
    setRoleScope(role.businessId === null ? 'tenant' : 'business')

    const map: Record<string, boolean> = {}
    for (const permission of permissions) {
      map[permission.id] = role.permissionIds.includes(permission.id)
    }
    setSelectedPermissions(map)
    setEditOpen(true)
  }

  const openDelete = (role: RoleItem) => {
    setSelectedRole(role)
    setDeleteOpen(true)
  }

  const selectedPermissionIds = Object.entries(selectedPermissions)
    .filter(([, checked]) => checked)
    .map(([permissionId]) => permissionId)

  const submitCreate = () => {
    const parsed = roleSchema.safeParse({ name: roleName, scope: roleScope })
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Datos inválidos')
      return
    }

    startTransition(async () => {
      const result = await createRoleAction({
        businessId,
        name: parsed.data.name.trim(),
        scope: parsed.data.scope,
        permissionIds: selectedPermissionIds,
      })

      if (!result.success) {
        toast.error(result.error ?? 'No fue posible crear el rol')
        return
      }

      toast.success('Rol creado correctamente')
      setCreateOpen(false)
      resetCreateForm()
      router.refresh()
    })
  }

  const submitEdit = () => {
    if (!selectedRole) return

    const parsed = roleSchema.safeParse({ name: roleName, scope: roleScope })
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Datos inválidos')
      return
    }

    if (parsed.data.scope !== (selectedRole.businessId === null ? 'tenant' : 'business')) {
      toast.error('No se permite cambiar el alcance del rol existente')
      return
    }

    startTransition(async () => {
      const result = await updateRoleAction({
        businessId,
        roleId: selectedRole.id,
        name: parsed.data.name.trim(),
        permissionIds: selectedPermissionIds,
      })

      if (!result.success) {
        toast.error(result.error ?? 'No fue posible actualizar el rol')
        return
      }

      toast.success('Rol actualizado')
      setEditOpen(false)
      setSelectedRole(null)
      router.refresh()
    })
  }

  const submitDelete = () => {
    if (!selectedRole) return

    startTransition(async () => {
      const result = await deleteRoleAction({
        businessId,
        roleId: selectedRole.id,
      })

      if (!result.success) {
        toast.error(result.error ?? 'No fue posible eliminar el rol')
        return
      }

      toast.success('Rol eliminado')
      setDeleteOpen(false)
      setSelectedRole(null)
      router.refresh()
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Gestiona roles de alcance tenant o negocio y su catálogo de permisos.
        </p>
        <Button onClick={openCreate}>Nuevo rol</Button>
      </div>

      {roles.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Aún no hay roles configurados para este negocio.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {roles.map((role) => (
            <Card key={role.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center justify-between gap-2">
                  <span>{role.name}</span>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{role.businessId ? 'Negocio' : 'Tenant'}</Badge>
                    {role.isSystemDefault ? <Badge>Sistema</Badge> : null}
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Permisos asignados: {role.permissionIds.length}
                </p>
                <p className="text-sm text-muted-foreground">
                  Empleados activos asignados: {role.activeAssignmentsCount}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEdit(role)}
                    disabled={role.isSystemDefault || isPending}
                  >
                    Editar
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => openDelete(role)}
                    disabled={role.isSystemDefault || role.activeAssignmentsCount > 0 || isPending}
                  >
                    Eliminar
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Crear nuevo rol</DialogTitle>
            <DialogDescription>Define nombre, alcance y permisos.</DialogDescription>
          </DialogHeader>
          <RoleFormFields
            roleName={roleName}
            setRoleName={setRoleName}
            roleScope={roleScope}
            setRoleScope={setRoleScope}
            groupedPermissions={groupedPermissions}
            selectedPermissions={selectedPermissions}
            setSelectedPermissions={setSelectedPermissions}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={submitCreate} disabled={isPending}>
              Crear rol
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Editar rol</DialogTitle>
            <DialogDescription>Actualiza nombre y permisos del rol.</DialogDescription>
          </DialogHeader>
          <RoleFormFields
            roleName={roleName}
            setRoleName={setRoleName}
            roleScope={roleScope}
            setRoleScope={setRoleScope}
            groupedPermissions={groupedPermissions}
            selectedPermissions={selectedPermissions}
            setSelectedPermissions={setSelectedPermissions}
            scopeDisabled
          />
          {selectedRole && selectedRole.activeAssignmentsCount > 0 ? (
            <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-3">
              Este rol está asignado a {selectedRole.activeAssignmentsCount} empleado(s) activo(s).
              Cualquier cambio afectará su acceso inmediatamente.
            </p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={submitEdit} disabled={isPending}>
              Guardar cambios
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar rol</DialogTitle>
            <DialogDescription>
              Esta acción eliminará el rol y sus relaciones de permisos.
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm">Rol: <strong>{selectedRole?.name}</strong></p>
          {selectedRole && selectedRole.activeAssignmentsCount > 0 ? (
            <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-3">
              No puedes eliminar este rol porque {selectedRole.activeAssignmentsCount} empleado(s) activo(s) lo tienen asignado.
              {selectedRole.activeAssignmentBusinessNames.length > 0
                ? ` Negocios: ${selectedRole.activeAssignmentBusinessNames.join(', ')}.`
                : ''}
            </p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={submitDelete}
              disabled={isPending || Boolean(selectedRole && selectedRole.activeAssignmentsCount > 0)}
            >
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

type GroupedPermissions = Array<{
  moduleName: string
  items: PermissionItem[]
}>

type RoleFormFieldsProps = {
  roleName: string
  setRoleName: (value: string) => void
  roleScope: 'tenant' | 'business'
  setRoleScope: (value: 'tenant' | 'business') => void
  groupedPermissions: GroupedPermissions
  selectedPermissions: Record<string, boolean>
  setSelectedPermissions: React.Dispatch<React.SetStateAction<Record<string, boolean>>>
  scopeDisabled?: boolean
}

function RoleFormFields({
  roleName,
  setRoleName,
  roleScope,
  setRoleScope,
  groupedPermissions,
  selectedPermissions,
  setSelectedPermissions,
  scopeDisabled = false,
}: RoleFormFieldsProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="role-name">Nombre del rol</Label>
        <Input
          id="role-name"
          value={roleName}
          onChange={(event) => setRoleName(event.target.value)}
          placeholder="Ej: Cajero Principal"
        />
      </div>

      <div className="space-y-2">
        <Label>Alcance</Label>
        <Select
          value={roleScope}
          onValueChange={(value: 'tenant' | 'business') => setRoleScope(value)}
          disabled={scopeDisabled}
        >
          <SelectTrigger>
            <SelectValue placeholder="Selecciona un alcance" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="business">Solo este negocio</SelectItem>
            <SelectItem value="tenant">Todos los negocios del tenant</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>Permisos del rol</Label>
        <div className="max-h-[320px] overflow-y-auto rounded-md border p-3 space-y-3">
          {groupedPermissions.map((group) => (
            <div key={group.moduleName} className="space-y-2">
              <p className="text-sm font-semibold capitalize">{group.moduleName}</p>
              <div className="grid gap-2 md:grid-cols-2">
                {group.items.map((permission) => (
                  <label key={permission.id} className="flex items-center gap-2 rounded border p-2">
                    <Checkbox
                      checked={Boolean(selectedPermissions[permission.id])}
                      onCheckedChange={(checked) => {
                        setSelectedPermissions((prev) => ({
                          ...prev,
                          [permission.id]: Boolean(checked),
                        }))
                      }}
                    />
                    <span className="text-sm">{permission.codename}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
