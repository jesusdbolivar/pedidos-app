// PASO 3 — Diálogo de restauración de tenant (refactorizado a server action)
// Depende de: app/(dashboard)/dashboard/admin/tenants/admin-actions.ts
// Es importado por: components/admin/deleted-tenants-list.tsx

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
import { restoreTenant } from '@/app/(dashboard)/dashboard/admin/tenants/admin-actions'

interface RestoreTenantDialogProps {
  tenant: {
    id: string
    email: string
    name: string
  } | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function RestoreTenantDialog({ tenant, open, onOpenChange }: RestoreTenantDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleRestore = async () => {
    if (!tenant) return

    setIsLoading(true)
    try {
      const result = await restoreTenant(tenant.id)
      if (result.error) throw new Error(result.error)

      toast.success('Usuario recuperado exitosamente')
      onOpenChange(false)
      router.refresh()
    } catch (_error) {
      console.error('Error restoring tenant:', _error)
      toast.error('Error al recuperar el usuario')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Recuperar usuario?</AlertDialogTitle>
          <AlertDialogDescription>
            El usuario <strong>{tenant?.email}</strong> será reactivado y podrá volver a acceder al sistema.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={handleRestore} disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Recuperar Usuario
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
