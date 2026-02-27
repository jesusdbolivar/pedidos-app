'use client'

import { useState, useEffect, useRef } from 'react'

interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  // optional placeholder shown until image is visible
  placeholder?: React.ReactNode
}

export function LazyImage({ src, alt, placeholder = null, ...rest }: LazyImageProps) {
  const [visible, setVisible] = useState(false)
  const imgRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    if (visible || !imgRef.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true)
            observer.disconnect()
          }
        })
      },
      { rootMargin: '100px' }
    )
    observer.observe(imgRef.current)
    return () => observer.disconnect()
  }, [visible])

  if (!visible) {
    return (
      <div ref={imgRef} className="w-full h-full flex items-center justify-center">
        {placeholder}
      </div>
    )
  }

  return <img ref={imgRef} src={src} alt={alt} loading="lazy" {...rest} />
}
