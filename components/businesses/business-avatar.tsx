'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Building2 } from 'lucide-react'
import { getBusinessImageUrl } from '@/lib/supabase/storage-helpers'

interface BusinessAvatarProps {
  logoPath?: string | null
  updatedAt?: string
  name: string
  size?: 'sm' | 'md' | 'lg'
}

export function BusinessAvatar({ logoPath, updatedAt, name, size = 'md' }: BusinessAvatarProps) {
  const [imageError, setImageError] = useState(false)

  const imageUrl = getBusinessImageUrl(logoPath, updatedAt)
  
  const sizeClasses = {
    sm: 'h-10 w-10',
    md: 'h-12 w-12',
    lg: 'h-16 w-16',
  }

  const iconSizes = {
    sm: 'h-5 w-5',
    md: 'h-6 w-6',
    lg: 'h-8 w-8',
  }

  return (
    <div className={`${sizeClasses[size]} rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden relative`}>
      {imageUrl && !imageError ? (
        <Image
          src={imageUrl}
          alt={name}
          className="h-full w-full object-cover"
          onError={() => setImageError(true)}
          fill
          sizes={`${size === 'sm' ? '40px' : size === 'md' ? '48px' : '64px'}`}
        />
      ) : (
        <Building2 className={`${iconSizes[size]} text-primary`} />
      )}
    </div>
  )
}
