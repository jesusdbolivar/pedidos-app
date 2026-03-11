'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import Link from 'next/link'

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState('')
  const router = useRouter()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (orderNumber.trim()) {
      router.push(`/track/${orderNumber.trim()}`)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-blue-600 to-purple-600 mb-4">
            <Search className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Rastrear Pedido
          </h1>
          <p className="text-gray-600">
            Ingresa tu número de pedido para ver su estado
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Buscar Pedido</CardTitle>
            <CardDescription>
              Encuentra el número de pedido en tu correo de confirmación
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Input
                  type="text"
                  placeholder="Ej: PED-2024-001"
                  value={orderNumber}
                  onChange={(_e) => setOrderNumber(e.target.value)}
                  className="text-lg"
                  autoFocus
                />
              </div>
              <Button type="submit" className="w-full" size="lg">
                <Search className="w-5 h-5 mr-2" />
                Buscar Pedido
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="mt-6 text-center text-sm text-gray-500">
          <p>¿No encuentras tu número de pedido?</p>
          <p>Revisa tu correo electrónico de confirmación</p>
        </div>

        <div className="mt-6">
          <Card className="shadow-sm border">
            <CardContent className="p-4 flex flex-col items-center md:flex-row md:justify-between gap-4">
              <div className="text-center md:text-left">
                <h3 className="text-lg font-semibold">¿Eres un negocio o emprendedor?</h3>
                <p className="text-sm text-muted-foreground mt-1">Crea tu propio formulario de pedidos gratis y recibe pedidos directamente.</p>
              </div>
              <div className="w-full md:w-auto">
                <Link href="/register">
                  <Button aria-label="Crear formulario gratis" className="w-full md:w-auto mt-3 md:mt-0" variant="default">
                    Crear mi formulario gratis
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
