"use client"

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useRouter } from 'next/navigation'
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

type FormData = {
  password: string
  passwordConfirm: string
}

export default function ResetPasswordPage() {
  const [loading, setLoading] = useState(true)
  const [tokenPresent, setTokenPresent] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [useCodeFlow, setUseCodeFlow] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const { register, handleSubmit, watch, reset } = useForm<FormData>()

  useEffect(() => {
    // Supabase recovery token is often in the URL hash as access_token
    try {
      const hash = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : ''
      const params = new URLSearchParams(hash)
      const accessToken = params.get('access_token') || new URLSearchParams(window.location.search).get('access_token')
      const refreshToken = params.get('refresh_token') || ''

      if (accessToken) {
        // Establecer sesión usando el token de recuperación
        supabase.auth.setSession({ access_token: accessToken as string, refresh_token: refreshToken as string }).then(() => {
          setTokenPresent(true)
          setLoading(false)
        }).catch(() => {
          setTokenPresent(false)
          setLoading(false)
        })
      } else {
        setTokenPresent(false)
        setLoading(false)
      }
    } catch (e) {
      setTokenPresent(false)
      setLoading(false)
    }
  }, [])

  const onSubmit = async (data: FormData) => {
    if (data.password !== data.passwordConfirm) {
      toast.error('Las contraseñas no coinciden')
      return
    }
    setIsSubmitting(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: data.password })
      if (error) {
        toast.error(error.message)
      } else {
        toast.success('Contraseña actualizada. Ya puedes iniciar sesión.')
        router.push('/login')
      }
    } catch (e) {
      toast.error('Error actualizando la contraseña')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (loading) return <div>Comprobando token...</div>

  if (!tokenPresent && !useCodeFlow) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Token no válido</CardTitle>
          <CardDescription>El enlace de restablecimiento no es válido o expiró. Solicita uno nuevo.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm">Si recibiste un código por correo, puedes usarlo para restablecer tu contraseña manualmente.</p>
          <div className="flex gap-2">
            <Button type="button" onClick={() => setUseCodeFlow(true)}>Ingresar código</Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl text-center">Restablecer contraseña</CardTitle>
        <CardDescription className="text-center">Ingresa tu nueva contraseña</CardDescription>
      </CardHeader>
      {useCodeFlow ? (
        <form onSubmit={handleSubmit(async (form) => {})}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" {...register('email' as any)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="code">Código (OTP)</Label>
              <Input id="code" type="text" {...register('code' as any)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Nueva contraseña</Label>
              <Input id="password" type="password" {...register('password')} disabled={isSubmitting} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="passwordConfirm">Confirmar contraseña</Label>
              <Input id="passwordConfirm" type="password" {...register('passwordConfirm')} disabled={isSubmitting} />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-4 mt-6">
            <Button
              type="button"
              className="w-full"
              onClick={async () => {
                const values = (document.querySelector('#email') as HTMLInputElement)?.value
                const code = (document.querySelector('#code') as HTMLInputElement)?.value
                const password = (document.querySelector('#password') as HTMLInputElement)?.value
                const passwordConfirm = (document.querySelector('#passwordConfirm') as HTMLInputElement)?.value
                if (!values || !code || !password || !passwordConfirm) {
                  toast.error('Completa todos los campos')
                  return
                }
                if (password !== passwordConfirm) {
                  toast.error('Las contraseñas no coinciden')
                  return
                }
                setIsSubmitting(true)
                try {
                  const { data, error } = await supabase.auth.verifyOtp({ email: values, token: code, type: 'recovery' } as any)
                  if (error) {
                    toast.error(error.message)
                    setIsSubmitting(false)
                    return
                  }
                  // Si verifyOtp crea sesión, podemos actualizar la contraseña
                  const { error: updateError } = await supabase.auth.updateUser({ password })
                  if (updateError) {
                    toast.error(updateError.message)
                  } else {
                    toast.success('Contraseña actualizada. Ya puedes iniciar sesión.')
                    reset()
                    router.push('/login')
                  }
                } catch (e) {
                  console.error('Error verifying OTP:', e)
                  toast.error('Error verificando código')
                } finally {
                  setIsSubmitting(false)
                }
              }}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Guardando...' : 'Usar código y cambiar contraseña'}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setUseCodeFlow(false)}>
              Volver a enlace
            </Button>
          </CardFooter>
        </form>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="password">Nueva contraseña</Label>
              <Input id="password" type="password" {...register('password')} disabled={isSubmitting} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="passwordConfirm">Confirmar contraseña</Label>
              <Input id="passwordConfirm" type="password" {...register('passwordConfirm')} disabled={isSubmitting} />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-4 mt-6">
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Guardando...' : 'Cambiar contraseña'}
            </Button>
          </CardFooter>
        </form>
      )}
    </Card>
  )
}
