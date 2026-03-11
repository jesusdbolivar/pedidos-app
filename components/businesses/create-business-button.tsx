'use client'

import Image from 'next/image'
import { useState, useEffect } from 'react'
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
import { Plus, Loader2, Upload, Youtube } from 'lucide-react'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { businessSchema, type BusinessFormData, generateSlug } from '@/lib/validations/business'
import { createClient } from '@/lib/supabase/client'
import { compressImage } from '@/lib/image-compression'
import { getAllowedImageDomains, extractStoragePath } from '@/lib/storage-utils'
import Link from 'next/link'

interface CreateBusinessButtonProps {
  canCreate: boolean
  currentCount: number
  maxCount: number
  maxBusinessImages: number          // nuevo: máximo de imágenes permitidas
  currentBusinessImagesCount: number // nuevo: cuántas imágenes tiene en el bucket
}

export function CreateBusinessButton({ canCreate, currentCount, maxCount, maxBusinessImages, currentBusinessImagesCount }: CreateBusinessButtonProps) {
  const [open, setOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  
  // Logo
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [imageMode, setImageMode] = useState<'url' | 'upload'>('url')
  const [imageUrl, setImageUrl] = useState<string>('')
  const [imageUrlPreview, setImageUrlPreview] = useState<string | null>(null)
  
  // Cover
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [coverMode, setCoverMode] = useState<'url' | 'upload'>('url')
  const [coverUrl, setCoverUrl] = useState<string>('')
  const [coverUrlPreview, setCoverUrlPreview] = useState<string | null>(null)
  
  // Allowed domains for images
  const [allowedDomains, setAllowedDomains] = useState<string[]>(['https://image2url.com'])
  const [imageUrlError, setImageUrlError] = useState<string | null>(null)
  const [coverUrlError, setCoverUrlError] = useState<string | null>(null)

  useEffect(() => {
    const loadAllowedDomains = async () => {
      try {
        const domains = await getAllowedImageDomains()
        setAllowedDomains(domains)
      } catch (_error) {
        console.error('Error loading allowed domains:', _error)
      }
    }
    loadAllowedDomains()
  }, [])
  
  const router = useRouter()
  const supabase = createClient()

  // Nuevo: calcular si puede subir al storage
  const canUploadToStorage = currentBusinessImagesCount < maxBusinessImages

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<BusinessFormData>({
    resolver: zodResolver(businessSchema),
  })

  // Manejar cambios en el input de URL - Logo
  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.trim()
    setImageUrl(value)
    setImageUrlError(null)

    if (!value) {
      setImageUrlPreview(null)
      return
    }

    // Validar que sea URL válida
    try {
      new URL(value)

      // Validar que el dominio esté permitido o sea del bucket de Supabase
      const isFromSupabaseBucket = value.includes('/storage/v1/object/public/businesses/')
      const isAllowed = isFromSupabaseBucket || allowedDomains.some(domain => value.startsWith(domain))
      if (!isAllowed) {
        const allowedDomainsText = allowedDomains.join(', ')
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

  // Manejar cambios en el input de URL - Cover
  const handleCoverUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.trim()
    setCoverUrl(value)
    setCoverUrlError(null)

    if (!value) {
      setCoverUrlPreview(null)
      return
    }

    // Validar que sea URL válida
    try {
      new URL(value)

      // Validar que el dominio esté permitido o sea del bucket de Supabase
      const isFromSupabaseBucket = value.includes('/storage/v1/object/public/businesses/')
      const isAllowed = isFromSupabaseBucket || allowedDomains.some(domain => value.startsWith(domain))
      if (!isAllowed) {
        const allowedDomainsText = allowedDomains.join(', ')
        setCoverUrlError(`Solo se permiten URLs de: ${allowedDomainsText}`)
        setCoverUrlPreview(null)
        return
      }

      setCoverUrlPreview(value)
    } catch {
      setCoverUrlError('La URL no es válida. Asegúrate de incluir https://')
      setCoverUrlPreview(null)
    }
  }

  const onSubmit = async (data: BusinessFormData) => {
    setIsLoading(true)

    try {
      // Validar que no haya errores de URL
      if (imageUrlError || coverUrlError) {
        throw new Error('Por favor corrige los errores de las URLs de las imágenes')
      }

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

      // Procesar logo
      let logoImagePath: string | null = null
      if (imageMode === 'upload' && imageFile) {
        const fileExt = imageFile.name.split('.').pop()
        const fileName = `${user.id}/${Date.now()}.${fileExt}`
        const { error: uploadError } = await supabase.storage
          .from('businesses')
          .upload(fileName, imageFile)
        if (uploadError) throw uploadError
        logoImagePath = fileName
      } else if (imageMode === 'url' && imageUrl) {
        // Si es del bucket de Supabase, extraer el path relativo; si no, usar la URL externa
        const isFromSupabaseBucket = imageUrl.includes('/storage/v1/object/public/businesses/')
        logoImagePath = isFromSupabaseBucket ? extractStoragePath(imageUrl, 'businesses') : imageUrl
      }

      // Procesar cover
      let coverImagePath: string | null = null
      if (coverMode === 'upload' && coverFile) {
        const fileExt = coverFile.name.split('.').pop()
        const fileName = `${user.id}/${Date.now()}.${fileExt}`
        const { error: uploadError } = await supabase.storage
          .from('businesses')
          .upload(fileName, coverFile)
        if (uploadError) throw uploadError
        coverImagePath = fileName
      } else if (coverMode === 'url' && coverUrl) {
        // Si es del bucket de Supabase, extraer el path relativo; si no, usar la URL externa
        const isFromSupabaseBucket = coverUrl.includes('/storage/v1/object/public/businesses/')
        coverImagePath = isFromSupabaseBucket ? extractStoragePath(coverUrl, 'businesses') : coverUrl
      }

      // Construir objeto images con logo y cover
      const imagesObject = {
        ...(logoImagePath && { logo: logoImagePath }),
        ...(coverImagePath && { cover: coverImagePath }),
      }

      const { error } = await supabase.from('businesses').insert({
        tenant_id: user.id,
        name: data.name,
        description: data.description || null,
        slug,
        contact_email: data.contact_email || null,
        contact_phone: data.contact_phone || null,
        images: Object.keys(imagesObject).length > 0 ? imagesObject : null,
      })

      if (error) throw error

      toast.success('Negocio creado exitosamente')
      setOpen(false)
      reset()
      // Reset de nueva lógica de imágenes
      setImageMode('url')
      setImageUrl('')
      setImageUrlPreview(null)
      setImageFile(null)
      setImagePreview(null)
      setCoverMode('url')
      setCoverUrl('')
      setCoverUrlPreview(null)
      setCoverFile(null)
      setCoverPreview(null)
      // Notificar a otros componentes (ej. sidebar) que la lista de negocios cambió
      try {
        window.dispatchEvent(new CustomEvent('businesses:changed'))
      } catch (_e) {
        // no-op en entornos sin window
      }
      router.refresh()
    } catch (_error) {
      toast.error(_error instanceof Error ? _error.message : 'Error al crear negocio')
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
      } catch (_error) {
        toast.dismiss()
        toast.error('Error al comprimir la imagen')
        console.error(_error)
      }
    }
  }

  const handleCoverImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        toast.error('La portada no puede superar los 10MB')
        return
      }
      if (!['image/jpeg', 'image/png', 'image/jpg'].includes(file.type)) {
        toast.error('Solo se permiten imágenes JPG o PNG')
        return
      }

      try {
        toast.loading('Comprimiendo portada...')
        const compressedFile = await compressImage(file, 800, 800, 0.85)
        toast.dismiss()

        const originalSizeKB = (file.size / 1024).toFixed(2)
        const compressedSizeKB = (compressedFile.size / 1024).toFixed(2)
        const savings = ((1 - compressedFile.size / file.size) * 100).toFixed(0)

        toast.success(`Portada optimizada: ${originalSizeKB}KB → ${compressedSizeKB}KB (${savings}% menos)`)

        setCoverFile(compressedFile)
        const reader = new FileReader()
        reader.onloadend = () => {
          setCoverPreview(reader.result as string)
        }
        reader.readAsDataURL(compressedFile)
      } catch (_error) {
        toast.dismiss()
        toast.error('Error al comprimir la portada')
        console.error(_error)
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
            <div className="flex items-center gap-2">
              <DialogTitle>Crear nuevo Negocio</DialogTitle>
              <Link href="https://youtu.be/S7xLzbA2hmo?t=647" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                <Youtube className="h-5 w-5 text-red-600" />
              </Link>
            </div>
            <DialogDescription>
              {canCreate
                ? maxCount === 0 
                  ? `Tienes ${currentCount} negocios (Ilimitado)`
                  : `Tienes ${currentCount} de ${maxCount} negocios creados`
                : `Has alcanzado el límite de ${maxCount} negocios`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-4">
              {/* LOGO */}
              <div className="space-y-2 p-4 border rounded-lg bg-slate-50">
                <Label htmlFor="image">Logo del Negocio (Opcional)</Label>
                
                {canUploadToStorage && (
                  <div className="flex rounded-md border overflow-hidden w-fit mb-4">
                    <button
                      type="button"
                      onClick={() => setImageMode('url')}
                      className={imageMode === 'url' ? 'bg-primary text-primary-foreground px-3 py-1 text-sm' : 'px-3 py-1 text-sm hover:bg-accent'}
                    >
                      Pegar URL
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageMode('upload')}
                      className={imageMode === 'upload' ? 'bg-primary text-primary-foreground px-3 py-1 text-sm' : 'px-3 py-1 text-sm hover:bg-accent'}
                    >
                      Subir archivo
                    </button>
                  </div>
                )}

                {!canUploadToStorage || imageMode === 'url' ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-4">
                      {imageUrlPreview ? (
                        <div className="relative h-32 w-32 rounded-lg overflow-hidden border group shrink-0">
                          <Image
                            src={imageUrlPreview}
                            alt="Logo Preview"
                            width={128}
                            height={128}
                            unoptimized
                            className="object-cover h-full w-full"
                            onError={() => {
                              setImageUrlPreview(null)
                              toast.error('No se pudo cargar la imagen desde esa URL')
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
                            }}
                            disabled={isLoading}
                          >
                            ✕
                          </Button>
                        </div>
                      ) : (
                        <div className="h-32 w-32 rounded-lg border-2 border-dashed flex flex-col items-center justify-center bg-white text-center p-2 shrink-0">
                          <Upload className="h-8 w-8 text-slate-400 mb-1" />
                          <p className="text-xs text-slate-400">Previsualización</p>
                        </div>
                      )}
                      <div className="flex-1">
                        <Input
                          type="url"
                          placeholder="https://ejemplo.com/logo.jpg"
                          value={imageUrl}
                          onChange={handleUrlChange}
                          disabled={isLoading}
                          className={imageUrlError ? 'border-red-500' : ''}
                        />
                        {imageUrlError ? (
                          <p className="text-xs text-red-600 mt-1">{imageUrlError}</p>
                        ) : (
                          <p className="text-xs text-muted-foreground mt-1">
                            Pega la URL pública de una imagen (JPG, PNG, WEBP)
                          </p>
                        )}
                        {!canUploadToStorage && (
                          <p className="text-xs text-amber-600 mt-1">
                            Para que este servicio siga siendo gratuito, te invitamos a usar un enlace de imagen de Internet.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-4">
                    {imagePreview ? (
                      <div className="relative h-32 w-32 rounded-lg overflow-hidden border group shrink-0">
                        <Image src={imagePreview} alt="Logo Preview" width={128} height={128} className="object-cover h-full w-full" />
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
                          }}
                          disabled={isLoading}
                        >
                          ✕
                        </Button>
                      </div>
                    ) : (
                      <div className="h-32 w-32 rounded-lg border-2 border-dashed flex flex-col items-center justify-center bg-white text-center p-2 shrink-0">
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
                )}
              </div>

              {/* COVER/PORTADA */}
              <div className="space-y-2 p-4 border rounded-lg bg-slate-50">
                <Label htmlFor="cover-image">Portada del Negocio (Opcional)</Label>
                
                {canUploadToStorage && (
                  <div className="flex rounded-md border overflow-hidden w-fit mb-4">
                    <button
                      type="button"
                      onClick={() => setCoverMode('url')}
                      className={coverMode === 'url' ? 'bg-primary text-primary-foreground px-3 py-1 text-sm' : 'px-3 py-1 text-sm hover:bg-accent'}
                    >
                      Pegar URL
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoverMode('upload')}
                      className={coverMode === 'upload' ? 'bg-primary text-primary-foreground px-3 py-1 text-sm' : 'px-3 py-1 text-sm hover:bg-accent'}
                    >
                      Subir archivo
                    </button>
                  </div>
                )}

                {!canUploadToStorage || coverMode === 'url' ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-4">
                      {coverUrlPreview ? (
                        <div className="relative h-32 w-32 rounded-lg overflow-hidden border group shrink-0">
                          <Image
                            src={coverUrlPreview}
                            alt="Cover Preview"
                            width={128}
                            height={128}
                            unoptimized
                            className="object-cover h-full w-full"
                            onError={() => {
                              setCoverUrlPreview(null)
                              toast.error('No se pudo cargar la portada desde esa URL')
                            }}
                          />
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => {
                              setCoverUrl('')
                              setCoverUrlPreview(null)
                            }}
                            disabled={isLoading}
                          >
                            ✕
                          </Button>
                        </div>
                      ) : (
                        <div className="h-32 w-32 rounded-lg border-2 border-dashed flex flex-col items-center justify-center bg-white text-center p-2 shrink-0">
                          <Upload className="h-8 w-8 text-slate-400 mb-1" />
                          <p className="text-xs text-slate-400">Previsualización</p>
                        </div>
                      )}
                      <div className="flex-1">
                        <Input
                          type="url"
                          placeholder="https://ejemplo.com/cover.jpg"
                          value={coverUrl}
                          onChange={handleCoverUrlChange}
                          disabled={isLoading}
                          className={coverUrlError ? 'border-red-500' : ''}
                        />
                        {coverUrlError ? (
                          <p className="text-xs text-red-600 mt-1">{coverUrlError}</p>
                        ) : (
                          <p className="text-xs text-muted-foreground mt-1">
                            Pega la URL pública de una imagen (JPG, PNG, WEBP)
                          </p>
                        )}
                        {!canUploadToStorage && (
                          <p className="text-xs text-amber-600 mt-1">
                            Para que este servicio siga siendo gratuito, te invitamos a usar un enlace de imagen de Internet.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-4">
                    {coverPreview ? (
                      <div className="relative h-32 w-32 rounded-lg overflow-hidden border group shrink-0">
                        <Image src={coverPreview} alt="Cover Preview" width={300} height={150} className="object-cover h-full w-full" />
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => {
                            setCoverFile(null)
                            setCoverPreview(null)
                            const input = document.getElementById('cover-image') as HTMLInputElement
                            if (input) input.value = ''
                          }}
                          disabled={isLoading}
                        >
                          ✕
                        </Button>
                      </div>
                    ) : (
                      <div className="h-32 w-32 rounded-lg border-2 border-dashed flex flex-col items-center justify-center bg-white text-center p-2 shrink-0">
                        <Upload className="h-8 w-8 text-slate-400 mb-1" />
                        <p className="text-xs text-slate-500 font-medium">Recomendado:</p>
                        <p className="text-xs text-slate-400">1200x600px</p>
                      </div>
                    )}
                    <div className="flex-1">
                      <Input
                        id="cover-image"
                        type="file"
                        accept="image/jpeg,image/png,image/jpg"
                        onChange={handleCoverImageChange}
                        disabled={isLoading}
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        JPG o PNG, máximo 10MB. Dimensiones recomendadas: 1200x600px (panorámica)
                      </p>
                    </div>
                  </div>
                )}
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
