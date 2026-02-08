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
      const { data: adminUser } = await supabase
        .from('admin_users')
        .select('is_super_admin')
        .eq('user_id', user.id)
        .single()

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
