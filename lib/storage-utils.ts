import { createClient } from '@/lib/supabase/client'

/**
 * Cuenta cuántas imágenes tiene un negocio en el bucket 'products'.
 * La estructura de carpetas en el bucket es: {userId}/{timestamp}.{ext}
 * Dado que no filtramos por negocio en el bucket directamente, contamos
 * los registros en la tabla products que tienen image_urls no nulo para el businessId dado.
 */
export async function countBusinessProductImages(businessId: string): Promise<number> {
  const supabase = createClient()
  
  const { data, error } = await supabase
    .from('products')
    .select('image_urls')
    .eq('business_id', businessId)
    .not('image_urls', 'is', null)

  if (error) {
    console.error('Error counting product images', error)
    return 0
  }

  // Sumar todas las imágenes de todos los productos del negocio
  let total = 0
  for (const row of data || []) {
    if (Array.isArray(row.image_urls)) {
      total += row.image_urls.length
    }
  }

  return total
}
