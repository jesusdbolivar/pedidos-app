import { z } from 'zod'

/** Convierte "HH:mm" a minutos desde medianoche */
function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

/** Convierte "HH:mm" (24h) a formato 12h con AM/PM, ej: "14:30" → "2:30 PM" */
function to12h(time: string): string {
  const [h, m] = time.split(':').map(Number)
  const period = h < 12 ? 'AM' : 'PM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`
}

export const timeSlotSchema = z
  .object({
    start: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Formato inválido (HH:mm)'),
    end: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Formato inválido (HH:mm)'),
  })
  .refine(
    (slot) => toMinutes(slot.end) > toMinutes(slot.start),
    { message: 'La hora de fin debe ser posterior a la de inicio', path: ['end'] }
  )

// helper used both in schema and components to ignore HTML tags when counting
export const stripHtml = (html: string) => html.replace(/<[^>]*>/g, '')

export const formTemplateSchema = z.object({
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
  type: z.enum(['normal', 'wholesale']),
  slug: z.string().min(3, 'El slug debe tener al menos 3 caracteres')
    .regex(/^[a-z0-9-]+$/, 'Solo minúsculas, números y guiones'),
  delivery_min_hours: z.coerce.number().int().min(0, 'Mínimo 0 horas'),

  // Nuevo: horarios por día (hasta 2 franjas por día)
  delivery_time_by_day: z
    .record(z.string(), z.array(timeSlotSchema).max(2))
    .optional()
    .superRefine((record, ctx) => {
      // for each day, validate no overlap between up to 2 slots
      const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
      for (const [day, arr] of Object.entries(record || {})) {
        if (!Array.isArray(arr) || arr.length === 0) continue
        if (arr.length > 1) {
          const [a, b] = arr
          if (a?.start && a?.end && b?.start && b?.end) {
            const aStart = toMin(a.start)
            const aEnd = toMin(a.end)
            const bStart = toMin(b.start)
            const bEnd = toMin(b.end)
            if (aEnd <= aStart) {
              ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'La hora de fin debe ser posterior a la de inicio', path: ['delivery_time_by_day', day, '0', 'end'] })
            }
            if (bEnd <= bStart) {
              ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'La hora de fin debe ser posterior a la de inicio', path: ['delivery_time_by_day', day, '1', 'end'] })
            }
            if (aStart < bEnd && bStart < aEnd) {
              ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Las franjas se solapan', path: ['delivery_time_by_day', day] })
            }
          }
        }
      }
    }),
  delivery_date_type: z.enum(['date', 'datetime']).default('date'),
  wholesale_min_total_quantity: z.coerce.number().int().min(1).optional().nullable(),
  gdrive_folder_id: z.string().optional().nullable(),
  delivery_price: z.coerce.number().min(0, 'El precio debe ser mayor o igual a 0').default(0),
  show_payment_proof: z.boolean().default(true),
  is_active: z.boolean().default(true),
  default_view_mode: z.enum(['grid', 'list', 'custom']).default('grid'),
  whatsapp_message_template: z.string().optional().nullable(),
  status: z.enum(['open', 'busy', 'closed']).default('open'),
  auto_close_by_schedule: z.boolean().default(false),
  description: z.string()
    .optional()
    .nullable()
    .refine((val) => {
      if (!val) return true
      return stripHtml(val).length <= 2000
    }, { message: 'La descripción no puede exceder 2000 caracteres' }),
}).refine((data) => {
  // Requerir al menos un horario por día solo si el cierre automático está activo
  if (!data.auto_close_by_schedule) return true
  const hasByDay = data.delivery_time_by_day && Object.keys(data.delivery_time_by_day).some(k => Array.isArray(data.delivery_time_by_day?.[k]) && data.delivery_time_by_day?.[k].length > 0)
  if (!hasByDay) {
    return false
  }
  return true
}, {
  message: 'Comprueba los días y horarios: configura franjas por día',
  path: ['delivery_time_by_day'],
})

export const formFieldSchema = z.object({
  section_name: z.string().min(1, 'El nombre de la sección es requerido'),
  field_type: z.enum(['text', 'textarea', 'email', 'datetime-local', 'file']),
  field_label: z.string().min(1, 'La etiqueta es requerida'),
  field_name: z.string().min(1, 'El nombre es requerido')
    .regex(/^[a-z_][a-z0-9_]*$/, 'Solo minúsculas, números y guiones bajos'),
  is_required: z.boolean().default(false),
  placeholder: z.string().optional().nullable(),
})

export type FormTemplateFormData = z.infer<typeof formTemplateSchema>
export type FormFieldFormData = z.infer<typeof formFieldSchema>
export type TimeSlotData = z.infer<typeof timeSlotSchema>
