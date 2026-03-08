'use client'

import { useState, useEffect, useRef, memo } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ChevronLeft, ChevronRight, X, Loader2 } from 'lucide-react'

interface PromoOverlayProps {
  urls?: string[]
  items?: string[]
}

// Ancho nativo al que Instagram renderiza sus embeds
const INSTAGRAM_NATIVE_WIDTH = 400

// --- COMPONENTE INTERNO ANTI-SKELETON ---
const HtmlSlide = memo(({ item }: { item: string }) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const outerRef = useRef<HTMLDivElement | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [embedHeight, setEmbedHeight] = useState(600)
  const [scale, setScale] = useState(1)

  // Recalcula la escala para que el embed quepa sin scrollbars
  const recalcScale = () => {
    if (!outerRef.current) return
    const availableW = outerRef.current.offsetWidth || window.innerWidth - 32
    const availableH = window.innerHeight * 0.88
    const scaleByW = availableW / INSTAGRAM_NATIVE_WIDTH
    const scaleByH = availableH / embedHeight
    setScale(Math.min(1, scaleByW, scaleByH))
  }

  useEffect(() => {
    recalcScale()
  }, [embedHeight])

  useEffect(() => {
    window.addEventListener('resize', recalcScale)
    return () => window.removeEventListener('resize', recalcScale)
  }, [embedHeight])

  useEffect(() => {
    let isMounted = true
    const container = containerRef.current
    if (!container) return

    // 1. Limpiamos cualquier código residual
    container.innerHTML = ''

    // 2. Retrasamos la inyección 300ms para asegurar que la animación del Dialog terminó.
    const initTimer = setTimeout(() => {
      if (!isMounted) return

      const temp = document.createElement('div')
      temp.innerHTML = item
      const scripts = temp.querySelectorAll('script')
      scripts.forEach((s) => s.remove())

      container.innerHTML = temp.innerHTML

      if (!document.getElementById('instagram-embed-script')) {
        const scriptEl = document.createElement('script')
        scriptEl.id = 'instagram-embed-script'
        scriptEl.src = 'https://www.instagram.com/embed.js'
        scriptEl.async = true
        document.body.appendChild(scriptEl)
      }

      setTimeout(() => {
        try {
          const win: any = window
          if (win.instgrm?.Embeds?.process) {
            win.instgrm.Embeds.process()
          }
        } catch (e) {}
      }, 100)
    }, 300)

    // 3. Escuchamos a Instagram para saber el tamaño real del embed
    const handleInstagramMessage = (e: MessageEvent) => {
      if (e.origin !== 'https://www.instagram.com') return
      try {
        const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data

        // Instagram envía la altura real del iframe en el mensaje RESIZE
        if (data?.type === 'RESIZE' && data?.details?.height) {
          const h = Math.ceil(Number(data.details.height))
          if (h > 100 && isMounted) setEmbedHeight(h)
        }

        if (data?.type === 'MEASURE') {
          setTimeout(() => {
            if (isMounted) {
              setIsLoading(false)
              window.dispatchEvent(new Event('resize'))
              setTimeout(() => window.dispatchEvent(new Event('resize')), 500)
            }
          }, 1000)
        }
      } catch (err) {}
    }
    window.addEventListener('message', handleInstagramMessage)

    // 4. Cortacircuitos absoluto
    const absoluteFallback = setTimeout(() => {
      if (isMounted) {
        setIsLoading(false)
        window.dispatchEvent(new Event('resize'))
      }
    }, 6000)

    return () => {
      isMounted = false
      clearTimeout(initTimer)
      clearTimeout(absoluteFallback)
      window.removeEventListener('message', handleInstagramMessage)
      if (container) container.innerHTML = ''
    }
  }, [item])

  const scaledHeight = Math.ceil(embedHeight * scale)

  return (
    <div
      ref={outerRef}
      className="relative bg-white rounded-lg"
      style={{
        width: '100%',
        // La altura exterior = altura del embed escalado para que no haya scroll vertical
        height: isLoading ? 600 : scaledHeight,
        overflow: 'hidden',
      }}
    >
      {/* Loader */}
      <div
        className={`absolute inset-0 z-20 flex flex-col items-center justify-center bg-white rounded-lg transition-opacity duration-500 ${
          isLoading ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <Loader2 className="h-10 w-10 animate-spin text-gray-800 mb-3" />
        <span className="text-sm font-medium text-gray-600">Cargando las promociones, anuncios y beneficios…</span>
      </div>

      {/*
        Caja interior con ancho nativo de Instagram (400px).
        Se escala con CSS transform para caber en el espacio disponible
        sin que aparezcan scrollbars ni se corte el contenido.
      */}
      <div
        style={{
          width: INSTAGRAM_NATIVE_WIDTH,
          height: embedHeight,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          // overflow visible evita que el iframe quede recortado
          overflow: 'visible',
        }}
      >
        <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      </div>
    </div>
  )
})
HtmlSlide.displayName = 'HtmlSlide'
// --------------------------------


export function PromoOverlay({ urls = [], items }: PromoOverlayProps) {
  const slides = items ?? urls

  const [visible, setVisible] = useState(false)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [dragOffset, setDragOffset] = useState(0)

  const touchStartX = useRef<number | null>(null)
  const isDragging = useRef(false)
  const [wrapperSize, setWrapperSize] = useState<{ width: number; height: number } | null>(null)
  const [isMobile, setIsMobile] = useState<boolean>(false)

  useEffect(() => {
    const item = slides[index]
    if (item && item.trim().startsWith('<')) {
      setWrapperSize(null)
    }
  }, [index, slides])

  useEffect(() => {
    if (slides && slides.length > 0) {
      setIndex(0)
      const timer = window.setTimeout(() => setVisible(true), 1000)
      return () => window.clearTimeout(timer)
    }
    setVisible(false)
  }, [slides])

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768)
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const prev = () => setIndex((i) => (i - 1 + slides.length) % slides.length)
  const next = () => setIndex((i) => (i + 1) % slides.length)

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!slides || slides.length <= 1) return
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

  const shouldShow = visible && slides && slides.length > 0
  if (!shouldShow) return null

  return (
    <Dialog open={visible} onOpenChange={(o) => !o && setVisible(false)}>
      <DialogContent showCloseButton={false} className="p-0 bg-transparent shadow-none border-0 rounded-none">
        <DialogHeader className="sr-only">
          <DialogTitle>Promociones</DialogTitle>
        </DialogHeader>

        <div>
          <div
            onMouseEnter={() => {
              const item = slides[index]
              if (!item?.trim().startsWith('<')) setPaused(true)
            }}
            onMouseLeave={() => {
              const item = slides[index]
              if (!item?.trim().startsWith('<')) setPaused(false)
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            style={{ position: 'relative', width: '100%', display: 'flex', justifyContent: 'center', overflowX: 'hidden', padding: '0 0.5rem', boxSizing: 'border-box' }}
          >
            <div
              className="overflow-hidden"
              style={{
                position: 'relative',
                width: '100%',
                // Limita el ancho a 43vh pero nunca más que el ancho de la ventana
                maxWidth: 'min(43vh, calc(100vw - 2rem))',
                maxHeight: 'calc(100vh - 4rem)',
                height: wrapperSize ? wrapperSize.height : 'auto',
                margin: '0 auto',
                overflowX: 'hidden',
                boxSizing: 'border-box',
              }}
            >
              <div
                className="flex relative"
                style={{
                  transform: `translateX(calc(${ -index * 100 }% + ${dragOffset}px))`,
                  transition: isDragging.current ? 'none' : 'transform 420ms ease',
                }}
              >
                {slides.map((item, i) => {
                  const isHtml = item.trim().startsWith('<')
                  return (
                    <div
                      key={i}
                      className="shrink-0 flex items-center justify-center relative"
                      style={{ width: '100%', flex: '0 0 100%' }}
                    >
                      {isHtml ? (
                        <HtmlSlide item={item} />
                      ) : (
                        <img
                          src={item}
                          alt={`promo-${i + 1}`}
                          onLoad={(e) => { if (i === index) handleImgLoad(e.currentTarget) }}
                          style={{ width: '100%', height: '100%', objectFit: isMobile ? 'cover' : 'contain', display: 'block' }}
                        />
                      )}
                    </div>
                  )
                })}
              </div>
              {/* Botones movidos dentro del contenedor interno para garantizar que queden siempre dentro de sus bordes */}
              <button
                className="absolute top-2 bg-black/40 text-white rounded p-1 z-30"
                onClick={() => setVisible(false)}
                aria-label="Cerrar"
                style={{ right: '0.5rem', backdropFilter: 'blur(4px)' }}
              >
                <X className="h-4 w-4" />
              </button>

              {slides.length > 1 && (
                <>
                  <button
                    className="absolute top-1/2 -translate-y-1/2 h-10 w-10 bg-black/40 text-white hover:bg-black/60 rounded-full flex items-center justify-center z-30"
                    onClick={prev}
                    aria-label="Anterior"
                    style={{ left: '0.5rem' }}
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    className="absolute top-1/2 -translate-y-1/2 h-10 w-10 bg-black/40 text-white hover:bg-black/60 rounded-full flex items-center justify-center z-30"
                    onClick={next}
                    aria-label="Siguiente"
                    style={{ right: '0.5rem' }}
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}