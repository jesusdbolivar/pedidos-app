'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export function useUserRole() {
  const [role, setRole] = useState<'tenant' | 'superadmin' | null>(null)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    async function checkRole() {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (!user) {
        
        setRole(null)
        setLoading(false)
        return
      }

      

      // Verificar si es superadmin
      const { data: adminUser, error } = await supabase
        .from('admin_users')
        .select('is_super_admin')
        .eq('user_id', user.id)
        .maybeSingle() // Cambiado de .single() a .maybeSingle() para manejar 0 resultados

      

      if (error) {
        console.error('[useUserRole] Error fetching admin status:', error)
        // Si hay error pero el usuario existe, asumimos que es tenant
        setRole('tenant')
        setLoading(false)
        return
      }

      if (adminUser?.is_super_admin) {
        
        setRole('superadmin')
      } else {
        
        setRole('tenant')
      }
      
      setLoading(false)
    }

    checkRole()
  }, [supabase])

  return { role, loading, isSuperAdmin: role === 'superadmin' }
}
