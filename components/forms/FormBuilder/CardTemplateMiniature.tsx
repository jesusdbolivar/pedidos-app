// PASO 3 (REWRITE) — Miniatura del diseño custom en el FormBuilder
// Depende de: types/database.ts (CustomCardTemplate, CardTheme)
// Es importado por: components/forms/FormBuilder/index.tsx

'use client'

import Image from 'next/image'

import { useEffect } from 'react'
import type { CustomCardTemplate, CardTheme, Product } from '@/types/database'
import { resolveProductImageUrl } from '@/lib/storage-utils'

function hexToRgb(hex: string): string {
  if (!hex) return '0, 0, 0'
  if (/^#([A-Fa-f0-9]{3}){1,2}$/.test(hex)) {
    const c = hex.substring(1).split('')
    const expanded = c.length === 3 ? [c[0], c[0], c[1], c[1], c[2], c[2]] : c
    const num = parseInt(expanded.join(''), 16)
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255].join(', ')
  }
  return '0, 0, 0'
}

function getBackgroundStyle(el: Record<string, unknown>): React.CSSProperties {
  if (el.bgType === 'gradient') {
    const rgb1 = hexToRgb((el.gradientColor1 as string) || '#000000')
    const op1 = ((el.gradientOpacity1 as number) ?? 0) / 100
    const rgb2 = hexToRgb((el.gradientColor2 as string) || '#000000')
    const op2 = ((el.gradientOpacity2 as number) ?? 100) / 100
    const dir = (el.gradientDirection as string) || 'to bottom'
    return { backgroundImage: `linear-gradient(${dir}, rgba(${rgb1}, ${op1}), rgba(${rgb2}, ${op2}))` }
  }
  if (el.bgColor === 'transparent') return { backgroundColor: 'transparent' }
  const rgb = hexToRgb((el.bgColor as string) || '#ffffff')
  const op = ((el.bgOpacity as number) ?? 100) / 100
  return { backgroundColor: `rgba(${rgb}, ${op})` }
}

function getCustomShadow(theme: CardTheme): string {
  if (!theme.shadowEnabled) return 'none'
  const rgb = hexToRgb(theme.shadowColor || '#000000')
  const op = (theme.shadowOpacity ?? 10) / 100
  return `${theme.shadowX || 0}px ${theme.shadowY || 0}px ${theme.shadowBlur || 0}px rgba(${rgb}, ${op})`
}

interface CardTemplateMiniatureProps {
  template: CustomCardTemplate
  product?: Product | null
}

const MINIATURE_WIDTH = 220

