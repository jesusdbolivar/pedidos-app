// PASO 3 — UI de login dual (owner y empleado)
// Depende de: /workspaces/devcontainers/pedidos-app/lib/auth.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(auth)/layout.tsx

'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { signIn, signInEmployee } from '@/lib/auth'
import { createClient } from '@/lib/supabase/client'
import {
  loginSchema,
  employeeLoginSchema,
  type LoginFormData,
  type EmployeeLoginFormData,
} from '@/lib/validations/auth'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'

export default function LoginPage() {
  const [mode, setMode] = useState<'owner' | 'employee'>('owner')
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const error = params.get('error')
    if (error === 'suspended') {
      toast.error('Tu cuenta ha sido suspendida o desactivada.')
      supabase.auth.signOut()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  })

  const {
    register: registerEmployee,
    handleSubmit: handleSubmitEmployee,
    formState: { errors: employeeErrors },
  } = useForm<EmployeeLoginFormData>({
    resolver: zodResolver(employeeLoginSchema),
  })

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true)

    try {
      await signIn(data.email, data.password)
      toast.success('¡Bienvenido!')
      router.push('/dashboard')
      router.refresh()
    } catch (_error) {
      toast.error(_error instanceof Error ? _error.message : 'Error al iniciar sesión')
    } finally {
      setIsLoading(false)
    }
  }

  const onSubmitEmployee = async (data: EmployeeLoginFormData) => {
    setIsLoading(true)

    try {
      await signInEmployee(data.slug, data.username, data.password)
      toast.success('¡Bienvenido!')
      router.push('/employee')
      router.refresh()
    } catch (_error) {
      toast.error(_error instanceof Error ? _error.message : 'Error al iniciar sesión')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl text-center">Iniciar Sesión</CardTitle>
        <CardDescription className="text-center">
          Ingresa tus credenciales para acceder
        </CardDescription>
        <div className="grid grid-cols-2 gap-2 pt-2">
          <Button
            type="button"
            variant={mode === 'owner' ? 'default' : 'outline'}
            onClick={() => setMode('owner')}
            disabled={isLoading}
          >
            Cuenta principal
          </Button>
          <Button
            type="button"
            variant={mode === 'employee' ? 'default' : 'outline'}
            onClick={() => setMode('employee')}
            disabled={isLoading}
          >
            Empleado
          </Button>
        </div>
      </CardHeader>
      {mode === 'owner' ? (
        <form onSubmit={handleSubmit(onSubmit)}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="tu@email.com"
                {...register('email')}
                disabled={isLoading}
              />
              {errors.email && (
                <p className="text-sm text-red-500">{errors.email.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                {...register('password')}
                disabled={isLoading}
              />
              {errors.password && (
                <p className="text-sm text-red-500">{errors.password.message}</p>
              )}
              <p className="text-sm mt-2">
                <Link href="/forgot-password" className="text-primary hover:underline">Olvidé mi contraseña</Link>
              </p>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-4 mt-6">
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Iniciar Sesión
            </Button>
            <p className="text-sm text-center text-muted-foreground">
              ¿No tienes cuenta?{' '}
              <Link href="/register" className="text-primary hover:underline">
                Regístrate aquí
              </Link>
            </p>
          </CardFooter>
        </form>
      ) : (
        <form onSubmit={handleSubmitEmployee(onSubmitEmployee)}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="slug">Slug del negocio</Label>
              <Input
                id="slug"
                type="text"
                placeholder="mi-negocio"
                {...registerEmployee('slug')}
                disabled={isLoading}
              />
              {employeeErrors.slug && (
                <p className="text-sm text-red-500">{employeeErrors.slug.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="username">Usuario</Label>
              <Input
                id="username"
                type="text"
                placeholder="cajero1"
                {...registerEmployee('username')}
                disabled={isLoading}
              />
              {employeeErrors.username && (
                <p className="text-sm text-red-500">{employeeErrors.username.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="employee-password">Contraseña</Label>
              <Input
                id="employee-password"
                type="password"
                placeholder="••••••••"
                {...registerEmployee('password')}
                disabled={isLoading}
              />
              {employeeErrors.password && (
                <p className="text-sm text-red-500">{employeeErrors.password.message}</p>
              )}
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-4 mt-6">
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Ingresar como empleado
            </Button>
          </CardFooter>
        </form>
      )}
    </Card>
  )
}
