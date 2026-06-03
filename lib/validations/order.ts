import { z } from 'zod'

export const orderSchema = z.object({
  delivery_date: z.string().min(1, 'Selecciona una fecha y hora de entrega'),
  delivery_time_slot: z.string().optional(),
  observaciones: z.string().optional(),
  customer_data: z.record(z.string(), z.any()),
  payment_proof_file: z.any().optional().nullable(),
  accepts_terms: z.boolean({
    message: "Debes aceptar la política de tratamiento de datos personales",
  }).refine((val) => val === true, {
    message: "Debes aceptar la política de tratamiento de datos personales",
  }),
})

export type OrderFormData = z.infer<typeof orderSchema>