export function CardTemplateMiniature({ template, product }: CardTemplateMiniatureProps) {
  const { canvas, elements, theme, customFonts } = template
  const scale = MINIATURE_WIDTH / canvas.width

  const productName = product?.name || 'Nombre'
  const productPrice = product ? `$${product.price_normal.toLocaleString('es-CO')}` : '$0'
  const productDesc = product?.description || 'Descripción...'
  const productImage = product?.image_urls?.[0] ? resolveProductImageUrl(product.image_urls[0]) : null

  // Cargar fuentes custom de Google Fonts
  useEffect(() => {
    if (!customFonts || customFonts.length === 0) return
    const id = 'card-miniature-fonts'
    if (document.getElementById(id)) return
    const families = customFonts.map(f => f.replace(/ /g, '+')).join('&family=')
    const link = document.createElement('link')
    link.id = id
    link.rel = 'stylesheet'
    link.href = `https://fonts.googleapis.com/css2?family=${families}&display=swap`
    document.head.appendChild(link)
  }, [customFonts])

  return (
    <div
      className="relative overflow-hidden"
      style={{
        width: `${canvas.width * scale}px`,
        height: `${canvas.height * scale}px`,
        backgroundColor: theme?.bgType === 'solid' || !theme?.bgType ? theme?.bgColor : 'transparent',
        ...(theme?.bgType === 'gradient' ? getBackgroundStyle(theme as unknown as Record<string, unknown>) : {}),
        borderRadius: `${(theme?.cardRadius || 0) * scale}px`,
        border: `${Math.max(1, (theme?.cardBorderWidth || 0) * scale)}px solid ${theme?.cardBorderColor || '#e5e7eb'}`,
        boxShadow: theme ? getCustomShadow(theme) : 'none',
        fontFamily: theme?.fontFamily,
      }}
    >
      {elements.map((el, index) => {
        const bgStyle = getBackgroundStyle(el as unknown as Record<string, unknown>)
        const isCenterAligned = ['BTN_PLUS', 'BTN_MINUS', 'QUANTITY'].includes(el.type)

        if (el.type === 'IMAGE' || el.type === 'IMAGE_LINK') {
          return (
            <div
              key={el.id}
              className="absolute"
              style={{
                left: `${el.x * scale}px`,
                top: `${el.y * scale}px`,
                width: `${el.width * scale}px`,
                height: `${el.height * scale}px`,
                zIndex: index + 1,
                overflow: 'hidden',
                borderRadius: `${(el.borderRadius || 0) * scale}px`,
              }}
            >
              {productImage ? (
                <Image
                  src={productImage}
                  alt={productName}
                  className="w-full h-full object-cover"
                  fill
                  sizes="100%"
                />
              ) : (
                <div className="w-full h-full bg-muted flex items-center justify-center">
                  <span style={{ fontSize: `${8 * scale}px` }} className="text-muted-foreground">IMG</span>
                </div>
              )}
            </div>
          )
        }

        if (el.type === 'SHAPE') {
          return (
            <div
              key={el.id}
              className="absolute"
              style={{
                left: `${el.x * scale}px`,
                top: `${el.y * scale}px`,
                width: `${el.width * scale}px`,
                height: `${el.height * scale}px`,
                zIndex: index + 1,
                borderRadius: `${(el.borderRadius || 0) * scale}px`,
                ...bgStyle,
              }}
            />
          )
        }

        return (
          <div
            key={el.id}
            className="absolute"
            style={{
              left: `${el.x * scale}px`,
              top: `${el.y * scale}px`,
              width: `${el.width * scale}px`,
              height: `${el.height * scale}px`,
              fontSize: el.fontSize ? `${el.fontSize * scale}px` : `${10 * scale}px`,
              fontWeight: el.fontWeight || 'normal',
              color: el.color || '#000',
              fontFamily: el.fontFamily === 'inherit' || !el.fontFamily ? 'inherit' : el.fontFamily,
              display: 'flex',
              alignItems: isCenterAligned ? 'center' : 'flex-start',
              justifyContent: isCenterAligned ? 'center' : (el.textAlign === 'center' ? 'center' : el.textAlign === 'right' ? 'flex-end' : 'flex-start'),
              border: `${Math.max(0, (el.borderWidth || 0) * scale)}px solid ${el.borderColor || 'transparent'}`,
              borderRadius: `${(el.borderRadius || 0) * scale}px`,
              overflow: 'hidden',
              lineHeight: '1.2',
              zIndex: index + 1,
              ...bgStyle,
            }}
          >
            {el.type === 'NAME' && <span className="truncate">{productName}</span>}
            {el.type === 'PRICE' && <span className="truncate">{productPrice}</span>}
            {el.type === 'DESC' && <span className="truncate" style={{ fontSize: el.fontSize ? `${el.fontSize * scale}px` : `${8 * scale}px` }}>{productDesc}</span>}
            {el.type === 'BTN_PLUS' && <span>{el.content || '+'}</span>}
            {el.type === 'BTN_MINUS' && <span>{el.content || '-'}</span>}
            {el.type === 'QUANTITY' && <span>0</span>}
            {el.type === 'BADGE_AMPLIAR' && <span>🔍</span>}
          </div>
        )
      })}
    </div>
  )
}
