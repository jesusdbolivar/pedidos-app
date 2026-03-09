// PASO 6 — Función utilitaria para contar imágenes en el bucket
// Depende de: lib/supabase/client.ts
// Es importado por: páginas que renderizan CreateBusinessButton

import { createClient } from '@/lib/supabase/client'

/**
 * Cuenta cuántos archivos tiene el usuario en el bucket 'businesses'.
 * Retorna el número total de archivos subidos bajo la carpeta del usuario.
 */
export async function countUserBusinessImages(userId: string): Promise<number> {
  const supabase = createClient()
  const { data, error } = await supabase.storage
    .from('businesses')
    .list(userId, { limit: 1000 })

  if (error || !data) return 0
  return data.length
}
