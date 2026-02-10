import { z } from 'zod'

export const orderItemSchema = z.object({
  product_id: z.string().uuid(),
  quantity: z.coerce.number().int().min(1, 'La cantidad debe ser al menos 1'),
  unit_price: z.number(),
})

export const orderSchema = z.object({
  delivery_date: z.string().min(1, 'Selecciona una fecha y hora de entrega'),
  delivery_time_slot: z.string().optional(),
  observaciones: z.string().optional(),
  customer_data: z.record(z.string(), z.any()),
  payment_proof_file: z.any().optional().nullable(),
})

export type OrderItemFormData = z.infer<typeof orderItemSchema>
export type OrderFormData = z.infer<typeof orderSchema>
