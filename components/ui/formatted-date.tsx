'use client'

import { useMemo } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

interface FormattedDateProps {
  date: string | Date
  formatStr?: string
}

/**
 * Componente para formatear fechas de forma segura evitando errores de hidratación
 * @param date - Fecha a formatear (string ISO o Date object)
 * @param formatStr - Formato de fecha usando date-fns (default: 'd MMM yyyy')
 */
export function FormattedDate({ date, formatStr = 'd MMM yyyy' }: FormattedDateProps) {
  const formatted = useMemo(() => {
    try {
      const dateObj = typeof date === 'string' ? new Date(date) : date
      return format(dateObj, formatStr, { locale: es })
    } catch {
      return 'Fecha no disponible'
    }
  }, [date, formatStr])

  return <span suppressHydrationWarning>{formatted}</span>
}
