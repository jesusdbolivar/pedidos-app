// PASO 4.3 — Cambio de contraseña desde Settings
// Depende de: lib/supabase/client.ts
// Es importado por: app/(dashboard)/dashboard/settings/page.tsx

'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'
import { Loader2, Eye, EyeOff } from 'lucide-react'

type PasswordFormData = {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

function getPasswordStrength(password: string): { label: string; color: string; width: string } {
  let score = 0
  if (password.length >= 6) score++
  if (password.length >= 10) score++
  if (/[A-Z]/.test(password)) score++
  if (/[0-9]/.test(password)) score++
  if (/[^A-Za-z0-9]/.test(password)) score++

  if (score <= 1) return { label: 'Débil', color: 'bg-red-500', width: 'w-1/5' }
  if (score === 2) return { label: 'Regular', color: 'bg-orange-500', width: 'w-2/5' }
  if (score === 3) return { label: 'Buena', color: 'bg-yellow-500', width: 'w-3/5' }
  if (score === 4) return { label: 'Fuerte', color: 'bg-green-500', width: 'w-4/5' }
  return { label: 'Muy fuerte', color: 'bg-green-600', width: 'w-full' }
}

export function ChangePasswordSettings() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const supabase = createClient()

  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm<PasswordFormData>()
  const newPassword = watch('newPassword', '')
  const strength = newPassword ? getPasswordStrength(newPassword) : null

  const onSubmit = async (data: PasswordFormData) => {
    if (data.newPassword !== data.confirmPassword) {
      toast.error('Las contraseñas no coinciden')
      return
    }
    if (data.newPassword.length < 6) {
      toast.error('La contraseña debe tener al menos 6 caracteres')
      return
    }

    setIsSubmitting(true)
    try {
      // Verificar contraseña actual intentando re-loguearse
      const { data: { user } } = await supabase.auth.getUser()
      if (!user?.email) {
        toast.error('No se pudo obtener la información del usuario')
        return
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: data.currentPassword,
      })

      if (signInError) {
        toast.error('La contraseña actual es incorrecta')
        setIsSubmitting(false)
        return
      }

      // Actualizar contraseña
      const { error } = await supabase.auth.updateUser({ password: data.newPassword })
      if (error) {
        toast.error(error.message)
      } else {
        toast.success('Contraseña actualizada correctamente')
        reset()
      }
    } catch {
      toast.error('Error al actualizar la contraseña')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cambiar Contraseña</CardTitle>
        <CardDescription>
          Actualiza tu contraseña de acceso. Las otras sesiones activas serán cerradas.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="currentPassword">Contraseña actual</Label>
            <div className="relative">
              <Input
                id="currentPassword"
                type={showCurrent ? 'text' : 'password'}
                {...register('currentPassword', { required: 'La contraseña actual es requerida' })}
                disabled={isSubmitting}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                onClick={() => setShowCurrent(!showCurrent)}
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
            {errors.currentPassword && (
              <p className="text-sm text-destructive">{errors.currentPassword.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="newPassword">Nueva contraseña</Label>
            <div className="relative">
              <Input
                id="newPassword"
                type={showNew ? 'text' : 'password'}
                {...register('newPassword', {
                  required: 'La nueva contraseña es requerida',
                  minLength: { value: 6, message: 'Mínimo 6 caracteres' }
                })}
                disabled={isSubmitting}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                onClick={() => setShowNew(!showNew)}
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
            {errors.newPassword && (
              <p className="text-sm text-destructive">{errors.newPassword.message}</p>
            )}
            {strength && (
              <div className="space-y-1">
                <div className="h-2 w-full rounded-full bg-muted">
                  <div className={`h-full rounded-full transition-all ${strength.color} ${strength.width}`} />
                </div>
                <p className="text-xs text-muted-foreground">Fortaleza: {strength.label}</p>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirmar nueva contraseña</Label>
            <Input
              id="confirmPassword"
              type="password"
              {...register('confirmPassword', { required: 'Confirma tu nueva contraseña' })}
              disabled={isSubmitting}
            />
            {errors.confirmPassword && (
              <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>
            )}
          </div>

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Cambiar Contraseña
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
