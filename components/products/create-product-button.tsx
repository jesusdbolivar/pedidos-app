'use client'

import { useState, useEffect } from 'react'
import type { FormTemplate } from '@/types/database'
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
import { Switch } from '@/components/ui/switch'
import { Plus, Loader2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { productSchema, type ProductFormData } from '@/lib/validations/product'
import { createClient } from '@/lib/supabase/client'
import { compressImage } from '@/lib/image-compression'

interface CreateProductButtonProps {
  businessId: string
  canCreate: boolean
  currentCount: number
  maxCount: number
}

export function CreateProductButton({ businessId, canCreate, currentCount, maxCount }: CreateProductButtonProps) {
  const [open, setOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [forms, setForms] = useState<FormTemplate[]>([])
  const [selectedFormIds, setSelectedFormIds] = useState<string[]>([])
  const router = useRouter()
  const supabase = createClient()

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
  } = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: {
      is_active: true,
      order_index: null,
    },
  })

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

  const onSubmit = async (data: ProductFormData) => {
    setIsLoading(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('No autenticado')

      // Verificar límite de productos
      if (!canCreate) {
        throw new Error(`Has alcanzado el límite de ${maxCount} productos para este negocio`)
      }

      let imageUrl = null

      // Subir imagen si existe
      if (imageFile) {
        const fileExt = imageFile.name.split('.').pop()
        const fileName = `${user.id}/${Date.now()}.${fileExt}`

        const { error: uploadError } = await supabase.storage
          .from('products')
          .upload(fileName, imageFile)

        if (uploadError) throw uploadError

        const { data: { publicUrl } } = supabase.storage
          .from('products')
          .getPublicUrl(fileName)

        imageUrl = publicUrl
      }

      const { error } = await supabase.from('products').insert({
        business_id: businessId,
        name: data.name,
        description: data.description || null,
        price_normal: data.price_normal,
        price_wholesale: data.price_wholesale || null,
        wholesale_min_quantity: data.wholesale_min_quantity || null,
        wholesale_min_quantity_specific: data.wholesale_min_quantity_specific || null,
        is_active: data.is_active,
        order_index: data.order_index ?? null,
        image_url: imageUrl,
        form_template_ids: selectedFormIds.length > 0 ? selectedFormIds : null,
      })

      if (error) throw error

      toast.success('Producto creado exitosamente')
      
      // Limpiar formulario después de crear exitosamente
      reset({
        name: '',
        description: '',
        price_normal: 0,
        price_wholesale: null,
        wholesale_min_quantity: null,
        wholesale_min_quantity_specific: null,
        order_index: null,
        is_active: true,
      })
      setImageFile(null)
      setImagePreview(null)
      
      setOpen(false)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al crear producto')
    } finally {
      setIsLoading(false)
    }
  }

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen)
    if (!isOpen) {
      // Limpiar formulario al cerrar
      reset({
        name: '',
        description: '',
        price_normal: 0,
        price_wholesale: null,
        wholesale_min_quantity: null,
        wholesale_min_quantity_specific: null,
        order_index: null,
        is_active: true,
      })
      setImageFile(null)
      setImagePreview(null)
      setSelectedFormIds([])
      setForms([])
    }
  }

  // Al abrir el diálogo, cargar formularios del negocio
  useEffect(() => {
    if (open) {
      ;(async () => {
        try {
          const { data } = await supabase
            .from('form_templates')
            .select('*')
            .eq('business_id', businessId)
            .order('name')
          setForms((data as any) || [])
        } catch (e) {
          console.error('Error fetching forms', e)
        }
      })()
    }
  }, [open, businessId])

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button disabled={!canCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nuevo Producto
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle>Crear Nuevo Producto</DialogTitle>
            <DialogDescription>
              {canCreate
                ? maxCount === 0 
                  ? `Tienes ${currentCount} productos (Ilimitado)`
                  : `Tienes ${currentCount} de ${maxCount} productos`
                : `Has alcanzado el límite de ${maxCount} productos`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="image">Imagen del Producto (Opcional)</Label>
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

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2 col-span-2">
                <Label htmlFor="name">Nombre del Producto *</Label>
                <Input
                  id="name"
                  placeholder="Nombre del producto"
                  {...register('name')}
                  disabled={isLoading}
                />
                {errors.name && (
                  <p className="text-sm text-red-500">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-2 col-span-2">
                <Label htmlFor="description">Descripción</Label>
                <Textarea
                  id="description"
                  placeholder="Describe el producto..."
                  rows={3}
                  {...register('description')}
                  disabled={isLoading}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="price_normal">Precio Normal *</Label>
                <Input
                  id="price_normal"
                  type="number"
                  step="1"
                  placeholder="0"
                  {...register('price_normal')}
                  disabled={isLoading}
                />
                {(watch('price_normal') as number) > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Formato: ${Number(watch('price_normal')).toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                  </p>
                )}
                {errors.price_normal && (
                  <p className="text-sm text-red-500">{errors.price_normal.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="price_wholesale">Precio Por Mayor</Label>
                <Input
                  id="price_wholesale"
                  type="number"
                  step="1"
                  placeholder="0"
                  {...register('price_wholesale')}
                  disabled={isLoading}
                />
                {(watch('price_wholesale') as number) > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Formato: ${Number(watch('price_wholesale')).toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="wholesale_min_quantity">Cantidad Mínima General</Label>
                <Input
                  id="wholesale_min_quantity"
                  type="number"
                  placeholder="10"
                  {...register('wholesale_min_quantity')}
                  disabled={isLoading}
                />
                <p className="text-xs text-muted-foreground">
                  Cantidad mínima total para activar precio mayorista
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="wholesale_min_quantity_specific">Cantidad Mínima Específica</Label>
                <Input
                  id="wholesale_min_quantity_specific"
                  type="number"
                  placeholder="5"
                  {...register('wholesale_min_quantity_specific')}
                  disabled={isLoading}
                />
                <p className="text-xs text-muted-foreground">
                  Cantidad mínima de este producto específico
                </p>
              </div>

            <div className="space-y-2">
            <Label htmlFor="order_index">Posición (opcional)</Label>
            <Input
                id="order_index"
                type="number"
                placeholder="Ej: 1"
                disabled={isLoading}
                {...register('order_index')}
            />
            <p className="text-xs text-muted-foreground">Valor numérico: menor = aparece primero en el formulario público</p>
            </div>
               <div className="flex items-center space-x-2 col-span-2">
                 <Switch
                   id="is_active"
                   {...register('is_active')}
                   defaultChecked={true}
                 />
                 <Label htmlFor="is_active">Producto activo</Label>
               </div>
             </div>
           </div>
           <div className="px-4 pb-4">
             <div className="space-y-2">
               <Label>Mostrar en formularios</Label>
               <p className="text-xs text-muted-foreground">Seleccione en qué formularios debe aparecer este producto. Dejar vacío para mostrar en todos.</p>
               <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 max-h-40 overflow-y-auto">
                 {forms.length === 0 && (
                   <div className="text-sm text-muted-foreground">No hay formularios disponibles</div>
                 )}
                 {forms.map((f) => (
                   <label key={f.id} className="inline-flex items-center gap-2 text-sm">
                     <input
                       type="checkbox"
                       checked={selectedFormIds.includes(f.id)}
                       onChange={(e) => {
                         if (e.target.checked) setSelectedFormIds((s) => Array.from(new Set([...s, f.id])))
                         else setSelectedFormIds((s) => s.filter(id => id !== f.id))
                       }}
                       disabled={isLoading}
                     />
                     <span>{f.name}</span>
                   </label>
                 ))}
               </div>
             </div>
           </div>
           <DialogFooter>
             <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isLoading}>
               Cancelar
             </Button>
             <Button type="submit" disabled={isLoading}>
               {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
               Crear Producto
             </Button>
           </DialogFooter>
         </form>
       </DialogContent>
     </Dialog>
   )
 }
