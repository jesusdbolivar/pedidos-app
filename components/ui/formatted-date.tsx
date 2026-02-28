'use client'

import { useMemo } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { toBogotaDate } from '@/lib/fecha'

interface FormattedDateProps {
  date: string | Date
  formatStr?: string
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
      const dateObj = typeof date === 'string' ? new Date(date) : date
      // convertir a hora de Bogotá antes de formatear
      const bogota = toBogotaDate(dateObj)
      return format(bogota, formatStr, { locale: es })
    } catch {
      return 'Fecha no disponible'
    }
  }, [date, formatStr])

  return <span suppressHydrationWarning>{formatted}</span>
}
