// PASO 4.4 — Cambio de email desde Settings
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
import { Alert, AlertDescription } from '@/components/ui/alert'
import { toast } from 'sonner'
import { Loader2, Mail, Info } from 'lucide-react'

type EmailFormData = {
  newEmail: string
  password: string
}

interface ChangeEmailSettingsProps {
  currentEmail: string
}

export function ChangeEmailSettings({ currentEmail }: ChangeEmailSettingsProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [pendingEmail, setPendingEmail] = useState<string | null>(null)
  const supabase = createClient()

  const { register, handleSubmit, reset, formState: { errors } } = useForm<EmailFormData>()

  const onSubmit = async (data: EmailFormData) => {
    if (data.newEmail === currentEmail) {
      toast.error('El nuevo email es igual al actual')
      return
    }

    setIsSubmitting(true)
    try {
      // Verificar contraseña actual
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: currentEmail,
        password: data.password,
      })

      if (signInError) {
        toast.error('La contraseña es incorrecta')
        setIsSubmitting(false)
        return
      }

      // Solicitar cambio de email
      const { error } = await supabase.auth.updateUser(
        { email: data.newEmail },
        { emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard/settings` }
      )

      if (error) {
        toast.error(error.message)
      } else {
        setPendingEmail(data.newEmail)
        toast.success('Email de confirmación enviado')
        reset()
      }
    } catch {
      toast.error('Error al solicitar cambio de email')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cambiar Email</CardTitle>
        <CardDescription>
          Actualiza tu dirección de correo electrónico. Se enviará un email de confirmación.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label>Email actual</Label>
          <div className="flex items-center gap-2 rounded-md border bg-muted px-3 py-2">
            <Mail className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm">{currentEmail}</span>
          </div>
        </div>

        {pendingEmail && (
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              Se envió un email de confirmación a <strong>{pendingEmail}</strong>.
              Haz clic en el enlace del correo para completar el cambio.
              Hasta que confirmes, tu email seguirá siendo <strong>{currentEmail}</strong>.
            </AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="newEmail">Nuevo email</Label>
            <Input
              id="newEmail"
              type="email"
              placeholder="nuevo@email.com"
              {...register('newEmail', {
                required: 'El nuevo email es requerido',
                pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Email no válido' }
              })}
              disabled={isSubmitting}
            />
            {errors.newEmail && (
              <p className="text-sm text-destructive">{errors.newEmail.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="emailPassword">Contraseña actual (verificación)</Label>
            <Input
              id="emailPassword"
              type="password"
              {...register('password', { required: 'La contraseña es requerida para verificar tu identidad' })}
              disabled={isSubmitting}
            />
            {errors.password && (
              <p className="text-sm text-destructive">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Solicitar Cambio de Email
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
