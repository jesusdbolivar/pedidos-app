'use client'

import { useState, useEffect, ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

interface PublicFormLoaderProps {
  children: ReactNode
}

export function PublicFormLoader({ children }: PublicFormLoaderProps) {
  const [loaded, setLoaded] = useState(
    typeof document !== 'undefined' && document.readyState === 'complete'
  )

  useEffect(() => {
    if (loaded) return

    const handleLoad = () => setLoaded(true)
    window.addEventListener('load', handleLoad)
    return () => window.removeEventListener('load', handleLoad)
  }, [loaded])

  return loaded ? <>{children}</> : (
    <div className="fixed inset-0 flex items-center justify-center bg-white z-50">
      <Loader2 className="h-10 w-10 animate-spin" />
    </div>
  )
}
