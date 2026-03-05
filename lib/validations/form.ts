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
  delivery_time_slots: z
    .array(timeSlotSchema)
    .min(1, 'Agrega al menos un horario')
    .superRefine((slots, ctx) => {
      // Solo validar solapamientos si todos los slots tienen formato válido
      const valid = slots.filter(
        (s) => /^\d{2}:\d{2}$/.test(s.start) && /^\d{2}:\d{2}$/.test(s.end) && toMinutes(s.end) > toMinutes(s.start)
      )
      if (valid.length < 2) return

      const sorted = valid
        .map((s, originalIdx) => ({ ...s, originalIdx: slots.indexOf(s) }))
        .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))

      for (let j = 1; j < sorted.length; j++) {
        const prev = sorted[j - 1]
        const curr = sorted[j]
        if (toMinutes(curr.start) < toMinutes(prev.end)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Se solapa con el bloque ${to12h(prev.start)}–${to12h(prev.end)}`,
            path: [curr.originalIdx, 'start'],
          })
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
  available_days: z.array(z.string()).default(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']),
  description: z.string()
    .optional()
    .nullable()
    .refine((val) => {
      if (!val) return true
      return stripHtml(val).length <= 2000
    }, { message: 'La descripción no puede exceder 2000 caracteres' }),
}).refine((data) => {
  if (data.auto_close_by_schedule && data.available_days.length === 0) {
    return false
  }
  return true
}, {
  message: 'Debes seleccionar al menos un día disponible',
  path: ['available_days'],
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
