// PASO 0.2 — Cliente admin con service role key (solo servidor)
// Depende de: @supabase/supabase-js
// Es importado por: API Routes, Server Actions que necesitan bypass RLS

import { createClient } from '@supabase/supabase-js'
import { SignJWT, importJWK } from 'jose'

/**
 * Cliente admin para operaciones de base de datos (PostgREST).
 * Usa la clave sb_secret_* que el API gateway traduce.
 */
export function createServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  )
}

let _authJwt: string | null = null

/**
 * Genera un JWT ES256 firmado con la clave privada de GoTrue.
 * Necesario porque Supabase CLI v2 usa ES256 en GoTrue y la clave
 * sb_secret_* solo funciona a través del API gateway (PostgREST/Storage),
 * no directamente con GoTrue auth admin.
 */
async function getAuthServiceRoleJwt(): Promise<string> {
  if (_authJwt) return _authJwt

  const keysJson = process.env.SUPABASE_AUTH_JWT_KEYS
  if (!keysJson) {
    // Fallback: si no hay JWT keys, usar la clave normal (funciona en producción)
    return process.env.SUPABASE_SERVICE_ROLE_KEY!
  }

  const keys = JSON.parse(keysJson)
  const jwk = { ...keys[0] }
  // jose es estricto: una private key EC solo debe tener "sign", no "verify"
  delete jwk.key_ops
  delete jwk.ext
  const privateKey = await importJWK(jwk, jwk.alg)

  _authJwt = await new SignJWT({ role: 'service_role' })
    .setProtectedHeader({ alg: jwk.alg, typ: 'JWT', kid: jwk.kid })
    .setIssuer('supabase')
    .setIssuedAt()
    .setExpirationTime('10y')
    .sign(privateKey)

  return _authJwt
}

/**
 * Cliente admin para operaciones de auth admin (GoTrue).
 * Genera un JWT ES256 compatible con GoTrue en Supabase CLI v2.
 */
export async function createAuthAdminClient() {
  const jwt = await getAuthServiceRoleJwt()
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    // apikey header: el gateway necesita reconocer la request
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      },
      global: {
        headers: {
          Authorization: `Bearer ${jwt}`,
        }
      }
    }
  )
}
