'use client'

import { useEffect, useState } from 'react'
import { OrderStatus } from '@/types/database'
import { Check, X, Package, ClipboardCheck, ChefHat, Bell, CheckCircle, Motorbike } from 'lucide-react'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'

interface OrderStatusTimelineProps {
  currentStatus: OrderStatus
  orderId?: string
}

interface TimelineStep {
  status: OrderStatus
  label: string
  icon: React.ReactNode
  description: string
}

const timelineSteps: TimelineStep[] = [
  {
    status: 'pending',
    label: 'Pendiente',
    icon: <Package className="w-5 h-5" />,
    description: 'Pedido recibido',
  },
  {
    status: 'confirmed',
    label: 'Confirmado',
    icon: <ClipboardCheck className="w-5 h-5" />,
    description: 'Pedido confirmado',
  },
  {
    status: 'preparing',
    label: 'En Preparación',
    icon: <ChefHat className="w-5 h-5" />,
    description: 'Preparando tu pedido',
  },
  {
    status: 'ready',
    label: 'Listo',
    icon: <Bell className="w-5 h-5" />,
    description: 'Listo para entrega',
  },
  {
    status: 'delivered',
    label: 'En Camino',
    icon: <Motorbike className="w-5 h-5" />,
    description: 'En camino',
  },
  {
    status: 'completed',
    label: 'Completado',
    icon: <CheckCircle className="w-5 h-5" />,
    description: 'Pedido entregado',
  },
]

export function OrderStatusTimeline({ currentStatus, orderId }: OrderStatusTimelineProps) {
  const [status, setStatus] = useState<OrderStatus>(currentStatus)

  // keep local state in sync when prop changes
  useEffect(() => {
    setStatus(currentStatus)
  }, [currentStatus])

  // Subscribe to realtime updates for this order when an orderId is provided
  useEffect(() => {
    if (!orderId) return

    const supabase = createClient()
    const chan = supabase
      .channel(`public:orders:id=eq.${orderId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${orderId}` },
        (payload: { new?: { status?: OrderStatus } }) => {
          const newStatus = payload.new?.status as OrderStatus | undefined
          if (newStatus && newStatus !== status) {
            setStatus(newStatus)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(chan)
    }
  }, [orderId, status])

  if (status === 'cancelled') {
    return (
      <div className="flex flex-col items-center justify-center py-8">
        <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mb-4">
          <X className="w-8 h-8 text-red-600" />
        </div>
        <h3 className="text-xl font-bold text-gray-900 mb-2">
          Pedido Cancelado
        </h3>
        <p className="text-gray-600 text-center max-w-md">
          Este pedido ha sido cancelado. Si tienes preguntas, por favor contacta al negocio.
        </p>
      </div>
    )
  }

  const currentIndex = timelineSteps.findIndex((step) => step.status === status)

  return (
    <div className="relative">
      {/* Mobile View */}
      <div className="md:hidden space-y-4">
        {timelineSteps.map((step, index) => {
          const isCompleted = index <= currentIndex
          const isCurrent = index === currentIndex

          return (
            <div key={step.status} className="flex gap-4">
              <div className="flex flex-col items-center">
                <div
                  className={cn(
                    'w-10 h-10 rounded-full flex items-center justify-center transition-colors',
                    isCompleted
                      ? 'bg-gradient-to-br from-blue-600 to-purple-600 text-white'
                      : 'bg-gray-200 text-gray-400'
                  )}
                >
                  {isCompleted && index < currentIndex ? (
                    <Check className="w-5 h-5" />
                  ) : (
                    step.icon
                  )}
                </div>
                {index < timelineSteps.length - 1 && (
                  <div
                    className={cn(
                      'w-0.5 h-12 transition-colors',
                      isCompleted ? 'bg-blue-600' : 'bg-gray-200'
                    )}
                  />
                )}
              </div>
              <div className="flex-1 pb-8">
                <p
                  className={cn(
                    'font-semibold transition-colors',
                    isCompleted ? 'text-gray-900' : 'text-gray-400'
                  )}
                >
                  {step.label}
                </p>
                <p
                  className={cn(
                    'text-sm transition-colors',
                    isCompleted ? 'text-gray-600' : 'text-gray-400'
                  )}
                >
                  {step.description}
                </p>
                {isCurrent && (
                  <div className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-600 bg-blue-50 px-2 py-1 rounded-full">
                    <div className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                    Estado actual
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Desktop View */}
      <div className="hidden md:block">
        <div className="flex justify-between items-start relative">
          {/* Progress Line */}
          <div className="absolute top-5 left-0 right-0 h-0.5 bg-gray-200">
            <div
              className="h-full bg-gradient-to-r from-blue-600 to-purple-600 transition-all duration-500"
              style={{
                width: `${(currentIndex / (timelineSteps.length - 1)) * 100}%`,
              }}
            />
          </div>

          {/* Steps */}
          {timelineSteps.map((step, index) => {
            const isCompleted = index <= currentIndex
            const isCurrent = index === currentIndex

            return (
              <div
                key={step.status}
                className="flex flex-col items-center relative z-10"
                style={{ width: `${100 / timelineSteps.length}%` }}
              >
                <div
                  className={cn(
                    'w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 mb-3',
                    isCompleted
                      ? 'bg-gradient-to-br from-blue-600 to-purple-600 text-white shadow-lg scale-110'
                      : 'bg-white border-2 border-gray-200 text-gray-400'
                  )}
                >
                  {isCompleted && index < currentIndex ? (
                    <Check className="w-5 h-5" />
                  ) : (
                    step.icon
                  )}
                </div>
                <p
                  className={cn(
                    'text-sm font-semibold text-center transition-colors',
                    isCompleted ? 'text-gray-900' : 'text-gray-400'
                  )}
                >
                  {step.label}
                </p>
                <p
                  className={cn(
                    'text-xs text-center transition-colors mt-1',
                    isCompleted ? 'text-gray-600' : 'text-gray-400'
                  )}
                >
                  {step.description}
                </p>
                {isCurrent && (
                  <div className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-600 bg-blue-50 px-2 py-1 rounded-full">
                    <div className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                    Actual
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
