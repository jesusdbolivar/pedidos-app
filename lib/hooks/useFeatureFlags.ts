'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { FeatureFlags } from '@/types/database'

export function useFeatureFlags(tenantId: string | null) {
  const [features, setFeatures] = useState<FeatureFlags | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    if (!tenantId) {
      setLoading(false)
      return
    }

    const fetchFeatureFlags = async () => {
      try {
        const supabase = createClient()
        const { data, error } = await supabase
          .from('feature_flags')
          .select('*')
          .eq('tenant_id', tenantId)
          .single()

        if (error) throw error
        setFeatures(data)
      } catch (_err) {
        setError(_err as Error)
      } finally {
        setLoading(false)
      }
    }

    fetchFeatureFlags()
  }, [tenantId])

  return { features, loading, error }
}

export function useFeature(tenantId: string | null, featureName: keyof FeatureFlags) {
  const { features, loading, error } = useFeatureFlags(tenantId)
  
  return {
    enabled: features?.[featureName] ?? false,
    loading,
    error
  }
}
