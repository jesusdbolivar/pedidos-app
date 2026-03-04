import type { FormTemplate } from '@/types/database'

type EffectiveStatus = 'open' | 'busy' | 'closed'

/**
 * Get current time in Colombia timezone (America/Bogota, UTC-5)
 */
function getColombiaTime(): Date {
  const nowUTC = new Date()
  // Convert UTC time to Colombia time using Intl API
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
  
  const parts = formatter.formatToParts(nowUTC)
  const getValue = (type: string) => parts.find(p => p.type === type)?.value || '0'
  
  return new Date(
    parseInt(getValue('year')),
    parseInt(getValue('month')) - 1,
    parseInt(getValue('day')),
    parseInt(getValue('hour')),
    parseInt(getValue('minute')),
    parseInt(getValue('second'))
  )
}

/**
 * Evaluate the effective status of a form combining:
 * 1. Manual status set by the owner
 * 2. Auto-close by schedule (delivery_time_slots)
 * 3. Available days of the week
 *
 * Priority rules:
 * - If manual status is 'busy' or 'closed', that wins always.
 * - If manual status is 'open' and auto_close_by_schedule is false, result is 'open'.
 * - If manual status is 'open' and auto_close_by_schedule is true, evaluate day + time.
 */
export function getEffectiveStatus(form: FormTemplate): EffectiveStatus {
  const manualStatus = form.status ?? 'open'

  // Rule 1: manual override always wins for busy/closed
  if (manualStatus === 'busy' || manualStatus === 'closed') {
    return manualStatus
  }

  // Rule 2: auto-close disabled → open
  if (!form.auto_close_by_schedule) {
    return 'open'
  }

  // Rule 3: auto-close enabled — evaluate day and time
  const colombiaTime = getColombiaTime()

  // Sub-condition A: check available day
  const dayNames: string[] = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
  const currentDay = dayNames[colombiaTime.getDay()]
  const availableDays = form.available_days ?? [
    'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  ]

  // Debug logging (can be removed in production)
  if (process.env.NODE_ENV === 'development') {
    console.log(`[Form Status Debug] Form: ${form.name}`)
    console.log(`  Colombia Time: ${colombiaTime.toLocaleString('es-CO', { timeZone: 'America/Bogota' })}`)
    console.log(`  Current Day: ${currentDay}`)
    console.log(`  Available Days: ${availableDays.join(', ')}`)
  }

  if (!availableDays.includes(currentDay)) {
    if (process.env.NODE_ENV === 'development') {
      console.log(`  Result: CLOSED (day not available)`)
    }
    return 'closed'
  }

  // Sub-condition B: check delivery time slots
  const timeSlots = form.delivery_time_slots
  if (!timeSlots || timeSlots.length === 0) {
    // No time slots defined — consider open (no restriction)
    if (process.env.NODE_ENV === 'development') {
      console.log(`  Result: OPEN (no time slots defined)`)
    }
    return 'open'
  }

  const currentMinutes = colombiaTime.getHours() * 60 + colombiaTime.getMinutes()

  if (process.env.NODE_ENV === 'development') {
    console.log(`  Current Time: ${String(colombiaTime.getHours()).padStart(2, '0')}:${String(colombiaTime.getMinutes()).padStart(2, '0')} (${currentMinutes} minutes)`)
    console.log(`  Time Slots:`)
  }

  const isInSlot = timeSlots.some((slot) => {
    const [startH, startM] = slot.start.split(':').map(Number)
    const [endH, endM] = slot.end.split(':').map(Number)
    const startMinutes = startH * 60 + startM
    const endMinutes = endH * 60 + endM === 0 ? 1440 : endH * 60 + endM
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`    ${slot.start} - ${slot.end} (${startMinutes} - ${endMinutes} minutes)`)
    }
    
    return currentMinutes >= startMinutes && currentMinutes <= endMinutes
  })

  if (process.env.NODE_ENV === 'development') {
    console.log(`  Result: ${isInSlot ? 'OPEN' : 'CLOSED'} (${isInSlot ? 'within' : 'outside'} time slot)`)
  }

  return isInSlot ? 'open' : 'closed'
}
