'use client'

import Image from 'next/image'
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
import { Loader2, Upload, Youtube } from 'lucide-react'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { businessSchema, type BusinessFormData } from '@/lib/validations/business'
import { createClient } from '@/lib/supabase/client'
import { compressImage } from '@/lib/image-compression'
import { getAllowedImageDomains, extractStoragePath } from '@/lib/storage-utils'
import Link from 'next/link'

interface EditBusinessDialogProps {
  business: Business | null
  open: boolean
  onOpenChange: (open: boolean) => void
  maxBusinessImages: number          // nuevo
  currentBusinessImagesCount: number // nuevo
}

export function EditBusinessDialog({ business, open, onOpenChange, maxBusinessImages, currentBusinessImagesCount }: EditBusinessDialogProps) {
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
  const [isLogoReadOnly, setIsLogoReadOnly] = useState(false)
  const [isCoverReadOnly, setIsCoverReadOnly] = useState(false)
  
  const router = useRouter()
  const supabase = createClient()

  // Load allowed domains on component mount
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

  useEffect(() => {
    if (business) {
      reset({
        name: business.name,
        description: business.description || '',
        contact_email: business.contact_email || '',
        contact_phone: business.contact_phone || '',
      })
      
      // Cargar LOGO
      const currentLogoPath = business.images?.logo || null
      if (currentLogoPath) {
        if (currentLogoPath.startsWith('http')) {
          // URL externa
          setImageMode('url')
          setImageUrl(currentLogoPath)
          setImageUrlPreview(currentLogoPath)
          setImagePreview(null)
          setImageFile(null)
          setIsLogoReadOnly(false)
        } else {
          // Path relativo del bucket
          const { data } = supabase.storage.from('businesses').getPublicUrl(currentLogoPath)
          
          if (canUploadToStorage) {
            // Puede subir más: mostrar en modo upload editable
            setImageMode('upload')
            setImagePreview(data.publicUrl)
            setImageFile(null)
            setImageUrl('')
            setImageUrlPreview(null)
            setIsLogoReadOnly(false)
          } else {
            // No puede subir más: mostrar como URL de solo lectura
            setImageMode('url')
            setImageUrl(data.publicUrl)
            setImageUrlPreview(data.publicUrl)
            setImagePreview(null)
            setImageFile(null)
            setIsLogoReadOnly(true)
          }
        }
      } else {
        setImageMode('url')
        setImagePreview(null)
        setImageFile(null)
        setImageUrl('')
        setImageUrlPreview(null)
        setIsLogoReadOnly(false)
      }

      // Cargar COVER
      const currentCoverPath = business.images?.cover || null
      if (currentCoverPath) {
        if (currentCoverPath.startsWith('http')) {
          // URL externa
          setCoverMode('url')
          setCoverUrl(currentCoverPath)
          setCoverUrlPreview(currentCoverPath)
          setCoverPreview(null)
          setCoverFile(null)
          setIsCoverReadOnly(false)
        } else {
          // Path relativo del bucket
          const { data } = supabase.storage.from('businesses').getPublicUrl(currentCoverPath)
          
          if (canUploadToStorage) {
            // Puede subir más: mostrar en modo upload editable
            setCoverMode('upload')
            setCoverPreview(data.publicUrl)
            setCoverFile(null)
            setCoverUrl('')
            setCoverUrlPreview(null)
            setIsCoverReadOnly(false)
          } else {
            // No puede subir más: mostrar como URL de solo lectura
            setCoverMode('url')
            setCoverUrl(data.publicUrl)
            setCoverUrlPreview(data.publicUrl)
            setCoverPreview(null)
            setCoverFile(null)
            setIsCoverReadOnly(true)
          }
        }
      } else {
        setCoverMode('url')
        setCoverPreview(null)
        setCoverFile(null)
        setCoverUrl('')
        setCoverUrlPreview(null)
        setIsCoverReadOnly(false)
      }
    }
  }, [business, reset, canUploadToStorage, supabase])

  const onSubmit = async (data: BusinessFormData) => {
    if (!business) return

    // Validar que no haya errores de URL
    if (imageUrlError || coverUrlError) {
      throw new Error('Por favor corrige los errores de las URLs de las imágenes')
    }

    setIsLoading(true)

    try {
      // Procesar LOGO
      const currentLogoPath = business.images?.logo || null
      let logoImagePath: string | null = null

      if (imageMode === 'upload') {
        if (imageFile) {
          if (currentLogoPath && !currentLogoPath.startsWith('http')) {
            await supabase.storage.from('businesses').remove([currentLogoPath])
          }
          const fileExt = imageFile.name.split('.').pop()
          const fileName = `${business.tenant_id}/${Date.now()}.${fileExt}`
          const { error: uploadError } = await supabase.storage
            .from('businesses')
            .upload(fileName, imageFile)
          if (uploadError) throw uploadError
          logoImagePath = fileName
        } else if (imagePreview) {
          logoImagePath = currentLogoPath
        } else {
          if (currentLogoPath && !currentLogoPath.startsWith('http')) {
            await supabase.storage.from('businesses').remove([currentLogoPath])
          }
          logoImagePath = null
        }
      } else if (imageMode === 'url') {
        if (imageUrl) {
          if (currentLogoPath && !currentLogoPath.startsWith('http')) {
            await supabase.storage.from('businesses').remove([currentLogoPath])
          }
          // Si es del bucket de Supabase, extraer el path relativo; si no, usar la URL externa
          const isFromSupabaseBucket = imageUrl.includes('/storage/v1/object/public/businesses/')
          logoImagePath = isFromSupabaseBucket ? extractStoragePath(imageUrl, 'businesses') : imageUrl
        } else {
          if (currentLogoPath && !currentLogoPath.startsWith('http')) {
            await supabase.storage.from('businesses').remove([currentLogoPath])
          }
          logoImagePath = null
        }
      }

      // Procesar COVER
      const currentCoverPath = business.images?.cover || null
      let coverImagePath: string | null = null

      if (coverMode === 'upload') {
        if (coverFile) {
          if (currentCoverPath && !currentCoverPath.startsWith('http')) {
            await supabase.storage.from('businesses').remove([currentCoverPath])
          }
          const fileExt = coverFile.name.split('.').pop()
          const fileName = `${business.tenant_id}/${Date.now()}.${fileExt}`
          const { error: uploadError } = await supabase.storage
            .from('businesses')
            .upload(fileName, coverFile)
          if (uploadError) throw uploadError
          coverImagePath = fileName
        } else if (coverPreview) {
          coverImagePath = currentCoverPath
        } else {
          if (currentCoverPath && !currentCoverPath.startsWith('http')) {
            await supabase.storage.from('businesses').remove([currentCoverPath])
          }
          coverImagePath = null
        }
      } else if (coverMode === 'url') {
        if (coverUrl) {
          if (currentCoverPath && !currentCoverPath.startsWith('http')) {
            await supabase.storage.from('businesses').remove([currentCoverPath])
          }
          // Si es del bucket de Supabase, extraer el path relativo; si no, usar la URL externa
          const isFromSupabaseBucket = coverUrl.includes('/storage/v1/object/public/businesses/')
          coverImagePath = isFromSupabaseBucket ? extractStoragePath(coverUrl, 'businesses') : coverUrl
        } else {
          if (currentCoverPath && !currentCoverPath.startsWith('http')) {
            await supabase.storage.from('businesses').remove([currentCoverPath])
          }
          coverImagePath = null
        }
      }

      // Construir objeto images preservando valores no modificados
      const currentImages = { ...(business.images || {}) }
      
      // Solo actualizar logo si hubo cambios
      if (logoImagePath !== currentLogoPath) {
        if (logoImagePath) {
          currentImages.logo = logoImagePath
        } else {
          delete currentImages.logo
        }
      }
      
      // Solo actualizar cover si hubo cambios
      if (coverImagePath !== currentCoverPath) {
        if (coverImagePath) {
          currentImages.cover = coverImagePath
        } else {
          delete currentImages.cover
        }
      }

      const finalImages = Object.keys(currentImages).length > 0 ? currentImages : null

      const { error } = await supabase
        .from('businesses')
        .update({
          name: data.name,
          description: data.description || null,
          contact_email: data.contact_email || null,
          contact_phone: data.contact_phone || null,
          images: finalImages,
        })
        .eq('id', business.id)

      if (error) throw error

      // Actualizar estados locales para reflejar cambios inmediatamente en la UI
      // Limpiar previews de upload
      setImagePreview(null)
      setImageFile(null)
      setCoverPreview(null)
      setCoverFile(null)

      // Si logo fue eliminado, limpiar estados completamente
      if (!logoImagePath) {
        setImageUrl('')
        setImageUrlPreview(null)
        setImageMode('url')
        setIsLogoReadOnly(false)
      }

      // Si cover fue eliminado, limpiar estados completamente
      if (!coverImagePath) {
        setCoverUrl('')
        setCoverUrlPreview(null)
        setCoverMode('url')
        setIsCoverReadOnly(false)
      }

      toast.success('Negocio actualizado exitosamente')
      onOpenChange(false)
      router.refresh()
    } catch (_error) {
      toast.error(_error instanceof Error ? _error.message : 'Error al actualizar negocio')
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <div className="flex items-center gap-2">
              <DialogTitle>Editar Negocio</DialogTitle>
              <Link href="https://youtu.be/S7xLzbA2hmo?t=647" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                <Youtube className="h-5 w-5 text-red-600" />
              </Link>
            </div>
            <DialogDescription>
              Actualiza la información de tu negocio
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
                              setImageFile(null)
                              setImagePreview(null)
                              setIsLogoReadOnly(false)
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
                          disabled={isLoading || isLogoReadOnly}
                          className={imageUrlError ? 'border-red-500' : ''}
                        />
                        {isLogoReadOnly ? (
                          <p className="text-xs text-blue-600 mt-1">
                            Esta imagen está guardada en nuestro sistema. Para mantener este servicio gratuito, usamos enlaces de imágenes de Internet para nuevas subidas.
                          </p>
                        ) : imageUrlError ? (
                          <p className="text-xs text-red-600 mt-1">{imageUrlError}</p>
                        ) : (
                          <p className="text-xs text-muted-foreground mt-1">
                            Pega la URL pública de una imagen (JPG, PNG, WEBP)
                          </p>
                        )}
                        {!canUploadToStorage && !isLogoReadOnly && (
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
                            setImageUrl('')
                            setImageUrlPreview(null)
                            setIsLogoReadOnly(false)
                            const input = document.getElementById('edit-image') as HTMLInputElement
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
                              setCoverFile(null)
                              setCoverPreview(null)
                              setIsCoverReadOnly(false)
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
                          disabled={isLoading || isCoverReadOnly}
                          className={coverUrlError ? 'border-red-500' : ''}
                        />
                        {isCoverReadOnly ? (
                          <p className="text-xs text-blue-600 mt-1">
                            Esta portada está guardada en nuestro sistema. Para mantener este servicio gratuito, usamos enlaces de imágenes de Internet para nuevas subidas.
                          </p>
                        ) : coverUrlError ? (
                          <p className="text-xs text-red-600 mt-1">{coverUrlError}</p>
                        ) : (
                          <p className="text-xs text-muted-foreground mt-1">
                            Pega la URL pública de una imagen (JPG, PNG, WEBP)
                          </p>
                        )}
                        {!canUploadToStorage && !isCoverReadOnly && (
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
                            setCoverUrl('')
                            setCoverUrlPreview(null)
                            setIsCoverReadOnly(false)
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
