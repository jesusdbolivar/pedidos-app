'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

interface DonationBannerProps {
  defaultText?: string
}

export function DonationBanner({ defaultText }: DonationBannerProps) {
  const [message, setMessage] = useState<string | null>(null)
  const [visible, setVisible] = useState<boolean | null>(null)
  const [expanded, setExpanded] = useState<boolean>(false)

  useEffect(() => {
    let mounted = true
    fetch('/api/settings/donation')
      .then((r) => r.json())
      .then((data) => {
        if (!mounted) return
        setMessage(data?.value ?? defaultText ?? '')
        setVisible(typeof data?.visible === 'boolean' ? data.visible : true)
      })
      .catch(() => {
        if (mounted) {
          setMessage(defaultText ?? '')
          setVisible(true)
        }
      })

    return () => { mounted = false }
  }, [defaultText])

  useEffect(() => {
    const handler = () => {
      // re-fetch settings when admin updates
      let mounted = true
      fetch('/api/settings/donation')
        .then((r) => r.json())
        .then((data) => {
          if (!mounted) return
          setMessage(data?.value ?? defaultText ?? '')
          setVisible(typeof data?.visible === 'boolean' ? data.visible : true)
        })
        .catch(() => {})

      return () => { mounted = false }
    }

    window.addEventListener('donation:changed', handler)
    return () => window.removeEventListener('donation:changed', handler)
  }, [defaultText])

  useEffect(() => {
    try {
      const saved = localStorage.getItem('donation_banner_expanded')
      setExpanded(saved === 'true')
    } catch (e) {
      setExpanded(false)
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('donation_banner_expanded', expanded ? 'true' : 'false')
    } catch (e) {
      // ignore
    }
  }, [expanded])

  if (visible === false) return null
  if (message === null) return null

  const toggle = () => setExpanded((s) => !s)

  return (
    <div className="sticky top-0 z-10">
      <div
        role="region"
        aria-live="polite"
        className={`bg-yellow-50 border-b border-yellow-200 text-yellow-900 transition-all duration-200 ${expanded ? 'py-3' : 'py-1'}`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-0">
          <div className="flex items-center justify-between gap-3">
            <div className={`flex-1 pr-4 ${expanded ? 'text-sm leading-snug' : 'text-xs truncate'}`}>
              {message}
            </div>

            <div className="flex items-center gap-2">

              <button
                onClick={toggle}
                aria-expanded={expanded}
                className="inline-flex items-center justify-center px-3 py-1 rounded bg-transparent text-yellow-800 text-sm"
              >
                {expanded ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
