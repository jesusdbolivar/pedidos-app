import { createClient } from '@/lib/supabase/client'

/**
 * Convierte un path relativo del bucket 'products' a una URL pública completa.
 * Si el valor ya es una URL completa (comienza con http), la devuelve tal cual
 * para compatibilidad hacia atrás.
 *
 * Ejemplos:
 *   "user123/1234567890.jpg"  → "https://xxx.supabase.co/storage/v1/object/public/products/user123/1234567890.jpg"
 *   "https://..."             → "https://..." (sin cambios)
 */
export function resolveProductImageUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return ''

  // Si ya es una URL completa, devolverla sin modificar
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
    return pathOrUrl
  }

  // Es un path relativo: construir la URL pública usando el cliente de Supabase
  const supabase = createClient()
  const { data } = supabase.storage
    .from('products')
    .getPublicUrl(pathOrUrl)

  return data.publicUrl
}

/**
 * Extrae solo el path relativo de una URL completa de Supabase Storage.
 * Si ya es un path relativo, lo devuelve sin cambios.
 *
 * Ejemplo:
 *   "https://xxx.supabase.co/storage/v1/object/public/products/user/img.jpg"
 *   → "user/img.jpg"
 *   "https://xxx.supabase.co/storage/v1/object/public/businesses/tenant/logo.jpg"
 *   → "tenant/logo.jpg"
 */
export function extractStoragePath(urlOrPath: string, bucket: string = 'products'): string {
  if (!urlOrPath) return ''

  // Si no es una URL completa, asumir que ya es un path relativo
  if (!urlOrPath.startsWith('http://') && !urlOrPath.startsWith('https://')) {
    return urlOrPath
  }

  // Extraer la parte después de "/<bucket>/"
  const marker = `/storage/v1/object/public/${bucket}/`
  const idx = urlOrPath.indexOf(marker)
  if (idx !== -1) {
    return urlOrPath.slice(idx + marker.length)
  }

  // Fallback: devolver la URL completa si no se puede extraer el path
  return urlOrPath
}

/**
 * Cuenta cuántas imágenes tiene un negocio almacenadas en el bucket 'products',
 * contando los registros en la tabla products con image_urls no nulo para el businessId dado.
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

  let total = 0
  for (const row of data || []) {
    if (Array.isArray(row.image_urls)) {
      // Solo contar entries que son paths relativos (subidos al bucket),
      // no contar URLs externas
      for (const entry of row.image_urls) {
        if (entry && !entry.startsWith('http://') && !entry.startsWith('https://')) {
          total++
        }
      }
    }
  }

  return total
}

/**
 * Obtiene el límite de imágenes al bucket configurado para el negocio del usuario actual.
 * Consulta feature_flags del tenant usando el businessId.
 * Si no encuentra el flag, devuelve el valor por defecto (3).
 */
export async function getProductImageUploadLimit(businessId: string): Promise<number> {
  const supabase = createClient()

  // Obtener el tenant_id del negocio
  const { data: business, error: bizErr } = await supabase
    .from('businesses')
    .select('tenant_id')
    .eq('id', businessId)
    .single()

  if (bizErr || !business?.tenant_id) {
    console.warn('Could not find tenant for business', businessId)
    return 3
  }

  const { data: flags, error: flagErr } = await supabase
    .from('feature_flags')
    .select('max_product_images')
    .eq('tenant_id', business.tenant_id)
    .single()

  if (flagErr || !flags) {
    return 3
  }

  return flags.max_product_images ?? 3
}

/**
 * Obtiene la lista de dominios permitidos para URLs externas de imágenes
 * desde system_settings. Por defecto retorna ["https://image2url.com"].
 */
export async function getAllowedImageDomains(): Promise<string[]> {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', 'allowed_image_domains')
    .single()

  if (error || !data?.value) {
    return ['https://image2url.com'] // Default fallback
  }

  // El valor está almacenado como JSONB que se serializa como string en el cliente
  const value = data.value
  
  if (typeof value === 'string') {
    try {
      return JSON.parse(value)
    } catch {
      return ['https://image2url.com']
    }
  }

  if (Array.isArray(value)) {
    return value
  }

  return ['https://image2url.com']
}

/**
 * Valida si una URL es de uno de los dominios permitidos.
 * Para uso en validación de formularios de producto.
 *
 * Ejemplo:
 *   isValidImageUrl("https://image2url.com/img.jpg") → true
 *   isValidImageUrl("https://example.com/img.jpg") → false (si no está en lista)
 */
export async function isValidImageUrl(urlOrPath: string): Promise<boolean> {
  if (!urlOrPath) return false

  // Si es un path relativo, es válido (subido al bucket)
  if (!urlOrPath.startsWith('http://') && !urlOrPath.startsWith('https://')) {
    return true
  }

  const allowedDomains = await getAllowedImageDomains()
  
  // Verificar si la URL comienza con algún dominio permitido
  for (const domain of allowedDomains) {
    if (urlOrPath.startsWith(domain)) {
      return true
    }
  }

  return false
}
