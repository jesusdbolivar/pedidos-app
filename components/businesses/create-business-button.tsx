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
import { Plus, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { businessSchema, type BusinessFormData, generateSlug } from '@/lib/validations/business'
import { createClient } from '@/lib/supabase/client'

interface CreateBusinessButtonProps {
  canCreate: boolean
  currentCount: number
  maxCount: number
}

export function CreateBusinessButton({ canCreate, currentCount, maxCount }: CreateBusinessButtonProps) {
  const [open, setOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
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

      const { error } = await supabase.from('businesses').insert({
        tenant_id: user.id,
        name: data.name,
        description: data.description || null,
        slug,
        contact_email: data.contact_email || null,
        contact_phone: data.contact_phone || null,
      })

      if (error) throw error

      toast.success('Negocio creado exitosamente')
      setOpen(false)
      reset()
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
