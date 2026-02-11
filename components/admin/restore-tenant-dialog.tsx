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
import { createClient } from '@/lib/supabase/client'
import { Loader2 } from 'lucide-react'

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
  const supabase = createClient()

  const handleRestore = async () => {
    if (!tenant) return

    setIsLoading(true)
    try {
      const { error } = await supabase
        .from('tenants')
        .update({ 
          deleted_at: null,
          status: 'active'
        })
        .eq('id', tenant.id)

      if (error) throw error

      toast.success('Usuario recuperado exitosamente')
      onOpenChange(false)
      router.refresh()
    } catch (error) {
      console.error('Error restoring tenant:', error)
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
