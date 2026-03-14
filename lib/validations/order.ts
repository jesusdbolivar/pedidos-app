import { z } from 'zod'

export const orderSchema = z.object({
  fulfillment_type: z.enum(['delivery', 'pickup', 'takeaway', 'dine_in']).optional(),
  delivery_date: z.string().min(1, 'Selecciona una fecha y hora de entrega'),
  delivery_time_slot: z.string().optional(),
  observaciones: z.string().optional(),
  customer_data: z.record(z.string(), z.any()),
  payment_proof_file: z.any().optional().nullable(),
})

export type OrderFormData = z.infer<typeof orderSchema>
