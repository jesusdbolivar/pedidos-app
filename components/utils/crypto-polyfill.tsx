'use client'

import { useEffect } from 'react'

/**
 * Polyfill para crypto.randomUUID para navegadores que no lo soportan
 * Necesario para Supabase Auth en navegadores móviles
 */
export function CryptoPolyfill() {
  useEffect(() => {
    // Solo agregar polyfill si no existe crypto.randomUUID
    if (typeof window !== 'undefined' && !crypto.randomUUID) {
      ;(crypto as any).randomUUID = function () {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
          const r = (Math.random() * 16) | 0
          const v = c === 'x' ? r : (r & 0x3) | 0x8
          return v.toString(16)
        })
      }
    }
  }, [])

  return null
}
