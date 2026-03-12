'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { signUp } from '@/lib/auth'
import { registerSchema, type RegisterFormData } from '@/lib/validations/auth'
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
import { Loader2, Mail } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'

export default function RegisterPage() {
  const [isLoading, setIsLoading] = useState(false)
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null)
  const router = useRouter()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  })

  const onSubmit = async (data: RegisterFormData) => {
    setIsLoading(true)

    try {
      await signUp(data.email, data.password, data.name)
      setRegisteredEmail(data.email)
      toast.success('¡Cuenta creada! Revisa tu email para confirmar.')
    } catch (_error) {
      toast.error(_error instanceof Error ? _error.message : 'Error al crear cuenta')
    } finally {
      setIsLoading(false)
    }
  }

  // Mostrar pantalla de confirmación de email
  if (registeredEmail) {
    const isDevelopment = process.env.NEXT_PUBLIC_NODE_ENV === 'development'
    
    return (
      <Card>
        <CardHeader className="space-y-1 text-center">
          <div className="flex justify-center mb-4">
            <div className="rounded-full bg-green-100 p-3">
              <Mail className="h-8 w-8 text-green-600" />
            </div>
          </div>
          <CardTitle className="text-2xl">¡Verifica tu email!</CardTitle>
          <CardDescription>
            Se ha enviado un email de confirmación a:
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-muted p-3 rounded-md text-center font-semibold text-sm">
            {registeredEmail}
          </div>
          
          <Alert>
            <AlertDescription>
              {isDevelopment ? (
                <>📧 <strong>Para desarrollo local:</strong> Los emails se capturan en el servidor de prueba. 
                Haz clic en el botón a continuación para ver tu email.</>
              ) : (
                <>📧 Se ha enviado un email de confirmación. Por favor revisa tu bandeja de entrada 
                (incluye la carpeta de spam) y haz clic en el enlace de confirmación.</>
              )}
            </AlertDescription>
          </Alert>

          <div className="space-y-2 pt-4">
            <p className="text-sm text-muted-foreground">
              {isDevelopment 
                ? 'Los emails en desarrollo se envían automáticamente. Haz clic en el enlace de confirmación dentro para validar tu cuenta.'
                : 'Una vez confirmes tu email, podrás acceder a tu cuenta completa.'}
            </p>
          </div>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4">
          {isDevelopment && (
            <Button 
              variant="default"
              className="w-full"
              onClick={() => window.open('http://127.0.0.1:54324', '_blank')}
            >
              Ver Email en Inbucket
            </Button>
          )}
          <Button 
            variant="outline" 
            className="w-full"
            onClick={() => router.push('/login')}
          >
            Ir al login
          </Button>
          <p className="text-sm text-center text-muted-foreground">
            ¿Ya tienes cuenta?{' '}
            <Link href="/login" className="text-primary hover:underline">
              Inicia sesión aquí
            </Link>
          </p>
        </CardFooter>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl text-center">Crear Cuenta</CardTitle>
        <CardDescription className="text-center">
          Completa los datos para registrarte
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nombre del negociante o  emprendedor</Label>
            <Input
              id="name"
              type="text"
              placeholder="Ej: Juan Pérez"
              {...register('name')}
              disabled={isLoading}
            />
            {errors.name && (
              <p className="text-sm text-red-500">{errors.name.message}</p>
            )}
          </div>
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
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirmar Contraseña</Label>
            <Input
              id="confirmPassword"
              type="password"
              placeholder="••••••••"
              {...register('confirmPassword')}
              disabled={isLoading}
            />
            {errors.confirmPassword && (
              <p className="text-sm text-red-500">{errors.confirmPassword.message}</p>
            )}
          </div>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4 mt-6">
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creando cuenta...
              </>
            ) : (
              'Crear Cuenta'
            )}
          </Button>
          <p className="text-sm text-center text-muted-foreground">
            ¿Ya tienes cuenta?{' '}
            <Link href="/login" className="text-primary hover:underline">
              Inicia sesión aquí
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  )
}
