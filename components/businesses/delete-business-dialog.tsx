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
import { createClient } from '@/lib/supabase/client'

interface DeleteBusinessDialogProps {
  business: Business | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DeleteBusinessDialog({ business, open, onOpenChange }: DeleteBusinessDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const handleDelete = async () => {
    if (!business) return

    setIsLoading(true)

    try {
      const { error } = await supabase
        .from('businesses')
        .delete()
        .eq('id', business.id)

      if (error) throw error

      toast.success('Negocio eliminado exitosamente')
      onOpenChange(false)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al eliminar negocio')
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
            Esta acción eliminará permanentemente el negocio <strong>{business?.name}</strong> y todos sus datos asociados (productos, formularios, pedidos).
            Esta acción no se puede deshacer.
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
