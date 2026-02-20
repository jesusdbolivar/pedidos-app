'use client'

import { useState, useEffect } from 'react'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Loader2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { businessSchema, type BusinessFormData } from '@/lib/validations/business'
import { createClient } from '@/lib/supabase/client'
import { compressImage } from '@/lib/image-compression'

interface EditBusinessDialogProps {
  business: Business | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditBusinessDialog({ business, open, onOpenChange }: EditBusinessDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const router = useRouter()
  const supabase = createClient()

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<BusinessFormData>({
    resolver: zodResolver(businessSchema),
  })

  useEffect(() => {
    if (business) {
      reset({
        name: business.name,
        description: business.description || '',
        contact_email: business.contact_email || '',
        contact_phone: business.contact_phone || '',
      })
      // Inicializar preview con la imagen existente
      setImagePreview(business.image_url || null)
    }
  }, [business, reset])

  const onSubmit = async (data: BusinessFormData) => {
    if (!business) return

    setIsLoading(true)

    try {
      let imageUrl = business.image_url

      // Subir nueva imagen si se seleccionó
      if (imageFile) {
        // Eliminar imagen anterior si existe
        if (business.image_url) {
          const oldPath = business.image_url.split('/businesses/')[1]
          if (oldPath) {
            await supabase.storage.from('businesses').remove([oldPath])
          }
        }

        const { data: { user } } = await supabase.auth.getUser()
        if (!user) throw new Error('No autenticado')

        const fileExt = imageFile.name.split('.').pop()
        const fileName = `${user.id}/${Date.now()}.${fileExt}`

        const { error: uploadError } = await supabase.storage
          .from('businesses')
          .upload(fileName, imageFile)

        if (uploadError) throw uploadError

        const { data: { publicUrl } } = supabase.storage
          .from('businesses')
          .getPublicUrl(fileName)

        imageUrl = publicUrl
      } else if (!imagePreview && business.image_url) {
        // Si se eliminó el preview y había una imagen, eliminar del storage
        const oldPath = business.image_url.split('/businesses/')[1]
        if (oldPath) {
          await supabase.storage.from('businesses').remove([oldPath])
        }
        imageUrl = null
      }

      const { error } = await supabase
        .from('businesses')
        .update({
          name: data.name,
          description: data.description || null,
          contact_email: data.contact_email || null,
          contact_phone: data.contact_phone || null,
          image_url: imageUrl,
        })
        .eq('id', business.id)

      if (error) throw error

      toast.success('Negocio actualizado exitosamente')
      onOpenChange(false)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al actualizar negocio')
    } finally {
      setIsLoading(false)
    }
  }

    const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) {
        if (file.size > 10 * 1024 * 1024) {
          toast.error('La imagen no puede superar los 10MB')
          return
        }
        if (!['image/jpeg', 'image/png', 'image/jpg'].includes(file.type)) {
          toast.error('Solo se permiten imágenes JPG o PNG')
          return
        }

        try {
          toast.loading('Comprimiendo imagen...')
          const compressedFile = await compressImage(file, 800, 800, 0.85)
          toast.dismiss()

          const originalSizeKB = (file.size / 1024).toFixed(2)
          const compressedSizeKB = (compressedFile.size / 1024).toFixed(2)
          const savings = ((1 - compressedFile.size / file.size) * 100).toFixed(0)

          toast.success(`Imagen optimizada: ${originalSizeKB}KB → ${compressedSizeKB}KB (${savings}% menos)`)

          setImageFile(compressedFile)
          const reader = new FileReader()
          reader.onloadend = () => {
            setImagePreview(reader.result as string)
          }
          reader.readAsDataURL(compressedFile)
        } catch (error) {
          toast.dismiss()
          toast.error('Error al comprimir la imagen')
          console.error(error)
        }
      }
    }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle>Editar Negocio</DialogTitle>
            <DialogDescription>
              Actualiza la información de tu negocio
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="image">Imagen del Negocio (Opcional)</Label>
              <div className="flex items-center gap-4">
                {imagePreview ? (
                  <div className="relative h-32 w-32 rounded-lg overflow-hidden border group">
                    <img src={imagePreview} alt="Preview" className="object-cover h-full w-full" />
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => {
                        setImageFile(null)
                        setImagePreview(null)
                        const input = document.getElementById('edit-image') as HTMLInputElement
                        if (input) input.value = ''
                        toast.success('Imagen eliminada')
                      }}
                      disabled={isLoading}
                    >
                      ✕
                    </Button>
                  </div>
                ) : (
                  <div className="h-32 w-32 rounded-lg border-2 border-dashed flex flex-col items-center justify-center bg-slate-50 text-center p-2">
                    <Upload className="h-8 w-8 text-slate-400 mb-1" />
                    <p className="text-xs text-slate-500 font-medium">Recomendado:</p>
                    <p className="text-xs text-slate-400">800x800px</p>
                  </div>
                )}
                <div className="flex-1">
                  <Input
                    id="edit-image"
                    type="file"
                    accept="image/jpeg,image/png,image/jpg"
                    onChange={handleImageChange}
                    disabled={isLoading}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    JPG o PNG, máximo 10MB. Dimensiones recomendadas: 800x800px (cuadrada)
                  </p>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-name">Nombre del Negocio *</Label>
              <Input
                id="edit-name"
                placeholder="Mi Negocio"
                {...register('name')}
                disabled={isLoading}
              />
              {errors.name && (
                <p className="text-sm text-red-500">{errors.name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">Descripción</Label>
              <Textarea
                id="edit-description"
                placeholder="Describe tu negocio..."
                rows={3}
                {...register('description')}
                disabled={isLoading}
              />
              {errors.description && (
                <p className="text-sm text-red-500">{errors.description.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-contact-email">Email de Contacto</Label>
              <Input
                id="edit-contact-email"
                type="email"
                placeholder="contacto@ejemplo.com"
                {...register('contact_email')}
                disabled={isLoading}
              />
              {errors.contact_email && (
                <p className="text-sm text-red-500">{errors.contact_email.message}</p>
              )}
              <p className="text-xs text-muted-foreground">
                Este email aparecerá en los correos de confirmación enviados a los clientes
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-contact-phone">Teléfono de Contacto</Label>
              <Input
                id="edit-contact-phone"
                type="tel"
                placeholder="+57 300 1234567"
                {...register('contact_phone')}
                disabled={isLoading}
              />
              {errors.contact_phone && (
                <p className="text-sm text-red-500">{errors.contact_phone.message}</p>
              )}
              <p className="text-xs text-muted-foreground">
                Este teléfono aparecerá en los correos de confirmación enviados a los clientes
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar Cambios
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
