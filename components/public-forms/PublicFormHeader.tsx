"use client"

import React, { useState, useEffect } from 'react'
import { ChevronUp, ChevronDown, Clock, CalendarDays, Pointer } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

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
  const availableDays: string[] = form?.available_days ?? DAY_ORDER
  const timeSlots: { start: string; end: string }[] = form?.delivery_time_slots ?? []
  const todayKey = getColombiaDay()

  const statusText = effectiveStatus === 'open' ? 'Abierto' : effectiveStatus === 'busy' ? 'Ocupado' : 'Cerrado'

  const dotColor = effectiveStatus === 'open' ? 'bg-green-500' : effectiveStatus === 'busy' ? 'bg-orange-500' : 'bg-red-500'
  const pingColor = effectiveStatus === 'open' ? 'bg-green-400' : effectiveStatus === 'busy' ? 'bg-orange-400' : ''
  const pillColors = effectiveStatus === 'open'
    ? 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100 focus:ring-green-400'
    : effectiveStatus === 'busy'
    ? 'bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100 focus:ring-orange-400'
    : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100 focus:ring-red-400'

  const scheduleRows: { days: string[]; slots: { start: string; end: string }[] }[] = []
  if (autoClose) {
    DAY_ORDER.forEach((day) => {
      if (!availableDays.includes(day)) return
      const last = scheduleRows[scheduleRows.length - 1]
      if (last && JSON.stringify(last.slots) === JSON.stringify(timeSlots)) {
        last.days.push(day)
      } else {
        scheduleRows.push({ days: [day], slots: timeSlots })
      }
    })
  }

  /** Contenido del popover (compartido entre ambas variantes del badge) */
  const popoverContent = (side: 'top' | 'bottom' | 'left' | 'right' = 'bottom', align: 'start' | 'center' | 'end' = 'end') => (
    <PopoverContent
      side={side}
      align={align}
      className="w-72 p-0 shadow-xl border border-gray-100 rounded-2xl overflow-hidden"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className={`px-4 py-3 ${
        effectiveStatus === 'open'
          ? 'bg-linear-to-r from-green-500 to-emerald-600'
          : effectiveStatus === 'busy'
          ? 'bg-linear-to-r from-orange-400 to-amber-500'
          : 'bg-linear-to-r from-red-500 to-rose-600'
      }`}>
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            {effectiveStatus !== 'closed' && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-60" />
            )}
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white" />
          </span>
          <p className="text-white font-semibold text-sm">
            {effectiveStatus === 'open' ? 'Abierto ahora' : effectiveStatus === 'busy' ? 'Temporalmente ocupado' : 'Cerrado ahora'}
          </p>
        </div>
        <p className="text-white/80 text-xs mt-0.5 ml-4">
          {effectiveStatus === 'open'
            ? 'Aceptando pedidos en este momento'
            : effectiveStatus === 'busy'
            ? 'No se aceptan pedidos por el momento'
            : 'No se aceptan pedidos ahora'}
        </p>
      </div>

      <div className="p-4 space-y-4 bg-white">
        {!autoClose ? (
          <div className="flex items-start gap-3 text-sm text-gray-600">
            <Clock className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
            <span>Sin restricción de horario automático. El estado lo controla el negocio manualmente.</span>
          </div>
        ) : (
          <>
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <CalendarDays className="h-3.5 w-3.5 text-gray-400" />
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Días de atención</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {DAY_ORDER.map((day) => {
                  const active = availableDays.includes(day)
                  const isToday = day === todayKey
                  return (
                    <span
                      key={day}
                      className={`text-xs px-2 py-0.5 rounded-full font-medium border transition-colors ${
                        active && isToday
                          ? 'bg-primary text-primary-foreground border-primary'
                          : active
                          ? 'bg-gray-100 text-gray-700 border-gray-200'
                          : 'bg-gray-50 text-gray-300 border-gray-100 line-through'
                      }`}
                    >
                      {DAY_LABELS[day].slice(0, 3)}
                    </span>
                  )
                })}
              </div>
            </div>

            {timeSlots.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <Clock className="h-3.5 w-3.5 text-gray-400" />
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Horarios</span>
                </div>
                <div className="space-y-1.5">
                  {timeSlots.map((slot, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <div className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                      <span className="text-sm text-gray-700 font-medium tabular-nums">
                        {slot.start} – {slot.end}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
        <p className="text-[11px] text-gray-400 pt-1 border-t border-gray-100">
          Horario en zona horaria de Colombia (GMT-5)
        </p>
      </div>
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
          {!business?.image_url && (
            <div className="absolute top-2 sm:top-3 right-3 z-10">
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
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
                {popoverContent('bottom', 'end')}
              </Popover>
            </div>
          )}

          <div className={`flex items-center gap-4 ${open ? 'justify-center md:justify-start' : 'justify-between'}`}>
            <div className={`flex items-center gap-4 ${open ? '' : 'ml-1'}`}>
              {business?.image_url && (
                <div className="shrink-0">
                  <Popover>
                    <PopoverTrigger asChild>
                      {/* Foto con dot de estado en esquina inferior derecha */}
                      <button
                        type="button"
                        className="relative focus:outline-none group"
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => e.stopPropagation()}
                        aria-label="Ver horarios de atención"
                      >
                        <div className="rounded-full p-0.5 bg-white shadow-sm">
                          <div
                            className={`rounded-full overflow-hidden bg-gray-100 border border-gray-200 transition-all duration-300 ease-in-out ${
                              open ? 'h-20 w-20 sm:h-24 sm:w-24' : 'h-8 w-8'
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={business.image_url} alt={business.name} className="h-full w-full object-cover" />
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
                    {popoverContent('bottom', 'start')}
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
        </div>
      </div>
    </div>
  )
}

