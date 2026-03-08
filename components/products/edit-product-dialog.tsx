'use client'

import { useState, useEffect } from 'react'
import type { FormTemplate } from '@/types/database'
import { useRouter } from 'next/navigation'
import type { Product } from '@/types/database'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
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
import { Switch } from '@/components/ui/switch'
import { Loader2, Upload, ChevronDown, ChevronUp } from 'lucide-react'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { productSchema, type ProductFormData } from '@/lib/validations/product'
import { createClient } from '@/lib/supabase/client'
import { compressImage } from '@/lib/image-compression'
import { countBusinessProductImages, resolveProductImageUrl, extractStoragePath, getProductImageUploadLimit, getAllowedImageDomains } from '@/lib/storage-utils'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
} from '@/components/ui/dropdown-menu'

interface EditProductDialogProps {
  product: Product | null
  businessId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}
 
 interface EditProductDialogSavedProps {
   onSaved?: () => void
 }

export function EditProductDialog({ product, businessId, open, onOpenChange, onSaved }: EditProductDialogProps & EditProductDialogSavedProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [forms, setForms] = useState<FormTemplate[]>([])
  const [selectedFormIds, setSelectedFormIds] = useState<string[]>([])
  const [formsDropdownOpen, setFormsDropdownOpen] = useState(false)
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([])
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([])
  const [catQuery, setCatQuery] = useState('')
  const [imageCount, setImageCount] = useState<number>(0)
  const [imageUploadLimit, setImageUploadLimit] = useState<number>(3)
  const [imageUrl, setImageUrl] = useState<string>('')
  const [imageUrlPreview, setImageUrlPreview] = useState<string | null>(null)
  const [imageUrlError, setImageUrlError] = useState<string | null>(null)
  const [allowedImageDomains, setAllowedImageDomains] = useState<string[]>(['https://image2url.com'])
  const [useExternalUrl, setUseExternalUrl] = useState(true)
  const router = useRouter()
  const supabase = createClient()

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm({
    resolver: zodResolver(productSchema),
  })

  useEffect(() => {
    if (product && open) {
      reset({
        name: product.name,
        description: product.description || '',
        price_normal: product.price_normal,
        price_wholesale: product.price_wholesale,
        order_index: (product as any).order_index ?? null,
        is_active: product.is_active,
      })
      // Usar la primera imagen del array image_urls si existe
      // Resolver el path relativo a URL completa para mostrar la previsualización
      const firstImagePath = product.image_urls?.[0] ?? null
      setImagePreview(firstImagePath ? resolveProductImageUrl(firstImagePath) : null)
      setImageFile(null)
      setSelectedFormIds(product.form_template_ids || [])
      // load categories and assigned categories
      ;(async () => {
        try {
          const res = await fetch(`/api/categories?business_id=${encodeURIComponent(businessId)}`)
          if (!res.ok) throw new Error('Error fetching categories')
          const json = await res.json()
          const cats = json.categories || []
          setCategories(cats)

          // fetch assigned categories for product
          const { data: assigned, error: assignedErr } = await supabase
            .from('product_categories')
            .select('category_id')
            .eq('product_id', product.id)

          if (assignedErr) {
            console.error('Error fetching assigned categories', assignedErr)
          } else {
            setSelectedCategoryIds((assigned || []).map((r: any) => r.category_id))
          }
        } catch (e) {
          console.error('Error loading categories', e)
        }
      })()
      // Cargar formularios del negocio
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
      // Cargar conteo de imágenes y límite del negocio
      ;(async () => {
        try {
          const [count, limit, domains] = await Promise.all([
            countBusinessProductImages(businessId),
            getProductImageUploadLimit(businessId),
            getAllowedImageDomains(),
          ])
          setImageCount(count)
          setImageUploadLimit(limit)
          setAllowedImageDomains(domains)
        } catch (e) {
          console.error('Error loading image config', e)
          setImageCount(0)
          setImageUploadLimit(3)
          setAllowedImageDomains(['https://image2url.com'])
        }
      })()
      // Inicializar el input de URL con la imagen existente del producto (si aplica)
      const existingPath = product.image_urls?.[0] ?? ''
      // Si el path existente es una URL externa (modo URL), mostrarlo tal cual
      // Si es un path relativo, resolverlo a URL para la previsualización
      const isExternalUrl = existingPath.startsWith('http')
      setImageUrl(existingPath)
      if (existingPath) {
        setImageUrlPreview(isExternalUrl ? existingPath : resolveProductImageUrl(existingPath))
      }
    } else if (!open) {
      // Limpiar estado al cerrar el dialog
      setImageFile(null)
      setImagePreview(null)
      setSelectedFormIds([])
      setForms([])
      setSelectedCategoryIds([])
      setCatQuery('')
      setImageUrl('')
      setImageUrlPreview(null)
      setImageUrlError(null)
      setImageCount(0)
      setImageUploadLimit(3)
      setUseExternalUrl(true)
    }
  }, [product, open, reset])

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

  const handleImageUrlChange = (value: string) => {
    setImageUrl(value)
    setImageUrlError(null)

    if (!value.trim()) {
      setImageUrlPreview(null)
      return
    }

    try {
      new URL(value)
      
      // Validar que el dominio esté permitido
      const isAllowed = allowedImageDomains.some(domain => value.startsWith(domain))
      if (!isAllowed) {
        const allowedDomainsText = allowedImageDomains.join(', ')
        setImageUrlError(`Solo se permiten URLs de: ${allowedDomainsText}`)
        setImageUrlPreview(null)
        return
      }
      
      setImageUrlPreview(value)
    } catch {
      setImageUrlError('La URL no es válida. Asegúrate de incluir https://')
      setImageUrlPreview(null)
    }
  }

  const onSubmit = async (data: ProductFormData) => {
    if (!product) return

    setIsLoading(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('No autenticado')

      let finalImageUrls: string[] | null = null

      if (useExternalUrl) {
        // Modo URL externa
        if (imageUrl.trim()) {
          // Validar que la URL sea de un dominio permitido antes de guardar
          try {
            new URL(imageUrl.trim())
          } catch {
            throw new Error('La URL no es válida. Asegúrate de incluir https://')
          }
          
          const isAllowed = allowedImageDomains.some(domain => imageUrl.startsWith(domain))
          if (!isAllowed) {
            const allowedDomainsText = allowedImageDomains.join(', ')
            throw new Error(`Solo se permiten URLs de: ${allowedDomainsText}`)
          }
          
          // Si la imagen anterior era relativa (en bucket) y es diferente a la nueva URL, eliminarla
          const oldPath = product.image_urls?.[0]
          if (oldPath && !oldPath.startsWith('http') && oldPath !== imageUrl.trim()) {
            await supabase.storage.from('products').remove([oldPath])
          }
          
          finalImageUrls = [imageUrl.trim()]
        } else if (imageUrlPreview) {
          // Validar la URL existente que viene de imageUrlPreview
          const isAllowed = allowedImageDomains.some(domain => imageUrlPreview.startsWith(domain))
          if (!isAllowed) {
            const allowedDomainsText = allowedImageDomains.join(', ')
            throw new Error(`Solo se permiten URLs de: ${allowedDomainsText}`)
          }
          
          // Si la imagen anterior era relativa (en bucket) y es diferente a la nueva URL, eliminarla
          const oldPath = product.image_urls?.[0]
          if (oldPath && !oldPath.startsWith('http') && oldPath !== imageUrlPreview) {
            await supabase.storage.from('products').remove([oldPath])
          }
          
          finalImageUrls = [imageUrlPreview]
        } else {
          // Sin cambios o sin imagen
          finalImageUrls = product.image_urls ?? null
        }
      } else {
        // Modo subida de archivo
        if (imageFile) {
          // Eliminar imagen anterior si existe en Storage
          const oldPath = product.image_urls?.[0]
          if (oldPath && !oldPath.startsWith('http')) {
            // Solo eliminar si es un path relativo (subido en este bucket)
            await supabase.storage.from('products').remove([oldPath])
          }

          const fileExt = imageFile.name.split('.').pop()
          const fileName = `${user.id}/${Date.now()}.${fileExt}`

          const { error: uploadError } = await supabase.storage
            .from('products')
            .upload(fileName, imageFile)

          if (uploadError) throw uploadError

          // Guardar SOLO el path relativo, no la URL completa
          finalImageUrls = [fileName]
        } else if (!imagePreview && product.image_urls?.[0]) {
          // Se eliminó la imagen sin subir una nueva
          const oldPath = product.image_urls[0]
          if (oldPath && !oldPath.startsWith('http')) {
            // Solo eliminar si es un path relativo (subido en este bucket)
            await supabase.storage.from('products').remove([oldPath])
          }
          finalImageUrls = null
        } else {
          // Sin cambios en la imagen
          finalImageUrls = product.image_urls ?? null
        }
      }

      const { error } = await supabase
        .from('products')
        .update({
          name: data.name,
          description: data.description || null,
          price_normal: data.price_normal,
          price_wholesale: data.price_wholesale || null,
          // order_index is managed externally; do not update from the form
          is_active: data.is_active,
          image_urls: finalImageUrls,
          form_template_ids: selectedFormIds.length > 0 ? selectedFormIds : null,
        })
        .eq('id', product.id)

      if (error) throw error

      // Synchronize categories: compute existing vs selected
      try {
        const { data: existing = [], error: exErr } = await supabase
          .from('product_categories')
          .select('category_id')
          .eq('product_id', product.id)

        if (exErr) {
          console.error('Error fetching existing product categories', exErr)
        } else {
          const existingIds = (existing as any[]).map((r) => r.category_id)
          const toAdd = selectedCategoryIds.filter(id => !existingIds.includes(id))
          const toRemove = existingIds.filter(id => !selectedCategoryIds.includes(id))

          if (toAdd.length > 0) {
            const pairs = toAdd.map(id => ({ product_id: product.id, category_id: id }))
            const { error: addErr } = await supabase.from('product_categories').upsert(pairs, { onConflict: 'product_id,category_id' })
            if (addErr) console.error('Error adding categories', addErr)
          }

          if (toRemove.length > 0) {
            for (const id of toRemove) {
              await supabase.from('product_categories').delete().eq('product_id', product.id).eq('category_id', id)
            }
          }
        }
      } catch (e) {
        console.error('Error syncing categories', e)
      }

      toast.success('Producto actualizado exitosamente')
      // Notify parent to refresh mappings if needed
      try { onSaved && onSaved() } catch (e) { /* ignore */ }
      onOpenChange(false)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al actualizar producto')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle>Editar Producto</DialogTitle>
            <DialogDescription>
              Actualiza la información del producto
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Imagen del Producto (Opcional)</Label>

              {imageCount < imageUploadLimit ? (
                // --- PUEDE ELEGIR ENTRE SUBIR O PEGAR URL ---
                <div className="space-y-3">
                  {/* Toggle entre modos */}
                  <div className="flex items-center gap-3 p-2 bg-slate-50 border rounded-md">
                    <Label htmlFor="image-mode-toggle" className="flex items-center gap-2 cursor-pointer flex-1">
                      <Switch
                        id="image-mode-toggle"
                        checked={useExternalUrl}
                        onCheckedChange={setUseExternalUrl}
                        disabled={isLoading}
                      />
                      <span className="text-sm">{useExternalUrl ? 'URL Externa' : 'Subir Imagen'}</span>
                    </Label>
                  </div>

                  {useExternalUrl ? (
                    // --- MODO URL EXTERNA ---
                    <div className="space-y-3">
                      <div className="flex items-center gap-4">
                        {imageUrlPreview || imagePreview ? (
                          <div className="relative h-32 w-32 rounded-lg overflow-hidden border group shrink-0">
                            <img
                              src={imageUrlPreview || imagePreview || ''}
                              alt="Preview"
                              className="object-cover h-full w-full"
                              onError={() => {
                                setImageUrlError('No se pudo cargar la imagen desde esta URL')
                                setImageUrlPreview(null)
                              }}
                            />
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon"
                              className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={() => {
                                setImageUrl('')
                                setImageUrlPreview(null)
                                setImagePreview(null)
                                setImageUrlError(null)
                              }}
                              disabled={isLoading}
                            >
                              ✕
                            </Button>
                          </div>
                        ) : (
                          <div className="h-32 w-32 rounded-lg border-2 border-dashed flex flex-col items-center justify-center bg-slate-50 text-center p-2 shrink-0">
                            <Upload className="h-8 w-8 text-slate-400 mb-1" />
                            <p className="text-xs text-slate-400">Previsualización</p>
                          </div>
                        )}
                        <div className="flex-1">
                          <Input
                            id="image-url-edit"
                            type="url"
                            placeholder="https://ejemplo.com/imagen.jpg"
                            value={imageUrl}
                            onChange={(e) => handleImageUrlChange(e.target.value)}
                            disabled={isLoading}
                          />
                          {imageUrlError && (
                            <p className="text-xs text-red-500 mt-1">{imageUrlError}</p>
                          )}
                          <p className="text-xs text-muted-foreground mt-1">
                            Pega una URL directa a una imagen
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    // --- MODO SUBIDA DE ARCHIVO ---
                    <div className="flex items-center gap-4">
                      {imagePreview ? (
                        <div className="relative h-32 w-32 rounded-lg overflow-hidden border group shrink-0">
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
                        <div className="h-32 w-32 rounded-lg border-2 border-dashed flex flex-col items-center justify-center bg-slate-50 text-center p-2 shrink-0">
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
                  )}
                </div>
              ) : (
                // --- SOLO MODO URL EXTERNA (LÍMITE ALCANZADO) ---
                <div className="space-y-3">
                  <div className="flex items-center gap-2 p-2 bg-amber-50 border border-amber-200 rounded-md">
                    <p className="text-xs text-amber-700">
                      Has alcanzado el límite de almacenamiento. Pega la URL de una imagen externa (ej: de Google Drive, Imgur, Cloudinary, etc.)
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    {imageUrlPreview || imagePreview ? (
                      <div className="relative h-32 w-32 rounded-lg overflow-hidden border group shrink-0">
                        <img
                          src={imageUrlPreview || imagePreview || ''}
                          alt="Preview"
                          className="object-cover h-full w-full"
                          onError={() => {
                            setImageUrlError('No se pudo cargar la imagen desde esta URL')
                            setImageUrlPreview(null)
                          }}
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => {
                            setImageUrl('')
                            setImageUrlPreview(null)
                            setImagePreview(null)
                            setImageUrlError(null)
                          }}
                          disabled={isLoading}
                        >
                          ✕
                        </Button>
                      </div>
                    ) : (
                      <div className="h-32 w-32 rounded-lg border-2 border-dashed flex flex-col items-center justify-center bg-slate-50 text-center p-2 shrink-0">
                        <Upload className="h-8 w-8 text-slate-400 mb-1" />
                        <p className="text-xs text-slate-400">Previsualización</p>
                      </div>
                    )}
                    <div className="flex-1">
                      <Input
                        id="image-url-edit"
                        type="url"
                        placeholder="https://ejemplo.com/imagen.jpg"
                        value={imageUrl}
                        onChange={(e) => handleImageUrlChange(e.target.value)}
                        disabled={isLoading}
                      />
                      {imageUrlError && (
                        <p className="text-xs text-red-500 mt-1">{imageUrlError}</p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">
                        Pega una URL directa a una imagen
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2 col-span-2">
                <Label htmlFor="edit-name">Nombre del Producto *</Label>
                <Input
                  id="edit-name"
                  placeholder="Nombre del producto"
                  {...register('name')}
                  disabled={isLoading}
                />
                {errors.name && (
                  <p className="text-sm text-red-500">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-2 col-span-2">
                <Label htmlFor="edit-description">Descripción</Label>
                <Textarea
                  id="edit-description"
                  placeholder="Describe el producto..."
                  rows={3}
                  {...register('description')}
                  disabled={isLoading}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-price_normal">Precio Normal *</Label>
                <Input
                  id="edit-price_normal"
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
                <Label htmlFor="edit-price_wholesale">Precio Por Mayor</Label>
                <Input
                  id="edit-price_wholesale"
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

              {/* wholesale_min_quantity and wholesale_min_quantity_specific removed from edit form */}

{/* position is managed externally; hidden from product create form */}
 <div className="flex items-center space-x-2 col-span-2">
                 <Switch
                   id="edit-is_active"
                   checked={watch('is_active')}
                   onCheckedChange={(checked) => setValue('is_active', checked)}
                   disabled={isLoading}
                 />
                 <Label htmlFor="edit-is_active">Producto activo</Label>
               </div>
             </div>
           </div>
           <div className="px-4 pb-4">
             <div className="space-y-2">
               <Label>Categorías (opcional)</Label>
               <p className="text-xs text-muted-foreground">Asigna una o varias categorías al producto.</p>
               <div className="mt-2">
                 <div className="flex items-center gap-2 flex-wrap mb-2">
                   {selectedCategoryIds.map((cid) => {
                     const c = categories.find(x => x.id === cid)
                     return (
                       <Badge key={cid} className="inline-flex items-center gap-2">
                         <span>{c?.name || cid}</span>
                         <button type="button" onClick={() => setSelectedCategoryIds(s => s.filter(id => id !== cid))} aria-label="Eliminar categoría">✕</button>
                       </Badge>
                     )
                   })}
                 </div>
                 <Input
                   placeholder="Buscar o crear categoría..."
                   value={catQuery}
                   onChange={(e) => setCatQuery(e.target.value)}
                   disabled={isLoading}
                 />
                 {catQuery && (
                   <div className="mt-1 bg-white border rounded shadow-sm p-2 max-h-40 overflow-y-auto">
                     {(() => {
                       const q = catQuery.toLowerCase()
                       const matches = categories.filter(c => c.name.toLowerCase().includes(q) && !selectedCategoryIds.includes(c.id))
                       return (
                         <div>
                           {matches.map(m => (
                             <div key={m.id} className="py-1 px-2 hover:bg-muted/30 rounded cursor-pointer" onClick={() => { setSelectedCategoryIds(s => Array.from(new Set([...s, m.id]))); setCatQuery('') }}>
                               {m.name}
                             </div>
                           ))}
                           {matches.length === 0 && (
                             <div className="py-1 px-2 text-sm text-muted-foreground">No hay coincidencias.</div>
                           )}
                           <div className="mt-1 border-t pt-1">
                             <button type="button" className="text-sm text-primary" onClick={async () => {
                               try {
                                 const res = await fetch('/api/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ business_id: businessId, name: catQuery }) })
                                 const json = await res.json()
                                 if (!res.ok) throw new Error(json?.error || 'Error creating category')
                                 const created = json.category
                                 setCategories(s => Array.from(new Map([...s, created].map(c => [c.id, c])).values()))
                                 setSelectedCategoryIds(s => Array.from(new Set([...s, created.id])))
                                 setCatQuery('')
                               } catch (e) {
                                 console.error('Error creating category', e)
                                 toast.error(e instanceof Error ? e.message : 'Error creando categoría')
                               }
                             }}>Crear "{catQuery}"</button>
                           </div>
                         </div>
                       )
                     })()}
                   </div>
                 )}
               </div>

               <Label className="mt-4">Mostrar en formularios</Label>
               <p className="text-xs text-muted-foreground">Seleccione en qué formularios debe aparecer este producto. Dejar vacío para mostrar en todos.</p>
               <div className="mt-2">
                 <DropdownMenu open={formsDropdownOpen} onOpenChange={setFormsDropdownOpen}>
                   <DropdownMenuTrigger asChild>
                     <Button size="sm" variant="outline" className="flex items-center gap-2">
                       {selectedFormIds.length > 0 ? `${selectedFormIds.length} seleccionado(s)` : 'Formularios'}
                       {formsDropdownOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                     </Button>
                   </DropdownMenuTrigger>
                   <DropdownMenuContent>
                     <div className="p-3 max-h-64 w-64 overflow-auto">
                       <div className="flex flex-col gap-2">
                         <button
                           type="button"
                           className={`px-3 py-1 rounded-full text-sm w-full text-left ${selectedFormIds.length === 0 ? 'bg-primary text-white' : 'bg-muted/20'}`}
                           onClick={() => { setSelectedFormIds([]); setFormsDropdownOpen(false) }}
                         >
                           Todos
                         </button>

                         {forms.length === 0 ? (
                           <div className="text-sm text-muted-foreground">No hay formularios disponibles</div>
                         ) : (
                           forms.map((f) => (
                             <button
                               key={f.id}
                               type="button"
                               className={`px-3 py-1 rounded-full text-sm w-full text-left ${selectedFormIds.includes(f.id) ? 'bg-primary text-white' : 'bg-muted/20'}`}
                               onClick={() => {
                                 setSelectedFormIds(s => s.includes(f.id) ? s.filter(id => id !== f.id) : [...s, f.id])
                               }}
                             >
                               {f.name}
                             </button>
                           ))
                         )}
                       </div>
                     </div>
                   </DropdownMenuContent>
                 </DropdownMenu>
               </div>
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
