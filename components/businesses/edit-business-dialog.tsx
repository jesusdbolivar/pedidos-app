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
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { businessSchema, type BusinessFormData } from '@/lib/validations/business'
import { createClient } from '@/lib/supabase/client'

interface EditBusinessDialogProps {
  business: Business | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditBusinessDialog({ business, open, onOpenChange }: EditBusinessDialogProps) {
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

  useEffect(() => {
    if (business) {
      reset({
        name: business.name,
        description: business.description || '',
        contact_email: business.contact_email || '',
        contact_phone: business.contact_phone || '',
      })
    }
  }, [business, reset])

  const onSubmit = async (data: BusinessFormData) => {
    if (!business) return

    setIsLoading(true)

    try {
      const { error } = await supabase
        .from('businesses')
        .update({
          name: data.name,
          description: data.description || null,
          contact_email: data.contact_email || null,
          contact_phone: data.contact_phone || null,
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
