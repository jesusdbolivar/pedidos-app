// utility for handling dates in Colombia timezone (America/Bogota)
// Supabase stores timestamps in UTC; we convert them when displaying.

/**
 * Convierte una fecha UTC (string o Date) a un string en la zona horaria de Colombia
 * con formato por defecto `DD/MM/YYYY HH:mm:ss` en español.
 *
 * Ejemplo de uso:
 *   formatFechaColombia('2025-03-01T15:00:00Z') // "01/03/2025 10:00:00"
 */
export function formatFechaColombia(fecha: string | Date | undefined | null): string {
  if (!fecha) return ''
  try {
    const dateObj = typeof fecha === 'string' ? new Date(fecha) : fecha
    return dateObj.toLocaleString('es-CO', {
      timeZone: 'America/Bogota',
      hour12: false,
    })
  } catch {
    return ''
  }
}

/**
 * Devuelve un objeto Date corregido a la hora local de Bogotá.
 *
 * Esto es útil cuando queremos seguir usando librerías de formateo
 * (como date-fns) pero necesitamos primero ajustar la fecha.
 *
 * Nota: la solución utiliza el "truco" de construir un Date a partir
 * de la representación en cadena en la zona horaria deseada.
 */
export function toBogotaDate(fecha: string | Date | undefined | null): Date {
  if (!fecha) return new Date('')
  if (typeof fecha === 'string') {
    // If input is a date-only string (YYYY-MM-DD), treat it as a local
    // calendar day in Bogota to avoid shifting to the previous day.
    if (/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      return new Date(`${fecha}T00:00:00-05:00`)
    }
  }

  const dateObj = typeof fecha === 'string' ? new Date(fecha) : fecha
  const bogotaStr = dateObj.toLocaleString('en-US', { timeZone: 'America/Bogota' })
  return new Date(bogotaStr)
}

/**
 * Devuelve una cadena `YYYY-MM-DD` correspondiente a la fecha dada en la
 * zona horaria de Bogotá. Ideal para poblar inputs de tipo date o generar
 * parámetros para la API que deben respetar el día local.
 */
export function formatDateInput(fecha: Date | string | undefined | null): string {
  if (!fecha) return ''
  const dateObj = typeof fecha === 'string' ? new Date(fecha) : fecha
  return dateObj.toLocaleDateString('en-CA', { timeZone: 'America/Bogota' })
}

/**
 * Convierte una cadena `YYYY-MM-DD` (suponiendo que representa una fecha en
 * la zona horaria de Bogotá) en un objeto Date con la hora equivalente en UTC
 * al inicio del día local.  Por ejemplo, "2026-02-27" ->
 * 2026-02-27T05:00:00.000Z.
 */
export function parseDateInputBogota(fechaStr: string | null | undefined): Date | null {
  if (!fechaStr) return null
  // Bogotá siempre es UTC-5 (sin DST), así que podemos añadir explícitamente el offset
  return new Date(`${fechaStr}T00:00:00-05:00`)
}
