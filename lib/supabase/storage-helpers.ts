// PASO 3 — Helpers para construir URLs públicas desde path relativo
// Depende de: lib/supabase/client.ts
// Es importado por: CreateBusinessButton, EditBusinessDialog, componentes que renderizan imágenes

import { createClient } from '@/lib/supabase/client'

/**
 * Dado un path relativo dentro del bucket 'businesses'
 * (ej: "USER_ID/1234567.jpg"), retorna la URL pública completa.
 * Si el valor recibido ya es una URL completa (empieza con http),
 * lo retorna tal cual (para URLs externas pegadas por el usuario).
 * 
 * Param opcional `version` agrega un query param para evitar caché del navegador
 * cuando la imagen se ha actualizado o eliminado.
 */
export function getBusinessImageUrl(pathOrUrl: string | null | undefined, version?: string): string | null {
  if (!pathOrUrl) return null
  if (pathOrUrl.startsWith('http')) return pathOrUrl // URL externa, retornar tal cual

  const supabase = createClient()
  const { data } = supabase.storage.from('businesses').getPublicUrl(pathOrUrl)
  
  // Agregar parámetro de versión para evitar caché si se proporciona
  if (version) {
    return `${data.publicUrl}?v=${encodeURIComponent(version)}`
  }
  
  return data.publicUrl
}
