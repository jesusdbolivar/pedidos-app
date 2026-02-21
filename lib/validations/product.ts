import { z } from 'zod'

export const productSchema = z.object({
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
  description: z.string().optional(),
  price_normal: z.coerce.number().min(0.01, 'El precio debe ser mayor a 0'),
  price_wholesale: z.coerce.number().min(0).optional().nullable(),
  wholesale_min_quantity: z.coerce.number().int().min(1).optional().nullable(),
  wholesale_min_quantity_specific: z.coerce.number().int().min(1).optional().nullable(),
  order_index: z.coerce.number().int().optional().nullable(),
  is_active: z.boolean().default(true),
})

export type ProductFormData = z.infer<typeof productSchema>
