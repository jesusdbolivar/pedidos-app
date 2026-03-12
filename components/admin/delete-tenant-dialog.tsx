// PASO 3 — Diálogo de desactivación de tenant (refactorizado a server action)
// Depende de: app/(dashboard)/dashboard/admin/tenants/admin-actions.ts
// Es importado por: components/admin/admin-tenants-list.tsx

'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { softDeleteTenant } from '@/app/(dashboard)/dashboard/admin/tenants/admin-actions'

interface DeleteTenantDialogProps {
  tenant: {
    id: string
    email: string
    name: string
  } | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DeleteTenantDialog({ tenant, open, onOpenChange }: DeleteTenantDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleDelete = async () => {
    if (!tenant) return

    setIsLoading(true)
    try {
      const result = await softDeleteTenant(tenant.id)
      if (result.error) throw new Error(result.error)

      toast.success('Usuario desactivado correctamente')
      onOpenChange(false)
      router.refresh()
    } catch (_error) {
      console.error('Error deleting tenant:', _error)
      toast.error('Error al desactivar el usuario')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Desactivar usuario?</AlertDialogTitle>
          <AlertDialogDescription>
            El usuario <strong>{tenant?.email}</strong> será desactivado y no podrá acceder al sistema.
            Podrás recuperarlo más tarde desde la sección de usuarios eliminados.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={isLoading}
            className="bg-destructive hover:bg-destructive/90"
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Desactivar Usuario
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
