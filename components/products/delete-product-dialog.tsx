'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Product } from '@/types/database'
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
import { hardDelete } from '@/lib/supabase/soft-delete'

interface DeleteProductDialogProps {
  product: Product | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DeleteProductDialog({ product, open, onOpenChange }: DeleteProductDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const handleDelete = async () => {
    if (!product) return

    setIsLoading(true)

    try {
      // Si el producto tiene imágenes en Storage, las eliminamos
      if (product.image_urls && Array.isArray(product.image_urls)) {
        for (const imageUrl of product.image_urls) {
          // Si es una URL externa (comienza con http), no eliminarla
          if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
            continue
          }
          
          // Es un path relativo (nuevo formato) o una URL antigua de Storage
          let pathToDelete = imageUrl
          
          // Si contiene '/products/', es una URL antigua, extraer el path relativo
          if (imageUrl.includes('/storage/v1/object/public/products/')) {
            const parts = imageUrl.split('/storage/v1/object/public/products/')
            if (parts.length > 1) {
              pathToDelete = parts[1]
            }
          }
          
          // Eliminar el archivo del Storage
          if (pathToDelete) {
            const { error: rmError } = await supabase.storage.from('products').remove([pathToDelete])
            if (rmError) {
              console.error('Error removing product image from storage', rmError)
            }
          }
        }
      }

      // Borrado permanente de la fila en la tabla
      const result = await hardDelete('products', product.id)

      if (!result.success) {
        throw new Error(result.error)
      }

      toast.success('Producto eliminado exitosamente')
      onOpenChange(false)
      router.refresh()
    } catch (_error) {
      toast.error(_error instanceof Error ? _error.message : 'Error al eliminar producto')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>¿Eliminar producto?</DialogTitle>
          <DialogDescription>
            <span className="text-red-600">Esta acción no se puede deshacer.</span> El producto <strong>{product?.name}</strong> se eliminará permanentemente del sistema junto con su imagen (si tiene). Si lo deseas, primero puedes cerrar este cuadro y editar el producto.
          </DialogDescription>
          <p className="text-sm text-muted-foreground mt-2">
            Las órdenes existentes con este producto conservarán su nombre y precio en el historial.
          </p>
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
