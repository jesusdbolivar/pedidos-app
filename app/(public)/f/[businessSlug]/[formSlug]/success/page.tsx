import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { CheckCircle2 } from 'lucide-react'
import Link from 'next/link'

interface SuccessPageProps {
  searchParams: Promise<{
    order?: string
  }>
  params: Promise<{
    businessSlug: string
    formSlug: string
  }>
}

export default async function SuccessPage({ searchParams, params }: SuccessPageProps) {
  const { order } = await searchParams
  const { businessSlug, formSlug } = await params

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-green-50 to-emerald-100">
      <Card className="max-w-lg w-full">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-16 h-16 bg-green-500 rounded-full flex items-center justify-center">
            <CheckCircle2 className="h-10 w-10 text-white" />
          </div>
          <CardTitle className="text-3xl text-green-600">¡Pedido Enviado!</CardTitle>
          <CardDescription className="text-lg">
            Tu pedido ha sido recibido exitosamente
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 text-center">
          {order && (
            <Link href={`/track/${order}`} className="block">
              <div className="p-4 bg-green-50 rounded-lg border border-green-200 hover:shadow-sm transition-shadow">
                <p className="text-sm text-muted-foreground mb-1">Número de Pedido</p>
                <p className="text-2xl font-bold text-green-700 cursor-pointer">#{order}</p>
              </div>
            </Link>
          )}

          <div className="space-y-2 text-left bg-slate-50 p-4 rounded-lg">
            <h3 className="font-semibold mb-2">¿Qué sigue?</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>✓ Recibirás una notificación de confirmación</li>
              <li>✓ El negocio revisará tu pedido</li>
              <li>✓ Te contactarán para coordinar la entrega</li>
            </ul>
          </div>

          <p className="text-sm text-muted-foreground">
            Guarda tu número de pedido para cualquier consulta
          </p>

          <div className="space-y-3">
            {order && (
              <Button asChild className="w-full" size="lg">
                <Link href={`/track/${order}`}>
                  Ver estado del pedido
                </Link>
              </Button>
            )}

            <Button asChild className="w-full" size="lg">
              <Link href={`/f/${businessSlug}/${formSlug}`}>
                Realizar Otro Pedido
              </Link>
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-muted-foreground">
                  ¿Quieres crear tus propios formularios?
                </span>
              </div>
            </div>

            <Button asChild variant="outline" className="w-full" size="lg">
              <Link href="/register">
                Registrarme Gratis
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
