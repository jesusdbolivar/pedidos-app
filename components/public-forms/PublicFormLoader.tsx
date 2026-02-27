'use client'

import { useState, useEffect, ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

interface PublicFormLoaderProps {
  children: ReactNode
}

export function PublicFormLoader({ children }: PublicFormLoaderProps) {
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (document.readyState === 'complete') {
      setLoaded(true)
      return
    }
    const onLoad = () => setLoaded(true)
    window.addEventListener('load', onLoad)
    return () => window.removeEventListener('load', onLoad)
  }, [])

  if (!loaded) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-white z-50">
        <Loader2 className="h-10 w-10 animate-spin" />
      </div>
    )
  }

  return <>{children}</>
}
