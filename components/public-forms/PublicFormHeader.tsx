"use client"

import React, { useState, useEffect } from 'react'
import { ChevronUp, ChevronDown, Clock, CalendarDays, Pointer, Phone, Star, Share2, Check, X, Motorbike } from 'lucide-react'
import * as RadixPopover from '@radix-ui/react-popover'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { getBusinessImageUrl } from '@/lib/supabase/storage-helpers'

const DAY_LABELS: Record<string, string> = {
  monday: 'Lunes',
  tuesday: 'Martes',
  wednesday: 'Miércoles',
  thursday: 'Jueves',
  friday: 'Viernes',
  saturday: 'Sábado',
  sunday: 'Domingo',
}
const DAY_ORDER = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

function getColombiaDay(): string {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Bogota',
    weekday: 'long',
  })
  return formatter.format(new Date()).toLowerCase()
}

interface Props {
  business: any
  form: any
  sanitizedDescription?: string | null
  rawDescription?: string | null
  effectiveStatus?: 'open' | 'busy' | 'closed'
}

export default function PublicFormHeader({ business, form, sanitizedDescription, rawDescription, effectiveStatus = 'open' }: Props) {
  const [open, setOpen] = useState(true)
  const [showLabel, setShowLabel] = useState(true)
  const [showPointer, setShowPointer] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)')
    setIsMobile(mq.matches)
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  useEffect(() => {
    const t1 = setTimeout(() => setShowPointer(true), 1200)
    const t2 = setTimeout(() => setShowPointer(false), 3000)
    const t3 = setTimeout(() => setShowLabel(false), 3500)
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3) }
  }, [])

  const autoClose: boolean = form?.auto_close_by_schedule ?? false
  const timeSlots: { start: string; end: string }[] = [] // legacy column removed
  const timeByDay: Record<string, { start: string; end: string }[]> | undefined = (form as any)?.delivery_time_by_day || (form as any)?.delivery_schedule
  const availableDays: string[] = timeByDay && Object.keys(timeByDay).filter(k => Array.isArray(timeByDay[k]) && timeByDay[k].length > 0).length > 0
    ? Object.keys(timeByDay).filter(k => Array.isArray(timeByDay[k]) && timeByDay[k].length > 0)
    : DAY_ORDER
  const todayKey = getColombiaDay()

  const statusText = effectiveStatus === 'open' ? 'Abierto' : effectiveStatus === 'busy' ? 'Ocupado' : 'Cerrado'

  const dotColor = effectiveStatus === 'open' ? 'bg-green-500' : effectiveStatus === 'busy' ? 'bg-orange-500' : 'bg-red-500'
  const pingColor = effectiveStatus === 'open' ? 'bg-green-400' : effectiveStatus === 'busy' ? 'bg-orange-400' : ''
  const pillColors = effectiveStatus === 'open'
    ? 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100 focus:ring-green-400'
    : effectiveStatus === 'busy'
    ? 'bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100 focus:ring-orange-400'
    : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100 focus:ring-red-400'


  /** Inner content shared between Popover and mobile sheet */
  const popoverInner = () => (
    <>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-gray-100">
        <h3 className="text-sm font-semibold">Información</h3>
      </div>

      <div className="px-4 pt-3 pb-4 bg-white space-y-4">
        {/* Status pill */}
        

        {/* Business title and actions */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h4 className="text-base font-bold text-gray-900 truncate">{business?.name}</h4>
          </div>
          <span className={`inline-flex flex-shrink-0 items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${pillColors}`}>
            {statusDot}
            <span>{statusText}</span>
          </span>
        </div>

        {/* Service types */}
        <div>
          <h5 className="text-xs font-semibold text-gray-900 uppercase tracking-wide mb-2">Tipos de servicio</h5>
          <div className="grid grid-cols-1 gap-2">
            <div className="flex items-center justify-between p-3 rounded-lg border bg-gray-50">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-white rounded-md shadow-sm">
                  <Motorbike className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <div className="text-sm font-medium">A domicilio</div>
                  <div className="text-xs text-gray-500">
                    {(() => {
                      // delivery text logic: prefer explicit delivery_price on form
                      const deliveryPrice = (form as any)?.delivery_price
                      // if delivery_price is a number
                      if (typeof deliveryPrice === 'number') {
                        if (deliveryPrice > 0) return `Entrega desde $${Number(deliveryPrice).toLocaleString('es-CO', { minimumFractionDigits: 0 })}`
                        return 'Entrega gratis'
                      }

                      // fallback: if any per-day slots exist, delivery available
                      const hasAny = timeByDay && Object.values(timeByDay).some(arr => Array.isArray(arr) && arr.length > 0)
                      return hasAny ? 'Entrega disponible' : 'No disponible'
                    })()}
                  </div>
                </div>
              </div>
              <Check className="h-5 w-5 text-green-600" />
            </div>
          </div>
        </div>

        {/* Horarios */}
        <div>
          <h5 className="text-xs font-semibold text-gray-900 uppercase tracking-wide mb-2">Horarios de atención</h5>
          {autoClose ? (
            (() => {
              const anySlots =
                timeByDay &&
                Object.values(timeByDay).some(
                  (arr) => Array.isArray(arr) && arr.length > 0
                )

              if (!anySlots) {
                // user turned on auto-close but didn't add franjas
                return (
                  <div className="text-sm text-red-600">
                    Corrige los errores del formulario antes de guardar
                  </div>
                )
              }

              // show actual schedule
              return (
                <div className="space-y-1">
                  {DAY_ORDER.map((day) => {
                    const isToday = day === todayKey
                    // determine slots for day:
                    // 1) if explicit per-day schedule exists, use that
                    // 2) else closed (no slots)
                    let slots: { start: string; end: string }[] | null = null
                    if (timeByDay && timeByDay[day]) {
                      slots = timeByDay[day]
                    } else {
                      slots = []
                    }

                    return (
                      <div
                        key={day}
                        className={`flex items-center justify-between px-2 py-1 rounded ${
                          isToday ? 'bg-blue-50' : ''
                        }`}
                      >
                        <div
                          className={`text-sm ${
                            isToday
                              ? 'text-blue-700 font-medium'
                              : 'text-gray-700'
                          }`}
                        >
                          {DAY_LABELS[day]}
                        </div>
                        <div className="text-sm text-gray-600 tabular-nums">
                          {slots && slots.length > 0 ? (
                            slots.map((s, i) => (
                              <span key={i}>
                                {s.start} – {s.end}
                                {i < slots.length - 1 ? ', ' : ''}
                              </span>
                            ))
                          ) : (
                            <span className="text-gray-400">Cerrado</span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )
            })()
          ) : (
            <div className="text-sm text-gray-500">
              Este negocio valida su horario de servicio de forma manual
            </div>
          )}
        </div>

        <div className="text-xs text-gray-400 pt-2 border-t border-gray-100 mt-2">Oasis</div>
      </div>
    </>
  )

  const popoverContent = (side: 'top' | 'bottom' | 'left' | 'right' = 'bottom', align: 'start' | 'center' | 'end' = 'end') => (
    <PopoverContent
      side={side}
      align={align}
      className="w-80 p-0 shadow-xl border border-gray-100 rounded-2xl overflow-hidden"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {popoverInner()}
    </PopoverContent>
  )

  /** Punto indicador del estado (siempre visible) */
  const statusDot = (
    <span className="relative flex h-2.5 w-2.5 shrink-0">
      {effectiveStatus !== 'closed' && (
        <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${pingColor}`} />
      )}
      <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${dotColor}`} />
    </span>
  )

  return (
    <div className="w-full">
      <div className="w-full max-w-4xl mx-auto">
        <div
          role="button"
          title={open ? 'Haz clic para ocultar' : 'Haz clic para mostrar'}
          className={`w-full bg-white shadow-sm rounded-xl border border-gray-100 overflow-hidden transition-all duration-300 ease-in-out relative ${
            open ? 'p-4 sm:p-6' : 'p-2 cursor-pointer hover:shadow-md'
          }`}
          style={{ maxHeight: open ? 1000 : 68 }}
          onClick={() => !open && setOpen(true)}
        >
          {/* Badge de estado en esquina superior derecha — solo cuando NO hay foto */}
          {!business?.images?.logo && (
            <div className="absolute top-2 sm:top-3 right-3 z-10">
                  <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => { e.stopPropagation(); if (isMobile) setMobileSheetOpen(true) }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium shadow-sm border cursor-pointer hover:shadow-md transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-1 ${pillColors}`}
                    aria-label="Ver horarios de atención"
                  >
                    {statusDot}
                    <span>{statusText}</span>
                    <span className={`overflow-hidden transition-all duration-300 ${
                      showPointer ? 'max-w-4 opacity-100' : 'max-w-0 opacity-0'
                    }`}>
                      <Pointer className={`h-3.5 w-3.5 shrink-0 ${showPointer ? 'animate-[status-tap_0.9s_ease-in-out_0s_2]' : ''}`} aria-hidden="true" />
                    </span>
                  </button>
                </PopoverTrigger>
                {!isMobile && popoverContent('bottom', 'end')}
              </Popover>
            </div>
          )}

          <div className={`flex items-center gap-4 ${open ? 'justify-center md:justify-start' : 'justify-between'}`}>
            <div className={`flex items-center gap-4 ${open ? '' : 'ml-1'}`}>
              {business?.images?.logo && (
                <div className="shrink-0">
                  <Popover>
                    <PopoverTrigger asChild>
                      {/* Foto con dot de estado en esquina inferior derecha */}
                      <button
                        type="button"
                        className="relative focus:outline-none group"
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => { e.stopPropagation(); if (isMobile) setMobileSheetOpen(true) }}
                        aria-label="Ver horarios de atención"
                      >
                        <div className="rounded-full p-0.5 bg-white shadow-sm">
                          <div
                            className={`rounded-full overflow-hidden bg-gray-100 border border-gray-200 transition-all duration-300 ease-in-out ${
                              open ? 'h-20 w-20 sm:h-24 sm:w-24' : 'h-8 w-8'
                            }`}
                          >
                            {(() => {
                              const imageUrl = getBusinessImageUrl(business.images?.logo, business.updated_at)
                              return imageUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={imageUrl} alt={business.name} className="h-full w-full object-cover" />
                              ) : (
                                <div className="h-full w-full bg-linear-to-br from-gray-200 to-gray-300 flex items-center justify-center text-gray-400">
                                  <span className="text-xs font-medium">{business.name.charAt(0).toUpperCase()}</span>
                                </div>
                              )
                            })()}
                          </div>
                        </div>

                        {/* Dot / pill animado en la esquina inferior derecha de la foto */}
                        <span
                          className={`absolute bottom-1 right-2 flex items-center rounded-full transition-all duration-500 cursor-pointer ${
                            showLabel || showPointer
                              ? `gap-1.5 px-2 py-0.5 border-2 border-white shadow-md ${pillColors}`
                              : 'gap-0 p-0 bg-transparent border-0 shadow-none'
                          }`}
                        >
                          {statusDot}
                          <span className={`text-xs font-medium whitespace-nowrap overflow-hidden transition-all duration-500 ${
                            showLabel ? 'max-w-20 opacity-100' : 'max-w-0 opacity-0'
                          }`}>
                            {statusText}
                          </span>
                          <span className={`overflow-hidden transition-all duration-300 ${
                            showPointer ? 'max-w-4 opacity-100' : 'max-w-0 opacity-0'
                          }`}>
                            <Pointer className={`h-3.5 w-3.5 shrink-0 ${showPointer ? 'animate-[status-tap_0.9s_ease-in-out_0s_2]' : ''}`} aria-hidden="true" />
                          </span>
                        </span>
                      </button>
                    </PopoverTrigger>
                    {!isMobile && popoverContent('bottom', 'start')}
                  </Popover>
                </div>
              )}

              <div className={`min-w-0 ${open ? 'text-center md:text-left' : 'text-left'}`}>
                <h1
                  className={`font-semibold text-gray-900 leading-tight -mt-1 transition-all duration-300 ease-in-out ${
                    open ? 'text-2xl sm:text-3xl md:text-4xl' : 'text-sm'
                  }`}
                >
                  {business?.name}
                </h1>
                <h2
                  className={`font-semibold text-primary mt-1 transition-all duration-300 ease-in-out ${
                    open ? 'text-xl sm:text-2xl' : 'text-xs'
                  }`}
                >
                  {form?.name}
                </h2>
              </div>
            </div>

            <div className={open ? '' : 'mr-1'}>
              <button
                aria-expanded={open}
                onClick={(e) => { e.stopPropagation(); setOpen(!open) }}
                className="text-gray-600 hover:text-gray-900 bg-transparent p-1 rounded"
                aria-label={open ? 'Ocultar encabezado' : 'Mostrar encabezado'}
                onMouseDown={(e) => e.stopPropagation()}
              >
                {open ? <ChevronUp size={16} /> : <ChevronDown size={20} />}
              </button>
            </div>
          </div>

          {open && (
            <div className="mt-3 text-sm text-muted-foreground text-left">
              {sanitizedDescription ? (
                <div
                  className="prose prose-sm max-w-none [&_a]:text-primary [&_a]:underline [&_img]:inline-block [&_img]:align-middle"
                  dangerouslySetInnerHTML={{ __html: sanitizedDescription }}
                />
              ) : (
                rawDescription && (
                  <div>
                    {rawDescription.split(/\n\s*\n/).map((para: string, i: number) => (
                      <p key={i} className="mb-2 whitespace-pre-line text-sm text-muted-foreground">
                        {para}
                      </p>
                    ))}
                  </div>
                )
              )}
            </div>
          )}
          {/* Mobile bottom sheet */}
          <Dialog open={mobileSheetOpen} onOpenChange={(open) => setMobileSheetOpen(open)}>
            <DialogContent className="p-0 sm:hidden fixed bottom-0 left-0 right-0 translate-x-0 translate-y-0 top-auto max-w-none rounded-t-2xl shadow-xl overflow-auto max-h-[90vh] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom data-[state=open]:duration-200 data-[state=closed]:duration-150">
                <DialogTitle className="sr-only">Información</DialogTitle>
                {popoverInner()}
              </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  )
}

