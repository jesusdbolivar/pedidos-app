import { z } from 'zod'

export const timeSlotSchema = z.object({
  start: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Formato inválido (HH:mm)'),
  end: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Formato inválido (HH:mm)'),
})

// helper used both in schema and components to ignore HTML tags when counting
export const stripHtml = (html: string) => html.replace(/<[^>]*>/g, '')

export const formTemplateSchema = z.object({
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
  type: z.enum(['normal', 'wholesale']),
  slug: z.string().min(3, 'El slug debe tener al menos 3 caracteres')
    .regex(/^[a-z0-9-]+$/, 'Solo minúsculas, números y guiones'),
  delivery_min_hours: z.coerce.number().int().min(0, 'Mínimo 0 horas'),
  delivery_time_slots: z.array(timeSlotSchema).min(1, 'Agrega al menos un horario'),
  delivery_date_type: z.enum(['date', 'datetime']).default('date'),
  wholesale_min_total_quantity: z.coerce.number().int().min(1).optional().nullable(),
  gdrive_folder_id: z.string().optional().nullable(),
  delivery_price: z.coerce.number().min(0, 'El precio debe ser mayor o igual a 0').default(0),
  show_payment_proof: z.boolean().default(true),
  is_active: z.boolean().default(true),
  default_view_mode: z.enum(['grid', 'list']).default('grid'),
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
