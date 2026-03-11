'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Business } from '@/types/database'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { softDeleteBusiness } from '@/app/(dashboard)/dashboard/businesses/actions'

interface DeleteBusinessDialogProps {
  business: Business | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DeleteBusinessDialog({ business, open, onOpenChange }: DeleteBusinessDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleDelete = async () => {
    if (!business) return

    setIsLoading(true)

    try {
      const result = await softDeleteBusiness(business.id)

      if (!result.success) {
        throw new Error(result.error)
      }

      toast.success('Negocio eliminado exitosamente')
      onOpenChange(false)
      // Notificar al sidebar que los negocios cambiaron
      window.dispatchEvent(new CustomEvent('businesses:changed'))
      router.refresh()
    } catch (_error) {
      toast.error(_error instanceof Error ? _error.message : 'Error al eliminar negocio')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>¿Eliminar negocio?</DialogTitle>
          <DialogDescription>
            El negocio <strong>{business?.name}</strong> será movido a la papelera.
            Podrás restaurarlo más tarde si lo necesitas.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Eliminar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
