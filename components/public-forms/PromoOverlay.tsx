'use client'

import { useState, useEffect, useRef } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

interface PromoOverlayProps {
  urls: string[]
}

export function PromoOverlay({ urls }: PromoOverlayProps) {
  const [visible, setVisible] = useState(false)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [dragOffset, setDragOffset] = useState(0)
  const touchStartX = useRef<number | null>(null)
  const isDragging = useRef(false)
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const [wrapperSize, setWrapperSize] = useState<{ width: number; height: number } | null>(null)
  const [isMobile, setIsMobile] = useState<boolean>(false)

  useEffect(() => {
    if (urls && urls.length > 0) {
      const timer = window.setTimeout(() => {
        setVisible(true)
      }, 1000)
      return () => window.clearTimeout(timer)
    }
  }, [urls])

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768)
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Auto-advance when visible and there is more than one image.
  useEffect(() => {
    if (!visible || !urls || urls.length <= 1) return
    if (paused) return
    const interval = window.setInterval(() => {
      setIndex((i) => (i + 1) % urls.length)
    }, 5000)
    return () => window.clearInterval(interval)
  }, [visible, urls, paused])

  if (!visible || !urls || urls.length === 0) return null

  const prev = () => setIndex((i) => (i - 1 + urls.length) % urls.length)
  const next = () => setIndex((i) => (i + 1) % urls.length)

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!urls || urls.length <= 1) return
    touchStartX.current = e.touches[0].clientX
    isDragging.current = true
    setDragOffset(0)
    setPaused(true)
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging.current || touchStartX.current === null) return
    const currentX = e.touches[0].clientX
    setDragOffset(currentX - touchStartX.current)
  }

  const handleTouchEnd = () => {
    if (!isDragging.current) return
    const threshold = 60
    if (dragOffset > threshold) {
      prev()
    } else if (dragOffset < -threshold) {
      next()
    }
    setDragOffset(0)
    touchStartX.current = null
    isDragging.current = false
    setPaused(false)
  }

  const handleImgLoad = (img: HTMLImageElement | null) => {
    if (!img) return
    const maxW = Math.max(320, Math.min(window.innerWidth - 32, 800))
    const maxH = Math.max(240, Math.min(window.innerHeight - 80, 900))
    const naturalW = img.naturalWidth || img.width
    const naturalH = img.naturalHeight || img.height
    const scale = Math.min(1, maxW / naturalW, maxH / naturalH)
    setWrapperSize({ width: Math.round(naturalW * scale), height: Math.round(naturalH * scale) })
  }

  return (
    <Dialog open={visible} onOpenChange={(o) => !o && setVisible(false)}>
      <DialogContent showCloseButton={false} className="p-0 bg-transparent shadow-none border-0 rounded-none">
        <DialogHeader className="sr-only">
          <DialogTitle>Promociones</DialogTitle>
        </DialogHeader>

        <div className="flex justify-center">
          <div
            className="relative inline-block rounded-lg overflow-hidden shadow-lg"
            style={{ maxWidth: 'calc(100vw - 2rem)', maxHeight: '90vh', background: 'transparent' }}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
              <div
                className="overflow-hidden"
                style={{
                  width: '100%',
                  maxWidth: 'calc(100vw - 2rem)',
                  maxHeight: 'calc(100vh - 4rem)',
                  height: wrapperSize ? wrapperSize.height : 'auto',
                }}
              >
                <div
                  ref={wrapperRef}
                  className="flex relative"
                  style={{
                    transform: `translateX(calc(${ -index * 100 }% + ${dragOffset}px))`,
                    transition: isDragging.current ? 'none' : 'transform 420ms ease',
                  }}
                >
                  {urls.map((u, i) => (
                    <div key={i} className="shrink-0 flex items-center justify-center" style={{ width: '100%', flex: '0 0 100%' }}>
                      <img
                        ref={i === index ? imgRef : null}
                        src={u}
                        alt={`promo-${i + 1}`}
                        onLoad={(e) => { if (i === index) handleImgLoad(e.currentTarget) }}
                        style={{ width: '100%', height: '100%', objectFit: isMobile ? 'cover' : 'contain', display: 'block' }}
                      />
                    </div>
                  ))}
                </div>
              </div>

            <button
              className="absolute top-2 right-2 bg-black/40 text-white rounded p-1 z-20"
              onClick={() => setVisible(false)}
              aria-label="Cerrar"
              style={{ backdropFilter: 'blur(4px)' }}
            >
              <X className="h-4 w-4" />
            </button>

            {urls.length > 1 && (
              <>
                <button
                  className="absolute left-2 top-1/2 -translate-y-1/2 h-10 w-10 bg-black/40 text-white hover:bg-black/60 rounded-full flex items-center justify-center z-20"
                  onClick={prev}
                  aria-label="Anterior"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 bg-black/40 text-white hover:bg-black/60 rounded-full flex items-center justify-center z-20"
                  onClick={next}
                  aria-label="Siguiente"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}