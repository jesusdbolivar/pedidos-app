// PASO 1 — Corrección del flujo de reset-password
// Depende de: app/auth/callback/route.ts, lib/supabase/client.ts
// Es importado por: navegación desde email de recovery y forgot-password

"use client"

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

type PasswordFormData = {
  password: string
  passwordConfirm: string
}

type OtpFormData = {
  email: string
  code: string
  password: string
  passwordConfirm: string
}

type PageState = 'loading' | 'ready' | 'no-session' | 'otp'

export default function ResetPasswordPage() {
  const [pageState, setPageState] = useState<PageState>('loading')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const passwordForm = useForm<PasswordFormData>()
  const otpForm = useForm<OtpFormData>()

  useEffect(() => {
    // Verificar si hay sesión de recovery activa (establecida por /auth/callback)
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session) {
        setPageState('ready')
      } else {
        setPageState('no-session')
      }
    }

    // Escuchar evento PASSWORD_RECOVERY (fallback para el flujo implícito)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: string) => {
      if (event === 'PASSWORD_RECOVERY') {
        setPageState('ready')
      }
    })

    checkSession()

    return () => {
      subscription.unsubscribe()
    }
  }, [supabase.auth])

  const onPasswordSubmit = async (data: PasswordFormData) => {
    if (data.password !== data.passwordConfirm) {
      toast.error('Las contraseñas no coinciden')
      return
    }
    if (data.password.length < 6) {
      toast.error('La contraseña debe tener al menos 6 caracteres')
      return
    }
    setIsSubmitting(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: data.password })
      if (error) {
        toast.error(error.message)
      } else {
        toast.success('Contraseña actualizada. Ya puedes iniciar sesión.')
        await supabase.auth.signOut()
        router.push('/login')
      }
    } catch {
      toast.error('Error actualizando la contraseña')
    } finally {
      setIsSubmitting(false)
    }
  }

  const onOtpSubmit = async (data: OtpFormData) => {
    if (data.password !== data.passwordConfirm) {
      toast.error('Las contraseñas no coinciden')
      return
    }
    if (data.password.length < 6) {
      toast.error('La contraseña debe tener al menos 6 caracteres')
      return
    }
    setIsSubmitting(true)
    try {
      // Verificar OTP y establecer sesión de recovery
      const { error: otpError } = await supabase.auth.verifyOtp({
        email: data.email,
        token: data.code,
        type: 'recovery',
      })
      if (otpError) {
        toast.error(otpError.message)
        setIsSubmitting(false)
        return
      }

      // OTP válido → sesión de recovery establecida → actualizar contraseña
      const { error: updateError } = await supabase.auth.updateUser({ password: data.password })
      if (updateError) {
        toast.error(updateError.message)
      } else {
        toast.success('Contraseña actualizada. Ya puedes iniciar sesión.')
        await supabase.auth.signOut()
        router.push('/login')
      }
    } catch {
      toast.error('Error verificando código')
    } finally {
      setIsSubmitting(false)
    }
  }

  // --- Estado: Cargando ---
  if (pageState === 'loading') {
    return (
      <Card>
        <CardContent className="py-8">
          <p className="text-center text-muted-foreground">Verificando sesión...</p>
        </CardContent>
      </Card>
    )
  }

  // --- Estado: Sin sesión (enlace inválido/expirado) ---
  if (pageState === 'no-session') {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl text-center">Enlace no válido</CardTitle>
          <CardDescription className="text-center">
            El enlace de restablecimiento no es válido o ha expirado.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground text-center">
            Si recibiste un código de 6 dígitos por correo, puedes usarlo para restablecer tu contraseña.
          </p>
        </CardContent>
        <CardFooter className="flex flex-col space-y-3">
          <Button className="w-full" onClick={() => setPageState('otp')}>
            Tengo un código
          </Button>
          <Button variant="outline" className="w-full" asChild>
            <Link href="/forgot-password">Solicitar nuevo enlace</Link>
          </Button>
        </CardFooter>
      </Card>
    )
  }

  // --- Estado: Flujo OTP (código de 6 dígitos) ---
  if (pageState === 'otp') {
    return (
      <Card>
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl text-center">Restablecer con código</CardTitle>
          <CardDescription className="text-center">
            Ingresa el código de 6 dígitos que recibiste por correo.
          </CardDescription>
        </CardHeader>
        <form onSubmit={otpForm.handleSubmit(onOtpSubmit)}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="otp-email">Email</Label>
              <Input
                id="otp-email"
                type="email"
                placeholder="tu@email.com"
                {...otpForm.register('email', { required: true })}
                disabled={isSubmitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="otp-code">Código (6 dígitos)</Label>
              <Input
                id="otp-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                {...otpForm.register('code', { required: true, minLength: 6, maxLength: 6 })}
                disabled={isSubmitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="otp-password">Nueva contraseña</Label>
              <Input
                id="otp-password"
                type="password"
                {...otpForm.register('password', { required: true, minLength: 6 })}
                disabled={isSubmitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="otp-passwordConfirm">Confirmar contraseña</Label>
              <Input
                id="otp-passwordConfirm"
                type="password"
                {...otpForm.register('passwordConfirm', { required: true })}
                disabled={isSubmitting}
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-3 mt-6">
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Verificando...' : 'Cambiar contraseña'}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setPageState('no-session')}>
              Volver
            </Button>
          </CardFooter>
        </form>
      </Card>
    )
  }

  // --- Estado: Sesión activa → Formulario de nueva contraseña ---
  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl text-center">Restablecer contraseña</CardTitle>
        <CardDescription className="text-center">Ingresa tu nueva contraseña</CardDescription>
      </CardHeader>
      <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="password">Nueva contraseña</Label>
            <Input
              id="password"
              type="password"
              {...passwordForm.register('password', { required: true, minLength: 6 })}
              disabled={isSubmitting}
            />
            <p className="text-xs text-muted-foreground">Mínimo 6 caracteres</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="passwordConfirm">Confirmar contraseña</Label>
            <Input
              id="passwordConfirm"
              type="password"
              {...passwordForm.register('passwordConfirm', { required: true })}
              disabled={isSubmitting}
            />
          </div>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4 mt-6">
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Guardando...' : 'Actualizar contraseña'}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
