'use client'

import { useMemo } from 'react'

interface FormattedDateProps {
  date: string | Date
  formatStr?: string
}

const BOGOTA_TZ = 'America/Bogota'

function parseDateInput(value: string | Date): Date {
  if (value instanceof Date) return value

  // Keep calendar-day values stable in Bogota (avoid previous-day shift)
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00-05:00`)
  }

  return new Date(value)
}

function getParts(date: Date, options: Intl.DateTimeFormatOptions) {
  const formatter = new Intl.DateTimeFormat('es-CO', { timeZone: BOGOTA_TZ, ...options })
  const parts = formatter.formatToParts(date)
  const map: Record<string, string> = {}
  for (const part of parts) {
    if (part.type !== 'literal') map[part.type] = part.value
  }
  return map
}

function formatInBogota(date: Date, formatStr: string): string {
  const dmy = getParts(date, { day: '2-digit', month: '2-digit', year: 'numeric' })
  const hms = getParts(date, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
  const dayMonthShort = getParts(date, { day: 'numeric', month: 'short' })
  const dayMonthYearShort = getParts(date, { day: 'numeric', month: 'short', year: 'numeric' })
  const dayMonthYearLong = getParts(date, { day: 'numeric', month: 'long', year: 'numeric' })
  const time12 = getParts(date, { hour: 'numeric', minute: '2-digit', hour12: true })
  const time24 = getParts(date, { hour: '2-digit', minute: '2-digit', hour12: false })

  switch (formatStr) {
    case 'd MMM':
      return `${dayMonthShort.day} ${dayMonthShort.month}`
    case 'h:mm a':
      return `${time12.hour}:${time12.minute} ${time12.dayPeriod || ''}`.trim()
    case 'd MMM, yyyy':
      return `${dayMonthYearShort.day} ${dayMonthYearShort.month}, ${dayMonthYearShort.year}`
    case "d 'de' MMMM, yyyy":
      return `${dayMonthYearLong.day} de ${dayMonthYearLong.month}, ${dayMonthYearLong.year}`
    case 'd MMM, HH:mm':
      return `${dayMonthShort.day} ${dayMonthShort.month}, ${time24.hour}:${time24.minute}`
    case 'd MMM - h:mm a':
      return `${dayMonthShort.day} ${dayMonthShort.month} - ${time12.hour}:${time12.minute} ${time12.dayPeriod || ''}`.trim()
    case 'dd/MM/yyyy HH:mm:ss':
    default:
      return `${dmy.day}/${dmy.month}/${dmy.year} ${hms.hour}:${hms.minute}:${hms.second}`
  }
}

/**
 * Componente para formatear fechas de forma segura evitando errores de hidratación.
 * Convierte los timestamps UTC a la zona horaria de Colombia antes de aplicar
 * cualquier formato. El valor por defecto (si no se especifica formatStr) es
 * `dd/MM/yyyy HH:mm:ss` para mostrar día, mes, año y hora en formato 24h.
 *
 * @param date - Fecha a formatear (string ISO o Date object)
 * @param formatStr - Formato de fecha usando date-fns
 */
export function FormattedDate({ date, formatStr = 'dd/MM/yyyy HH:mm:ss' }: FormattedDateProps) {
  const formatted = useMemo(() => {
    try {
      const dateObj = parseDateInput(date)
      if (Number.isNaN(dateObj.getTime())) return 'Fecha no disponible'
      return formatInBogota(dateObj, formatStr)
    } catch {
      return 'Fecha no disponible'
    }
  }, [date, formatStr])

  return <span suppressHydrationWarning>{formatted}</span>
}
