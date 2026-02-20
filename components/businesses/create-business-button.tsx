'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Plus, Loader2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { businessSchema, type BusinessFormData, generateSlug } from '@/lib/validations/business'
import { createClient } from '@/lib/supabase/client'
import { compressImage } from '@/lib/image-compression'

interface CreateBusinessButtonProps {
  canCreate: boolean
  currentCount: number
  maxCount: number
}

export function CreateBusinessButton({ canCreate, currentCount, maxCount }: CreateBusinessButtonProps) {
  const [open, setOpen] = useState(false)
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

  const onSubmit = async (data: BusinessFormData) => {
    setIsLoading(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('No autenticado')

      // Verificar límite de negocios
      if (!canCreate) {
        throw new Error(`Has alcanzado el límite de ${maxCount} negocios`)
      }

      // Verificar si puede crear múltiples negocios
      if (currentCount >= 1) {
        const { data: features } = await supabase
          .from('feature_flags')
          .select('feature_multiple_businesses')
          .eq('tenant_id', user.id)
          .single()

        if (!features?.feature_multiple_businesses) {
          throw new Error('No tienes habilitada la funcionalidad de múltiples negocios. Solo puedes tener 1 negocio.')
        }
      }

      const slug = data.slug || generateSlug(data.name)

      let imageUrl = null

      // Subir imagen si existe
      if (imageFile) {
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
      }

      const { error } = await supabase.from('businesses').insert({
        tenant_id: user.id,
        name: data.name,
        description: data.description || null,
        slug,
        contact_email: data.contact_email || null,
        contact_phone: data.contact_phone || null,
        image_url: imageUrl,
      })

      if (error) throw error

      toast.success('Negocio creado exitosamente')
      setOpen(false)
      reset()
      setImageFile(null)
      setImagePreview(null)
      // Notificar a otros componentes (ej. sidebar) que la lista de negocios cambió
      try {
        window.dispatchEvent(new CustomEvent('businesses:changed'))
      } catch (e) {
        // no-op en entornos sin window
      }
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al crear negocio')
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
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={!canCreate} className="w-full sm:w-auto gap-2">
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Nuevo Negocio</span>
          <span className="sm:hidden">Crear</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle>Crear Nuevo Negocio</DialogTitle>
            <DialogDescription>
              {canCreate
                ? maxCount === 0 
                  ? `Tienes ${currentCount} negocios (Ilimitado)`
                  : `Tienes ${currentCount} de ${maxCount} negocios creados`
                : `Has alcanzado el límite de ${maxCount} negocios`}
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
                        const input = document.getElementById('image') as HTMLInputElement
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
                    id="image"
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
              <Label htmlFor="name">Nombre del Negocio *</Label>
              <Input
                id="name"
                placeholder="Mi Negocio"
                {...register('name')}
                disabled={isLoading}
              />
              {errors.name && (
                <p className="text-sm text-red-500">{errors.name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Descripción</Label>
              <Textarea
                id="description"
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
              <Label htmlFor="contact_email">Email de Contacto</Label>
              <Input
                id="contact_email"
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
              <Label htmlFor="contact_phone">Teléfono de Contacto</Label>
              <Input
                id="contact_phone"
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
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isLoading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Crear Negocio
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
