"use client"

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
} from '@/components/ui/dialog'

interface Props {
  orderId: string
  currentStatus: string
  businessId?: string
}

type StockShortage = {
  itemType: 'ingredient' | 'consumable'
  itemId: string
  itemName: string
  required: number
  available: number
  unit: 'g' | 'ml' | 'unit'
}

const STATUS_OPTIONS = [
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'delivered',
  'completed',
  'cancelled',
]

const STATUS_LABELS: Record<string, { title: string; subtitle?: string }> = {
  pending: { title: 'Pendiente', subtitle: 'Pedido recibido' },
  confirmed: { title: 'Confirmado', subtitle: 'Pedido confirmado' },
  preparing: { title: 'En Preparación', subtitle: 'Preparando tu pedido' },
  ready: { title: 'Listo', subtitle: 'Listo para entrega' },
  delivered: { title: 'En Camino', subtitle: 'En camino' },
  completed: { title: 'Completado', subtitle: 'Pedido entregado' },
  cancelled: { title: 'Cancelado', subtitle: 'Pedido cancelado' },
}

export default function OrderStatusAdmin({ orderId, currentStatus, businessId }: Props) {
  const [status, setStatus] = useState<string>(currentStatus)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [shortages, setShortages] = useState<StockShortage[]>([])
  const [showShortageDialog, setShowShortageDialog] = useState(false)
  const router = useRouter()

  const STATUS_STYLES: Record<string, string> = {
    pending: 'bg-yellow-50 text-yellow-800',
    confirmed: 'bg-blue-50 text-blue-800',
    preparing: 'bg-orange-50 text-orange-800',
    ready: 'bg-teal-50 text-teal-800',
    delivered: 'bg-purple-50 text-purple-800',
    completed: 'bg-green-50 text-green-800',
    cancelled: 'bg-red-50 text-red-800',
  }

  const sendStatusUpdate = async (forceNegative = false) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (process.env.NODE_ENV !== 'production') {
      headers['x-debug'] = '1'
    }

    const res = await fetch('/api/orders/update-status', {
      method: 'POST',
      headers,
      body: JSON.stringify({ orderId, status, forceNegative }),
    })

    const body = await res.json()

    if (res.status === 409 && body?.error === 'INSUFFICIENT_STOCK' && !forceNegative) {
      setShortages(Array.isArray(body?.shortages) ? body.shortages : [])
      setShowShortageDialog(true)
      return { ok: false, handled: true }
    }

    if (!res.ok) {
      setError(body?.error || 'Error al actualizar estado')
      return { ok: false, handled: false }
    }

    return { ok: true, handled: false }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    // confirm destructive action
    if (status === 'cancelled') {
      const ok = confirm('¿Estás seguro de cancelar este pedido?')
      if (!ok) {
        setLoading(false)
        return
      }
    }

    try {
      const result = await sendStatusUpdate(false)
      if (result.ok) {
        router.refresh()
      }
    } catch (_err) {
      setError(_err instanceof Error ? _err.message : 'Error al actualizar estado')
    } finally {
      setLoading(false)
    }
  }

  const handleProceedNegative = async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await sendStatusUpdate(true)
      if (result.ok) {
        setShowShortageDialog(false)
        router.refresh()
      }
    } catch (_err) {
      setError(_err instanceof Error ? _err.message : 'Error al actualizar estado')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <div className="p-4 border border-border rounded-lg bg-card shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <label className="text-sm font-semibold block">Estado del pedido</label>
            <p className="text-xs text-muted-foreground">Visible solo para el dueño del formulario</p>
          </div>

          <div className="text-right">
            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                STATUS_STYLES[status] || 'bg-gray-50 text-gray-800'
              }`}
            >
              {STATUS_LABELS[status]?.title ?? status}
            </span>
            {STATUS_LABELS[status]?.subtitle && (
              <p className="text-xs text-muted-foreground mt-1">{STATUS_LABELS[status].subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="order-status" className="sr-only">
            Seleccionar estado
          </label>
          <select
            id="order-status"
            className="min-w-0 flex-1 rounded-md border border-input px-3 py-2 bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Seleccionar nuevo estado del pedido"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]?.title ?? s}
              </option>
            ))}
          </select>

          <Button type="submit" disabled={loading} className="whitespace-nowrap">
            {loading ? 'Guardando...' : 'Actualizar'}
          </Button>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        </form>
      </div>

      <Dialog open={showShortageDialog} onOpenChange={setShowShortageDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Faltantes de inventario</DialogTitle>
            <DialogDescription>
              Hay insumos o consumibles insuficientes para preparar el pedido. Puedes ajustar stock y reintentar, o continuar quedando en negativo.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 max-h-56 overflow-auto">
            {shortages.map((s) => (
              <p key={`${s.itemType}-${s.itemId}`} className="text-sm">
                Falta {s.itemName} (Necesario {s.required}{s.unit}, Disponible {s.available}{s.unit})
              </p>
            ))}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowShortageDialog(false)} disabled={loading}>
              Ajustar stock y reintentar
            </Button>
            {businessId && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowShortageDialog(false)
                  router.push(`/dashboard/businesses/${businessId}/inventory`)
                }}
                disabled={loading}
              >
                Ir a inventario
              </Button>
            )}
            <Button type="button" onClick={handleProceedNegative} disabled={loading}>
              {loading ? 'Procesando...' : 'Proceder en negativo'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
