"use client"

import React, { createContext, useContext, useEffect, useState } from 'react'
import { createClient as createBrowserClient, type User } from '@supabase/supabase-js'

const SupabaseClient = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type UserContextValue = {
  user: User | null
  setUser: (u: User | null) => void
}

const UserContext = createContext<UserContextValue | undefined>(undefined)

export function UserProvider({ initialUser, children }: { initialUser?: any; children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(initialUser ?? null)

  useEffect(() => {
    // Escuchar cambios de auth en el cliente y actualizar contexto
    const { data } = SupabaseClient.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => {
      try {
        data.subscription.unsubscribe()
      } catch (e) {}
    }
  }, [])

  return <UserContext.Provider value={{ user, setUser }}>{children}</UserContext.Provider>
}

export function useUserContext() {
  const ctx = useContext(UserContext)
  if (!ctx) throw new Error('useUserContext must be used within UserProvider')
  return ctx
}

export default UserProvider
