'use client'

import Image from 'next/image'
import { CSSProperties } from 'react'

interface LazyImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> {
  src: string
  alt: string
  placeholder?: React.ReactNode
  width?: number
  height?: number
  fill?: boolean
}

export function LazyImage({ src, alt, placeholder = null, width, height, fill = false, ...rest }: LazyImageProps) {
  const containerStyle: CSSProperties | undefined = fill ? {
    width: '100%',
    height: '100%',
    position: 'relative',
  } : {}

  return (
    <div style={containerStyle} className={fill ? 'w-full h-full' : undefined}>
      <Image
        src={src}
        alt={alt}
        {...(fill ? { fill: true, sizes: '100%' } : { width: width || 100, height: height || 100 })}
        loading="lazy"
        {...rest}
      />
      {placeholder && !src && (
        <div className="w-full h-full flex items-center justify-center">
          {placeholder}
        </div>
      )}
    </div>
  )
}
