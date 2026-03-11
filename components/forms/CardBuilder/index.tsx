// PASO 5 (REWRITE) — CardBuilder visual editor matching Untitled-2 prototype
// Depende de: types/database.ts, lib/supabase/client.ts
// Es importado por: app/(dashboard)/dashboard/businesses/[businessId]/forms/[formId]/card-builder/page.tsx

'use client'

import Image from 'next/image'

import { useState, useRef, useEffect } from 'react'
import type { CustomCardTemplate, CardElement, CardElementType, CardTheme, Product } from '@/types/database'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { resolveProductImageUrl } from '@/lib/storage-utils'
import {
  Type,
  Image as ImageIcon,
  DollarSign,
  AlignLeft,
  AlignCenter,
  AlignRight,
  PlusSquare,
  MinusSquare,
  Trash2,
  Monitor,
  MousePointer2,
  Hash,
  Square,
  Palette,
  Layers,
  ChevronUp,
  ChevronDown,
  Link,
  Save,
  ShoppingBag,
  GripVertical,
  Bold,
  Italic,
  Underline,
  Plus,
  X,
  ExternalLink,
  ArrowLeft,
  Maximize,
  Minimize,
  Eye,
} from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'

// ============================================
// CONFIGURACIÓN
// ============================================

const CANVAS_WIDTH = 320
const CANVAS_HEIGHT = 420

const FONTS = [
  { name: 'Predeterminada (Sans)', value: 'ui-sans-serif, system-ui, sans-serif' },
  { name: 'Poppins (Moderna)', value: "'Poppins', sans-serif" },
  { name: 'Montserrat (Elegante)', value: "'Montserrat', sans-serif" },
  { name: 'Playfair (Clásica/Serif)', value: "'Playfair Display', serif" },
  { name: 'Caveat (Manuscrita)', value: "'Caveat', cursive" },
  { name: 'Roboto (Neutra)', value: "'Roboto', sans-serif" },
]

const DEFAULT_ELEMENTS: CardElement[] = [
  { id: '1', type: 'IMAGE', x: 0, y: 0, width: 320, height: 420, content: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&q=80&w=320', bgColor: '#f3f4f6', borderWidth: 0, borderColor: '#000000', borderRadius: 0 },
  { id: '8', type: 'SHAPE', x: 0, y: 220, width: 320, height: 200, bgType: 'gradient', gradientColor1: '#000000', gradientOpacity1: 0, gradientColor2: '#000000', gradientOpacity2: 90, gradientDirection: 'to bottom', borderWidth: 0, borderRadius: 0 },
  { id: '2', type: 'NAME', x: 15, y: 290, width: 290, height: 30, content: 'POLVO DE HADAS ✨', fontSize: 22, color: '#ffffff', fontWeight: 'bold', fontFamily: 'inherit', bgType: 'solid', bgColor: 'transparent', bgOpacity: 0 },
  { id: '3', type: 'DESC', x: 15, y: 325, width: 290, height: 30, content: 'Iluminador corporal Trendy.', fontSize: 13, color: '#e5e7eb', fontFamily: 'inherit', bgType: 'solid', bgColor: 'transparent', bgOpacity: 0 },
  { id: '4', type: 'PRICE', x: 15, y: 360, width: 120, height: 40, content: '$12.000', fontSize: 26, color: '#ffffff', fontWeight: 'bold', fontFamily: 'inherit', bgType: 'solid', bgColor: 'transparent', bgOpacity: 0 },
  { id: '5', type: 'BTN_MINUS', x: 170, y: 360, width: 35, height: 35, content: '-', fontSize: 20, color: '#ffffff', bgType: 'solid', bgColor: 'transparent', bgOpacity: 0, borderWidth: 1, borderColor: '#ffffff', borderRadius: 8 },
  { id: '7', type: 'QUANTITY', x: 210, y: 360, width: 40, height: 35, content: '0', fontSize: 16, color: '#ffffff', bgType: 'solid', bgColor: 'transparent', bgOpacity: 0, borderWidth: 0, borderColor: 'transparent', borderRadius: 8, textAlign: 'center' },
  { id: '6', type: 'BTN_PLUS', x: 255, y: 360, width: 35, height: 35, content: '+', fontSize: 20, color: '#ffffff', bgType: 'solid', bgColor: 'transparent', bgOpacity: 0, borderWidth: 1, borderColor: '#ffffff', borderRadius: 8 },
  { id: '9', type: 'BADGE_AMPLIAR', x: 110, y: 195, width: 100, height: 24, content: '[] Ampliar', fontSize: 10, color: '#ffffff', fontWeight: 'normal', fontFamily: 'inherit', bgType: 'solid', bgColor: '#000000', bgOpacity: 60, borderWidth: 0, borderColor: 'transparent', borderRadius: 12, textAlign: 'center' },
]

const DEFAULT_THEME: CardTheme = {
  bgType: 'solid',
  bgColor: '#ffffff',
  gradientColor1: '#ffffff',
  gradientOpacity1: 100,
  gradientColor2: '#f3f4f6',
  gradientOpacity2: 100,
  gradientDirection: 'to bottom',
  fontFamily: FONTS[0].value,
  cardRadius: 16,
  shadowEnabled: true,
  shadowX: 0,
  shadowY: 10,
  shadowBlur: 20,
  shadowColor: '#000000',
  shadowOpacity: 10,
  cardBorderWidth: 0,
  cardBorderColor: '#e5e7eb',
}

const FALLBACK_PRODUCTS = [
  { id: 'p1', name: 'GLOSS BERRY 🍓', desc: 'Brillo de labios hidratante con sabor a fresa.', price: '$15.000', image: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&q=80&w=320' },
  { id: 'p2', name: 'RUBOR DURAZNO 🍑', desc: 'Rubor en crema de larga duración.', price: '$22.000', image: 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&q=80&w=320' },
  { id: 'p3', name: 'MÁSCARA LASHES 👁️', desc: 'Efecto volumen extremo waterproof.', price: '$18.000', image: 'https://images.unsplash.com/photo-1631214500115-598fc2cb8d2d?auto=format&fit=crop&q=80&w=320' },
  { id: 'p4', name: 'SKINCARE SÉRUM ✨', desc: 'Sérum facial con ácido hialurónico.', price: '$35.000', image: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&q=80&w=320' },
]

function productToStoreFormat(p: Product) {
  return {
    id: p.id,
    name: p.name,
    desc: p.description || '',
    price: `$${(p.price_normal ?? 0).toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
    image: p.image_urls?.[0] ? resolveProductImageUrl(p.image_urls[0]) : '',
  }
}

// ============================================
// UTILIDADES
// ============================================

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
  if (el.bgColor === 'transparent') {
    return { backgroundColor: 'transparent' }
  }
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

// ============================================
// TOGGLE (small UI helper)
// ============================================

function Toggle({ active, children, ...props }: { active: boolean; children: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gray-950 disabled:pointer-events-none disabled:opacity-50 h-9 px-2.5 ${active ? 'bg-gray-100 text-gray-900' : 'bg-transparent text-gray-500'}`}
      {...props}
    >
      {children}
    </button>
  )
}

// ============================================
// DRAGGABLE ELEMENT (pointer events + snapping)
// ============================================

interface DraggableElementProps {
  element: CardElement
  elements: CardElement[]
  selectedIds: string[]
  onSelect: (e: React.PointerEvent | null, id: string) => void
  onChange: (id: string, changes: Partial<CardElement>) => void
  isPreview: boolean
  zIndex: number
  setGuidelines: (g: { type: string; pos: number }[]) => void
  previewQuantity: number
  setPreviewQuantity: React.Dispatch<React.SetStateAction<number>>
  editorProduct?: Product | null
}

function DraggableElement({
  element,
  elements,
  selectedIds,
  onSelect,
  onChange,
  isPreview,
  zIndex,
  setGuidelines,
  previewQuantity,
  setPreviewQuantity,
  editorProduct,
}: DraggableElementProps) {
  const elementRef = useRef<HTMLDivElement>(null)
  const isSelected = selectedIds.includes(element.id)
  const isMultiSelected = selectedIds.length > 1

  const handlePointerDown = (e: React.PointerEvent, action: 'drag' | 'resize', handlePos: string | null = null) => {
    if (isPreview) return
    e.stopPropagation()
    onSelect(e, element.id)

    setTimeout(() => {
      const currentSelected = (e.ctrlKey || e.metaKey)
        ? (selectedIds.includes(element.id) ? selectedIds : [...selectedIds, element.id])
        : (selectedIds.includes(element.id) ? selectedIds : [element.id])

      const startX = e.clientX
      const startY = e.clientY

      const startPositions = currentSelected.map(id => {
        const el = elements.find(el => el.id === id)!
        return { id, x: el.x, y: el.y, w: el.width, h: el.height }
      })

      const primaryStart = startPositions.find(p => p.id === element.id)!

      const onPointerMove = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - startX
        const dy = moveEvent.clientY - startY

        if (action === 'drag') {
          let newX = primaryStart.x + dx
          let newY = primaryStart.y + dy
          const newW = primaryStart.w
          const newH = primaryStart.h

          newX = Math.max(0, Math.min(newX, CANVAS_WIDTH - newW))
          newY = Math.max(0, Math.min(newY, CANVAS_HEIGHT - newH))

          let finalX = newX
          let finalY = newY
          const guides: { type: string; pos: number }[] = []

          if (!isMultiSelected) {
            const SNAP = 8
            const centerX = newX + newW / 2
            const centerY = newY + newH / 2
            const right = newX + newW
            const bottom = newY + newH
            const others = elements.filter(el => !currentSelected.includes(el.id))

            others.forEach(other => {
              const oLeft = other.x, oRight = other.x + other.width, oCenterX = other.x + other.width / 2
              const oTop = other.y, oBottom = other.y + other.height, oCenterY = other.y + other.height / 2

              if (Math.abs(newX - oLeft) < SNAP) { finalX = oLeft; guides.push({ type: 'v', pos: oLeft }) }
              else if (Math.abs(newX - oRight) < SNAP) { finalX = oRight; guides.push({ type: 'v', pos: oRight }) }
              else if (Math.abs(right - oLeft) < SNAP) { finalX = oLeft - newW; guides.push({ type: 'v', pos: oLeft }) }
              else if (Math.abs(right - oRight) < SNAP) { finalX = oRight - newW; guides.push({ type: 'v', pos: oRight }) }
              else if (Math.abs(centerX - oCenterX) < SNAP) { finalX = oCenterX - newW / 2; guides.push({ type: 'v', pos: oCenterX }) }

              if (Math.abs(newY - oTop) < SNAP) { finalY = oTop; guides.push({ type: 'h', pos: oTop }) }
              else if (Math.abs(newY - oBottom) < SNAP) { finalY = oBottom; guides.push({ type: 'h', pos: oBottom }) }
              else if (Math.abs(bottom - oTop) < SNAP) { finalY = oTop - newH; guides.push({ type: 'h', pos: oTop }) }
              else if (Math.abs(bottom - oBottom) < SNAP) { finalY = oBottom - newH; guides.push({ type: 'h', pos: oBottom }) }
              else if (Math.abs(centerY - oCenterY) < SNAP) { finalY = oCenterY - newH / 2; guides.push({ type: 'h', pos: oCenterY }) }
            })

            if (Math.abs(centerX - CANVAS_WIDTH / 2) < SNAP) { finalX = CANVAS_WIDTH / 2 - newW / 2; guides.push({ type: 'v', pos: CANVAS_WIDTH / 2 }) }
            if (Math.abs(centerY - CANVAS_HEIGHT / 2) < SNAP) { finalY = CANVAS_HEIGHT / 2 - newH / 2; guides.push({ type: 'h', pos: CANVAS_HEIGHT / 2 }) }

            finalX = Math.max(0, Math.min(finalX, CANVAS_WIDTH - newW))
            finalY = Math.max(0, Math.min(finalY, CANVAS_HEIGHT - newH))

            const uniqueGuides: { type: string; pos: number }[] = []
            const seen = new Set<string>()
            guides.forEach(g => {
              const key = `${g.type}-${g.pos}`
              if (!seen.has(key)) { seen.add(key); uniqueGuides.push(g) }
            })
            setGuidelines(uniqueGuides)
          }

          const deltaX = finalX - primaryStart.x
          const deltaY = finalY - primaryStart.y

          currentSelected.forEach(id => {
            const start = startPositions.find(p => p.id === id)!
            let targetX = start.x + deltaX
            let targetY = start.y + deltaY
            targetX = Math.max(0, Math.min(targetX, CANVAS_WIDTH - start.w))
            targetY = Math.max(0, Math.min(targetY, CANVAS_HEIGHT - start.h))
            onChange(id, { x: targetX, y: targetY })
          })
        } else if (action === 'resize' && !isMultiSelected) {
          let newX = primaryStart.x, newY = primaryStart.y, newW = primaryStart.w, newH = primaryStart.h

          if (handlePos?.includes('e')) newW = primaryStart.w + dx
          if (handlePos?.includes('s')) newH = primaryStart.h + dy
          if (handlePos?.includes('w')) { newW = primaryStart.w - dx; newX = primaryStart.x + dx }
          if (handlePos?.includes('n')) { newH = primaryStart.h - dy; newY = primaryStart.y + dy }

          if (newW < 20) { newW = 20; if (handlePos?.includes('w')) newX = primaryStart.x + primaryStart.w - 20 }
          if (newH < 20) { newH = 20; if (handlePos?.includes('n')) newY = primaryStart.y + primaryStart.h - 20 }

          if (newX < 0) { newW += newX; newX = 0 }
          if (newY < 0) { newH += newY; newY = 0 }
          if (newX + newW > CANVAS_WIDTH) newW = CANVAS_WIDTH - newX
          if (newY + newH > CANVAS_HEIGHT) newH = CANVAS_HEIGHT - newY

          onChange(element.id, { x: newX, y: newY, width: newW, height: newH })
        }
      }

      const onPointerUp = () => {
        setGuidelines([])
        window.removeEventListener('pointermove', onPointerMove)
        window.removeEventListener('pointerup', onPointerUp)
      }

      window.addEventListener('pointermove', onPointerMove)
      window.addEventListener('pointerup', onPointerUp)
    }, 0)
  }

  const handlePreviewClick = (e: React.MouseEvent) => {
    if (!isPreview) return
    e.stopPropagation()
    if (element.type === 'BTN_PLUS') setPreviewQuantity(q => q + 1)
    if (element.type === 'BTN_MINUS') setPreviewQuantity(q => Math.max(0, q - 1))
  }

  const renderContent = () => {
    const isCenterAligned = ['BTN_PLUS', 'BTN_MINUS', 'QUANTITY'].includes(element.type)
    const bgStyle = getBackgroundStyle(element as unknown as Record<string, unknown>)

    const style: React.CSSProperties = {
      fontSize: `${element.fontSize || 14}px`,
      color: element.color || '#000',
      fontFamily: element.fontFamily === 'inherit' || !element.fontFamily ? 'inherit' : element.fontFamily,
      fontWeight: element.fontWeight || 'normal',
      fontStyle: (element.fontStyle || 'normal') as React.CSSProperties['fontStyle'],
      textDecoration: element.textDecoration || 'none',
      width: '100%',
      height: '100%',
      display: 'flex',
      alignItems: isCenterAligned ? 'center' : 'flex-start',
      justifyContent: isCenterAligned ? 'center' : (element.textAlign === 'center' ? 'center' : element.textAlign === 'right' ? 'flex-end' : 'flex-start'),
      border: `${element.borderWidth || 0}px solid ${element.borderColor || 'transparent'}`,
      borderRadius: `${element.borderRadius || 0}px`,
      overflow: 'hidden',
      lineHeight: '1.2',
      ...bgStyle,
    }

    if (element.type === 'IMAGE' || element.type === 'IMAGE_LINK') {
      const imgSrc = element.type === 'IMAGE' && editorProduct?.image_urls?.[0]
        ? resolveProductImageUrl(editorProduct.image_urls[0])
        : element.content
      
      if (!imgSrc) return null
      
      return (
        <Image
          src={imgSrc}
          alt="img"
          className="w-full h-full object-cover pointer-events-none"
          style={{
            borderRadius: `${element.borderRadius || 0}px`,
            border: `${element.borderWidth || 0}px solid ${element.borderColor || 'transparent'}`,
          }}
          fill
          sizes="100%"
        />
      )
    }

    if (element.type === 'SHAPE') return <div style={style}></div>

    if (element.type === 'BADGE_AMPLIAR') {
      return (
        <div style={{ ...style, alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
          <Maximize size={Math.max(8, (element.fontSize || 10) * 0.9)} />
          <span>Ampliar</span>
        </div>
      )
    }

    const isInteractiveBtn = isPreview && ['BTN_PLUS', 'BTN_MINUS'].includes(element.type)

    if (element.type === 'QUANTITY' && isPreview) {
      return (
        <input
          type="number"
          value={previewQuantity}
          onChange={(e) => {
            const val = parseInt(e.target.value)
            setPreviewQuantity(isNaN(val) ? 0 : val)
          }}
          className="w-full h-full outline-none bg-transparent m-0 p-0"
          style={{ ...style, textAlign: (element.textAlign as React.CSSProperties['textAlign']) || 'center' }}
          min="0"
        />
      )
    }

    return (
      <div
        style={style}
        onClick={handlePreviewClick}
        className={isInteractiveBtn ? 'cursor-pointer hover:bg-black/10 active:bg-black/20 transition-colors' : ''}
      >
        {element.type === 'QUANTITY' && !isPreview ? '0'
          : element.type === 'NAME' && editorProduct ? editorProduct.name
          : element.type === 'DESC' && editorProduct ? (editorProduct.description || '')
          : element.type === 'PRICE' && editorProduct ? `$${(editorProduct.price_normal ?? 0).toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
          : element.content}
      </div>
    )
  }

  const getHandleStyle = (pos: string): React.CSSProperties => {
    const offset = '-5px'
    switch (pos) {
      case 'nw': return { top: offset, left: offset }
      case 'ne': return { top: offset, right: offset }
      case 'sw': return { bottom: offset, left: offset }
      case 'se': return { bottom: offset, right: offset }
      default: return {}
    }
  }

  return (
    <div
      ref={elementRef}
      onPointerDown={(e) => handlePointerDown(e, 'drag')}
      style={{
        position: 'absolute',
        left: `${element.x}px`,
        top: `${element.y}px`,
        width: `${element.width}px`,
        height: `${element.height}px`,
        cursor: isPreview ? 'default' : 'move',
        userSelect: 'none',
        outline: isSelected && !isPreview ? '2px dashed #3b82f6' : 'none',
        zIndex,
      }}
      className={`group ${!isPreview ? 'hover:outline hover:outline-2 hover:outline-blue-300' : ''}`}
    >
      {renderContent()}

      {isSelected && !isPreview && !isMultiSelected && (
        <>
          {(['nw', 'ne', 'sw', 'se'] as const).map((pos) => (
            <div
              key={pos}
              onPointerDown={(e) => handlePointerDown(e, 'resize', pos)}
              style={{
                position: 'absolute',
                width: '10px',
                height: '10px',
                backgroundColor: '#ffffff',
                border: '2px solid #3b82f6',
                borderRadius: '50%',
                ...getHandleStyle(pos),
                cursor: `${pos}-resize`,
                zIndex: 1000,
              }}
            />
          ))}
        </>
      )}
    </div>
  )
}

// ============================================
// STORE PRODUCT CARD (Vista Tienda)
// ============================================

function StoreProductCard({
  product,
  templateElements,
  theme,
}: {
  product: { id: string; name: string; desc: string; price: string; image: string }
  templateElements: CardElement[]
  theme: CardTheme
}) {
  const [quantity, setQuantity] = useState(0)

  return (
    <div
      className="relative hover:-translate-y-1 transition-all duration-300"
      style={{
        width: `${CANVAS_WIDTH}px`,
        height: `${CANVAS_HEIGHT}px`,
        backgroundColor: theme.bgType === 'solid' || !theme.bgType ? theme.bgColor : 'transparent',
        ...(theme.bgType === 'gradient' ? getBackgroundStyle(theme as unknown as Record<string, unknown>) : {}),
        borderRadius: `${theme.cardRadius}px`,
        border: `${theme.cardBorderWidth || 0}px solid ${theme.cardBorderColor || 'transparent'}`,
        boxShadow: getCustomShadow(theme),
        fontFamily: theme.fontFamily,
        overflow: 'hidden',
      }}
    >
      {templateElements.map((el, index) => {
        let finalContent = el.content
        if (el.type === 'NAME') finalContent = product.name
        if (el.type === 'DESC') finalContent = product.desc
        if (el.type === 'PRICE') finalContent = product.price
        if (el.type === 'IMAGE') finalContent = product.image
        if (el.type === 'QUANTITY') finalContent = quantity.toString()
        if (el.type === 'BADGE_AMPLIAR') finalContent = el.content || '[] Ampliar'

        const isCenterAligned = ['BTN_PLUS', 'BTN_MINUS', 'QUANTITY'].includes(el.type)
        const bgStyle = getBackgroundStyle(el as unknown as Record<string, unknown>)
        const zIdx = index + 1
        const isInteractive = ['BTN_PLUS', 'BTN_MINUS'].includes(el.type)

        const style: React.CSSProperties = {
          position: 'absolute',
          left: `${el.x}px`,
          top: `${el.y}px`,
          width: `${el.width}px`,
          height: `${el.height}px`,
          fontSize: `${el.fontSize || 14}px`,
          color: el.color || '#000',
          fontFamily: el.fontFamily === 'inherit' || !el.fontFamily ? 'inherit' : el.fontFamily,
          fontWeight: el.fontWeight || 'normal',
          fontStyle: (el.fontStyle || 'normal') as React.CSSProperties['fontStyle'],
          textDecoration: el.textDecoration || 'none',
          display: 'flex',
          alignItems: isCenterAligned ? 'center' : 'flex-start',
          justifyContent: isCenterAligned ? 'center' : (el.textAlign === 'center' ? 'center' : el.textAlign === 'right' ? 'flex-end' : 'flex-start'),
          border: `${el.borderWidth || 0}px solid ${el.borderColor || 'transparent'}`,
          borderRadius: `${el.borderRadius || 0}px`,
          overflow: 'hidden',
          lineHeight: '1.2',
          zIndex: zIdx,
          userSelect: 'none',
          cursor: isInteractive ? 'pointer' : 'default',
          ...bgStyle,
        }

        const handleAction = () => {
          if (el.type === 'BTN_PLUS') setQuantity(q => q + 1)
          if (el.type === 'BTN_MINUS') setQuantity(q => Math.max(0, q - 1))
        }

        if (el.type === 'IMAGE' || el.type === 'IMAGE_LINK') {
          if (!finalContent) return <div key={el.id} style={{ ...style, backgroundColor: 'transparent', border: 'none' }}></div>
          return (
            <div key={el.id} style={{ ...style, backgroundColor: 'transparent', border: 'none', position: 'relative' }}>
              <Image src={finalContent} alt="img" className="w-full h-full object-cover" style={{ borderRadius: `${el.borderRadius || 0}px`, border: `${el.borderWidth || 0}px solid ${el.borderColor || 'transparent'}` }} fill sizes="100%" />
            </div>
          )
        }

        if (el.type === 'SHAPE') return <div key={el.id} style={{ ...style, pointerEvents: 'none' }}></div>

        if (el.type === 'BADGE_AMPLIAR') {
          return (
            <div key={el.id} style={{ ...style, alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
              <Maximize size={Math.max(8, (el.fontSize || 10) * 0.9)} />
              <span>Ampliar</span>
            </div>
          )
        }

        return (
          <div key={el.id} style={style} onClick={handleAction} className={isInteractive ? 'hover:bg-black/10 active:bg-black/20 transition-colors' : ''}>
            {finalContent}
          </div>
        )
      })}
    </div>
  )
}

// ============================================
// COMPONENTE PRINCIPAL: CardBuilder
// ============================================

interface CardBuilderProps {
  formId: string
  businessId: string
  initialTemplate: CustomCardTemplate | null
}

export function CardBuilder({ formId, businessId, initialTemplate }: CardBuilderProps) {
  const supabase = createClient()

  const [appMode, setAppMode] = useState<'EDITOR' | 'PREVIEW' | 'STORE'>('EDITOR')
  const [elements, setElements] = useState<CardElement[]>(
    initialTemplate?.elements?.length ? initialTemplate.elements : DEFAULT_ELEMENTS
  )
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [isPreview, setIsPreview] = useState(false)
  const [guidelines, setGuidelines] = useState<{ type: string; pos: number }[]>([])
  const [previewQuantity, setPreviewQuantity] = useState(0)
  const [isSaving, setIsSaving] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const [leftTab, setLeftTab] = useState<'ADD' | 'LAYERS' | 'THEME'>('LAYERS')
  const [dragOverId, setDragOverId] = useState<string | null>(null)

  // Real products from the business
  const [realProducts, setRealProducts] = useState<Product[]>([])
  const [selectedProductIdx, setSelectedProductIdx] = useState(0)
  const [loadingProducts, setLoadingProducts] = useState(false)

  useEffect(() => {
    const fetchProducts = async () => {
      setLoadingProducts(true)
      try {
        const res = await fetch(`/api/products?business_id=${businessId}&form_template_id=${formId}&limit=6&page=0`)
        if (res.ok) {
          const data = await res.json()
          if (data.products?.length > 0) setRealProducts(data.products)
        }
      } catch { /* ignore */ }
      setLoadingProducts(false)
    }
    fetchProducts()
  }, [businessId, formId])

  // Products formatted for StoreProductCard
  const storeProducts = realProducts.length > 0
    ? realProducts.map(productToStoreFormat)
    : FALLBACK_PRODUCTS

  // Current product for editor preview image
  const editorProduct = realProducts.length > 0 ? realProducts[selectedProductIdx] || realProducts[0] : null

  const [cardTheme, setCardTheme] = useState<CardTheme>(
    initialTemplate?.theme || { ...DEFAULT_THEME }
  )

  // Custom fonts
  const [customFonts, setCustomFonts] = useState<string[]>(initialTemplate?.customFonts || [])
  const [newFontInput, setNewFontInput] = useState('')

  const ALL_FONTS = [
    ...FONTS,
    ...customFonts.map(font => ({
      name: `${font} (Personalizada)`,
      value: `'${font}', sans-serif`,
    })),
  ]

  const handleAddFont = () => {
    const font = newFontInput.trim()
    if (font && customFonts.length < 3 && !customFonts.includes(font)) {
      setCustomFonts([...customFonts, font])
      setNewFontInput('')
    }
  }

  const handleRemoveFont = (fontToRemove: string) => {
    setCustomFonts(customFonts.filter(f => f !== fontToRemove))
    const fontValue = `'${fontToRemove}', sans-serif`
    if (cardTheme.fontFamily === fontValue) {
      setCardTheme({ ...cardTheme, fontFamily: FONTS[0].value })
    }
    setElements(elements.map(el => el.fontFamily === fontValue ? { ...el, fontFamily: 'inherit' } : el))
  }

  // Keyboard: multi-selection + arrow keys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (selectedIds.length === 0 || isPreview) return
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return

      setElements(prev => {
        const step = e.shiftKey ? 10 : 1
        let changed = false
        let dx = 0, dy = 0

        switch (e.key) {
          case 'ArrowUp': dy = -step; changed = true; break
          case 'ArrowDown': dy = step; changed = true; break
          case 'ArrowLeft': dx = -step; changed = true; break
          case 'ArrowRight': dx = step; changed = true; break
          case 'Delete':
          case 'Backspace':
            if (target.tagName !== 'BODY' && target.tagName !== 'DIV') return prev
            e.preventDefault()
            setSelectedIds([])
            return prev.filter(el => !selectedIds.includes(el.id))
        }

        if (changed) {
          e.preventDefault()
          return prev.map(el => {
            if (selectedIds.includes(el.id)) {
              return {
                ...el,
                x: Math.max(0, Math.min(el.x + dx, CANVAS_WIDTH - el.width)),
                y: Math.max(0, Math.min(el.y + dy, CANVAS_HEIGHT - el.height)),
              }
            }
            return el
          })
        }
        return prev
      })
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [selectedIds, isPreview])

  const handleSelect = (e: React.PointerEvent | null, id: string) => {
    if (e && (e.ctrlKey || e.metaKey)) {
      setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
    } else {
      setSelectedIds([id])
    }
  }

  const getElementCount = (type: CardElementType) => elements.filter(e => e.type === type).length

  const canAddElement = (type: CardElementType) => {
    if (type === 'IMAGE_LINK') return getElementCount('IMAGE_LINK') < 3
    if (type === 'SHAPE') return getElementCount('SHAPE') < 3
    return getElementCount(type) < 1
  }

  const updateElement = (id: string, changes: Partial<CardElement>) => {
    setElements(prev => prev.map(e => e.id === id ? { ...e, ...changes } : e))
  }

  const updateSelectedElements = (changes: Partial<CardElement>) => {
    setElements(prev => prev.map(e => selectedIds.includes(e.id) ? { ...e, ...changes } : e))
  }

  const addElement = (type: CardElementType) => {
    if (!canAddElement(type)) return

    const newId = Date.now().toString()
    const base: Partial<CardElement> = { id: newId, type, x: 20, y: 50, borderWidth: 0, borderColor: '#000000', borderRadius: 0 }

    let specific: Partial<CardElement> = {}
    if (type === 'NAME') specific = { width: 200, height: 30, content: 'Nuevo Nombre', fontSize: 18, color: '#000', fontWeight: 'bold', fontFamily: 'inherit', bgType: 'solid', bgColor: 'transparent', bgOpacity: 0 }
    if (type === 'PRICE') specific = { width: 100, height: 30, content: '$0', fontSize: 20, color: '#000', fontWeight: 'bold', fontFamily: 'inherit', bgType: 'solid', bgColor: 'transparent', bgOpacity: 0 }
    if (type === 'DESC') specific = { width: 200, height: 50, content: 'Descripción...', fontSize: 12, color: '#666', fontFamily: 'inherit', bgType: 'solid', bgColor: 'transparent', bgOpacity: 0 }
    if (type === 'IMAGE') specific = { width: 320, height: 200, content: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&q=80&w=320', bgType: 'solid', bgColor: '#e5e7eb', bgOpacity: 100 }
    if (type === 'IMAGE_LINK') specific = { width: 120, height: 120, content: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&q=80&w=200', bgType: 'solid', bgColor: '#e5e7eb', bgOpacity: 100, borderRadius: 12 }
    if (type === 'BTN_PLUS') specific = { width: 35, height: 35, content: '+', fontSize: 20, color: '#000', bgType: 'solid', bgColor: '#ffffff', bgOpacity: 100, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 8 }
    if (type === 'BTN_MINUS') specific = { width: 35, height: 35, content: '-', fontSize: 20, color: '#000', bgType: 'solid', bgColor: '#ffffff', bgOpacity: 100, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 8 }
    if (type === 'QUANTITY') specific = { width: 40, height: 35, content: '0', fontSize: 16, color: '#000', bgType: 'solid', bgColor: '#ffffff', bgOpacity: 100, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 8, textAlign: 'center' }
    if (type === 'SHAPE') specific = { width: CANVAS_WIDTH, height: 200, x: 0, y: CANVAS_HEIGHT - 200, bgType: 'gradient', gradientColor1: '#000000', gradientOpacity1: 0, gradientColor2: '#000000', gradientOpacity2: 90, gradientDirection: 'to bottom', borderRadius: 0 }
    if (type === 'BADGE_AMPLIAR') specific = { width: 100, height: 24, content: '[] Ampliar', fontSize: 10, color: '#ffffff', fontWeight: 'normal', fontFamily: 'inherit', bgType: 'solid', bgColor: '#000000', bgOpacity: 60, borderWidth: 0, borderColor: 'transparent', borderRadius: 12, textAlign: 'center' }

    const finalProps = { ...base, ...specific } as CardElement
    finalProps.x = Math.max(0, Math.min(finalProps.x, CANVAS_WIDTH - finalProps.width))
    finalProps.y = Math.max(0, Math.min(finalProps.y, CANVAS_HEIGHT - finalProps.height))

    setElements([...elements, finalProps])
    setSelectedIds([newId])
    setIsPreview(false)
  }

  const deleteElements = () => {
    if (selectedIds.length > 0) {
      setElements(elements.filter(e => !selectedIds.includes(e.id)))
      setSelectedIds([])
    }
  }

  const moveLayer = (direction: 'up' | 'down') => {
    if (selectedIds.length !== 1) return
    const selectedIndex = elements.findIndex(e => e.id === selectedIds[0])
    if (selectedIndex === -1) return

    const newElements = [...elements]
    const item = newElements.splice(selectedIndex, 1)[0]

    if (direction === 'up') {
      newElements.splice(Math.min(selectedIndex + 1, newElements.length), 0, item)
    } else {
      newElements.splice(Math.max(selectedIndex - 1, 0), 0, item)
    }
    setElements(newElements)
  }

  const handleDropLayer = (e: React.DragEvent, targetId: string) => {
    e.preventDefault()
    setDragOverId(null)
    const draggedId = e.dataTransfer.getData('text/plain')
    if (draggedId === targetId || !draggedId) return

    const oldIndex = elements.findIndex(el => el.id === draggedId)
    const newIndex = elements.findIndex(el => el.id === targetId)
    if (oldIndex === -1 || newIndex === -1) return

    const newElements = [...elements]
    const [movedItem] = newElements.splice(oldIndex, 1)
    newElements.splice(newIndex, 0, movedItem)
    setElements(newElements)
  }

  const primarySelected = selectedIds.length > 0 ? elements.find(e => e.id === selectedIds[0]) : null
  const isMultiSelection = selectedIds.length > 1

  // Save to Supabase
  const handleSave = async () => {
    setIsSaving(true)
    try {
      const template: CustomCardTemplate = {
        canvas: { width: CANVAS_WIDTH, height: CANVAS_HEIGHT },
        theme: cardTheme,
        elements,
        customFonts,
      }
      const { error } = await supabase
        .from('form_templates')
        .update({ custom_card_template: template as unknown as Record<string, unknown> })
        .eq('id', formId)

      if (error) throw error
      toast.success('Diseño guardado exitosamente')
      setAppMode('STORE')
      setSelectedIds([])
    } catch {
      toast.error('Error al guardar el diseño')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className={`flex flex-col font-sans bg-gray-50 overflow-hidden text-gray-900 ${isFullscreen ? 'fixed inset-0 z-50' : 'h-full'}`}>
      {/* Google Fonts */}
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@400;700&family=Montserrat:ital,wght@0,400;0,700;1,400;1,700&family=Playfair+Display:ital,wght@0,400;0,700;1,400;1,700&family=Poppins:ital,wght@0,400;0,600;0,700;1,400;1,600;1,700&family=Roboto:ital,wght@0,400;0,700;1,400;1,700&display=swap');
        ${customFonts.map(f => `@import url('https://fonts.googleapis.com/css2?family=${f.replace(/ /g, '+')}:ital,wght@0,400;0,600;0,700;1,400;1,600;1,700&display=swap');`).join('\n')}
      ` }} />

      {/* HEADER */}
      <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-6 shadow-sm z-20 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gray-900 rounded-md flex items-center justify-center text-white shadow-sm">
            <Palette size={16} />
          </div>
          <h1 className="font-semibold text-sm tracking-tight text-gray-900">
            {appMode === 'EDITOR' ? 'Plantilla Base' : 'Catálogo Final'}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {appMode === 'EDITOR' && (
            <span className="text-xs text-gray-400 mr-4 hidden sm:inline-flex">Ctrl + Clic para seleccionar múltiples</span>
          )}
          <Button onClick={() => setIsFullscreen(!isFullscreen)} variant="ghost" size="sm" className="gap-1" title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}>
            {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
          </Button>
          {appMode === 'EDITOR' ? (
            <>
              <Button onClick={() => { setAppMode('PREVIEW'); setSelectedIds([]) }} variant="outline" size="sm" className="gap-2">
                <Eye size={14} /> Vista Previa
              </Button>
              <Button onClick={handleSave} size="sm" className="gap-2" disabled={isSaving}>
                <Save size={14} /> {isSaving ? 'Guardando...' : 'Guardar Cambios'}
              </Button>
            </>
          ) : (
            <Button onClick={() => setAppMode('EDITOR')} variant="outline" size="sm" className="gap-2">
              <ArrowLeft size={14} /> Volver a Editar
            </Button>
          )}
        </div>
      </header>

      {appMode === 'STORE' || appMode === 'PREVIEW' ? (
        /* VISTA DE TIENDA / PREVIEW */
        <div className="flex-1 overflow-auto bg-gray-50/50 p-8">
          <div className="max-w-6xl mx-auto">
            <div className="flex items-center gap-2 mb-8 text-gray-900">
              <ShoppingBag size={20} />
              <h2 className="text-xl font-semibold tracking-tight">
                {appMode === 'PREVIEW' ? 'Vista Previa del Catálogo' : 'Catálogo de Productos'}
              </h2>
              {appMode === 'PREVIEW' && (
                <span className="text-xs text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full ml-2">Sin guardar</span>
              )}
            </div>
            {loadingProducts && storeProducts === FALLBACK_PRODUCTS ? (
              <div className="text-center text-gray-400 py-12">Cargando productos...</div>
            ) : (
              <div className="flex flex-wrap gap-8 justify-center items-start">
                {storeProducts.map(product => (
                  <StoreProductCard key={product.id} product={product} templateElements={elements} theme={cardTheme} />
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* VISTA EDITOR */
        <div className="flex-1 flex overflow-hidden">

          {/* PANEL IZQUIERDO */}
          <div className="w-64 bg-white border-r border-gray-200 flex flex-col z-10 shrink-0">
            <div className="flex border-b border-gray-200">
              <button type="button" onClick={() => setLeftTab('ADD')} className={`flex-1 py-3 text-xs font-medium flex flex-col items-center justify-center gap-1.5 transition-colors ${leftTab === 'ADD' ? 'border-b-2 border-gray-900 text-gray-900' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'}`}>
                <PlusSquare size={16} /> Insertar
              </button>
              <button type="button" onClick={() => setLeftTab('LAYERS')} className={`flex-1 py-3 text-xs font-medium flex flex-col items-center justify-center gap-1.5 transition-colors ${leftTab === 'LAYERS' ? 'border-b-2 border-gray-900 text-gray-900' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'}`}>
                <Layers size={16} /> Capas
              </button>
              <button type="button" onClick={() => setLeftTab('THEME')} className={`flex-1 py-3 text-xs font-medium flex flex-col items-center justify-center gap-1.5 transition-colors ${leftTab === 'THEME' ? 'border-b-2 border-gray-900 text-gray-900' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'}`}>
                <Palette size={16} /> Diseño
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto">
              {/* TAB: LAYERS */}
              {leftTab === 'LAYERS' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs uppercase text-gray-500">Orden Visual</Label>
                  </div>
                  <div className="flex flex-col gap-2 pb-10">
                    {[...elements].reverse().map((el) => {
                      const isSelected = selectedIds.includes(el.id)
                      let Icon = Square; let label = el.type as string; let contentStr = el.content ? String(el.content).substring(0, 15) : ''
                      if (el.type === 'IMAGE') { Icon = ImageIcon; label = 'Imagen Fija'; contentStr = 'Fondo/Base' }
                      if (el.type === 'IMAGE_LINK') { Icon = Link; label = 'Imagen Enlace' }
                      if (el.type === 'NAME') { Icon = Type; label = 'Nombre' }
                      if (el.type === 'DESC') { Icon = AlignLeft; label = 'Descripción' }
                      if (el.type === 'PRICE') { Icon = DollarSign; label = 'Precio' }
                      if (el.type === 'SHAPE') { Icon = Square; label = 'Caja/Forma'; contentStr = el.bgType === 'gradient' ? 'Degradado' : 'Sólida' }
                      if (el.type === 'BTN_PLUS' || el.type === 'BTN_MINUS' || el.type === 'QUANTITY') { Icon = Hash; label = 'Botón/Cant' }
                      if (el.type === 'BADGE_AMPLIAR') { Icon = Eye; label = 'Badge Ampliar'; contentStr = '[] Ampliar' }

                      return (
                        <div
                          key={el.id}
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData('text/plain', el.id)}
                          onDragOver={(e) => { e.preventDefault(); setDragOverId(el.id) }}
                          onDragLeave={() => setDragOverId(null)}
                          onDrop={(e) => handleDropLayer(e, el.id)}
                          onClick={(e) => handleSelect(e as unknown as React.PointerEvent, el.id)}
                          className={`flex items-center gap-3 p-2 rounded-md cursor-grab active:cursor-grabbing border transition-colors ${isSelected ? 'bg-gray-100 border-gray-300 shadow-sm' : 'bg-white border-transparent hover:border-gray-200'} ${dragOverId === el.id ? 'border-t-2 border-t-gray-900' : ''}`}
                        >
                          <GripVertical size={14} className="text-gray-400" />
                          <div className={`p-1.5 rounded-md ${isSelected ? 'bg-white text-gray-900 shadow-sm' : 'bg-gray-100 text-gray-500'}`}><Icon size={14} /></div>
                          <div className="flex-1 overflow-hidden pointer-events-none">
                            <div className="text-xs font-semibold text-gray-700 truncate">{label}</div>
                            <div className="text-[10px] text-gray-400 truncate">{contentStr}</div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* TAB: ADD */}
              {leftTab === 'ADD' && (
                <div className="space-y-2">
                  <Button variant="outline" className="w-full justify-start gap-3 h-10 font-normal" onClick={() => addElement('IMAGE')} disabled={!canAddElement('IMAGE')}><ImageIcon size={16} className="text-gray-500" /> Img Principal (1)</Button>
                  <Button variant="outline" className="w-full justify-start gap-3 h-10 font-normal" onClick={() => addElement('IMAGE_LINK')} disabled={!canAddElement('IMAGE_LINK')}><Link size={16} className="text-gray-500" /> Img Enlace (3)</Button>
                  <Button variant="outline" className="w-full justify-start gap-3 h-10 font-normal" onClick={() => addElement('NAME')} disabled={!canAddElement('NAME')}><Type size={16} className="text-gray-500" /> Nombre / Texto (1)</Button>
                  <Button variant="outline" className="w-full justify-start gap-3 h-10 font-normal" onClick={() => addElement('PRICE')} disabled={!canAddElement('PRICE')}><DollarSign size={16} className="text-gray-500" /> Precio (1)</Button>
                  <Button variant="outline" className="w-full justify-start gap-3 h-10 font-normal" onClick={() => addElement('DESC')} disabled={!canAddElement('DESC')}><AlignLeft size={16} className="text-gray-500" /> Descripción (1)</Button>
                  <Button variant="outline" className="w-full justify-start gap-3 h-10 font-normal" onClick={() => addElement('SHAPE')} disabled={!canAddElement('SHAPE')}><Square size={16} className="text-gray-500" /> Caja / Forma (3)</Button>
                  <Button variant="outline" className="w-full justify-start gap-3 h-10 font-normal" onClick={() => addElement('BADGE_AMPLIAR')} disabled={!canAddElement('BADGE_AMPLIAR')}><Eye size={16} className="text-gray-500" /> Badge Ampliar (1)</Button>
                  <div className="flex gap-2">
                    <Button variant="outline" className="flex-1 h-10 font-normal" onClick={() => addElement('BTN_MINUS')} disabled={!canAddElement('BTN_MINUS')}><MinusSquare size={16} className="text-gray-500" /></Button>
                    <Button variant="outline" className="flex-1 h-10 font-normal" onClick={() => addElement('QUANTITY')} disabled={!canAddElement('QUANTITY')}><Hash size={16} className="text-gray-500" /></Button>
                    <Button variant="outline" className="flex-1 h-10 font-normal" onClick={() => addElement('BTN_PLUS')} disabled={!canAddElement('BTN_PLUS')}><PlusSquare size={16} className="text-gray-500" /></Button>
                  </div>
                </div>
              )}

              {/* TAB: THEME */}
              {leftTab === 'THEME' && (
                <div className="space-y-6">
                  {/* Background */}
                  <div className="space-y-3">
                    <Label>Fondo General</Label>
                    <div className="flex bg-gray-100 p-1 rounded-md">
                      <button type="button" onClick={() => setCardTheme({ ...cardTheme, bgType: 'solid' })} className={`flex-1 text-xs py-1.5 rounded-sm font-medium transition-colors ${cardTheme.bgType === 'solid' ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}>Sólido</button>
                      <button type="button" onClick={() => setCardTheme({ ...cardTheme, bgType: 'gradient' })} className={`flex-1 text-xs py-1.5 rounded-sm font-medium transition-colors ${cardTheme.bgType === 'gradient' ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}>Degradado</button>
                    </div>

                    {cardTheme.bgType === 'solid' ? (
                      <div className="flex items-center gap-3">
                        <input type="color" value={cardTheme.bgColor} onChange={(e) => setCardTheme({ ...cardTheme, bgColor: e.target.value })} className="w-9 h-9 rounded-md cursor-pointer border-0 p-0" />
                        <span className="text-sm font-mono text-gray-500">{cardTheme.bgColor.toUpperCase()}</span>
                      </div>
                    ) : (
                      <div className="space-y-3 bg-gray-50 p-3 rounded-md border border-gray-200">
                        <select value={cardTheme.gradientDirection} onChange={(e) => setCardTheme({ ...cardTheme, gradientDirection: e.target.value })} className="flex h-9 w-full rounded-md border border-gray-200 bg-transparent px-3 py-2 text-sm">
                          <option value="to bottom">Hacia Abajo</option>
                          <option value="to top">Hacia Arriba</option>
                          <option value="to right">Hacia la Derecha</option>
                          <option value="to left">Hacia la Izquierda</option>
                        </select>
                        <div className="grid grid-cols-2 gap-3">
                          <div><Label className="text-[10px] mb-1 block">Color 1</Label><input type="color" value={cardTheme.gradientColor1} onChange={(e) => setCardTheme({ ...cardTheme, gradientColor1: e.target.value })} className="w-full h-8 rounded-md cursor-pointer border-0 p-0" /></div>
                          <div><Label className="text-[10px] mb-1 block">Color 2</Label><input type="color" value={cardTheme.gradientColor2} onChange={(e) => setCardTheme({ ...cardTheme, gradientColor2: e.target.value })} className="w-full h-8 rounded-md cursor-pointer border-0 p-0" /></div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Font */}
                  <div className="space-y-3 border-t border-gray-100 pt-4">
                    <Label>Tipografía Base</Label>
                    <select
                      value={cardTheme.fontFamily}
                      onChange={(e) => setCardTheme({ ...cardTheme, fontFamily: e.target.value })}
                      style={{ fontFamily: cardTheme.fontFamily }}
                      className="flex h-9 w-full rounded-md border border-gray-200 bg-transparent px-3 py-2 text-sm"
                    >
                      {ALL_FONTS.map(f => (
                        <option key={f.name} value={f.value} style={{ fontFamily: f.value, fontSize: '14px' }}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Custom Fonts */}
                  <div className="space-y-3 pt-2">
                    <Label className="flex items-center gap-2">
                      Fuentes Personalizadas
                      <span className="text-[10px] bg-gray-100 px-1.5 py-0.5 rounded text-gray-500">{customFonts.length}/3</span>
                    </Label>
                    <p className="text-[11px] text-gray-500 leading-relaxed">
                      Escribe el nombre exacto de la fuente en <a href="https://fonts.google.com" target="_blank" rel="noreferrer" className="text-blue-500 hover:underline inline-flex items-center gap-0.5">Google Fonts <ExternalLink size={10} /></a> (ej. &quot;Oswald&quot;).
                    </p>

                    <div className="space-y-2">
                      {customFonts.map(font => (
                        <div key={font} className="flex items-center justify-between bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-md">
                          <span className="text-xs font-medium truncate" style={{ fontFamily: `'${font}', sans-serif` }}>{font}</span>
                          <button type="button" onClick={() => handleRemoveFont(font)} className="text-gray-400 hover:text-red-500 transition-colors"><X size={14} /></button>
                        </div>
                      ))}

                      {customFonts.length < 3 && (
                        <div className="flex gap-2">
                          <Input
                            value={newFontInput}
                            onChange={e => setNewFontInput(e.target.value)}
                            placeholder="Ej: Space Grotesk"
                            className="text-xs h-8"
                            onKeyDown={e => e.key === 'Enter' && handleAddFont()}
                          />
                          <Button variant="outline" size="sm" onClick={handleAddFont} className="h-8 px-2"><Plus size={14} /></Button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card structure */}
                  <div className="space-y-4 border-t border-gray-100 pt-4">
                    <Label>Estructura de la Tarjeta</Label>
                    <div>
                      <div className="flex justify-between text-xs text-gray-500 mb-2"><span>Redondear Esquinas</span> <span>{cardTheme.cardRadius}px</span></div>
                      <input type="range" min="0" max="40" value={cardTheme.cardRadius} onChange={(e) => setCardTheme({ ...cardTheme, cardRadius: parseInt(e.target.value) })} className="w-full accent-gray-900" />
                    </div>

                    {/* Shadow */}
                    <div className="pt-2">
                      <div className="flex items-center justify-between mb-3">
                        <Label className="text-xs text-gray-900 font-semibold">Sombra (Shadow)</Label>
                        <Toggle active={cardTheme.shadowEnabled} onClick={() => setCardTheme({ ...cardTheme, shadowEnabled: !cardTheme.shadowEnabled })}>
                          {cardTheme.shadowEnabled ? 'Visible' : 'Oculta'}
                        </Toggle>
                      </div>

                      {cardTheme.shadowEnabled && (
                        <div className="space-y-4 bg-gray-50 p-3 rounded-md border border-gray-200">
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <Label className="text-[10px] text-gray-500 mb-1 block">Posición X</Label>
                              <Input type="number" value={cardTheme.shadowX} onChange={(e) => setCardTheme({ ...cardTheme, shadowX: parseInt(e.target.value) || 0 })} />
                            </div>
                            <div>
                              <Label className="text-[10px] text-gray-500 mb-1 block">Posición Y</Label>
                              <Input type="number" value={cardTheme.shadowY} onChange={(e) => setCardTheme({ ...cardTheme, shadowY: parseInt(e.target.value) || 0 })} />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px] text-gray-500 mb-1"><span>Difuminado (Blur)</span> <span>{cardTheme.shadowBlur}px</span></div>
                            <input type="range" min="0" max="50" value={cardTheme.shadowBlur} onChange={(e) => setCardTheme({ ...cardTheme, shadowBlur: parseInt(e.target.value) || 0 })} className="w-full accent-gray-900" />
                          </div>
                          <div className="grid grid-cols-2 gap-3 pt-1">
                            <div>
                              <Label className="text-[10px] text-gray-500 mb-1 block">Color</Label>
                              <input type="color" value={cardTheme.shadowColor} onChange={(e) => setCardTheme({ ...cardTheme, shadowColor: e.target.value })} className="w-full h-8 rounded-md cursor-pointer border-0 p-0" />
                            </div>
                            <div>
                              <div className="flex justify-between text-[10px] text-gray-500 mb-1"><span>Opacidad</span> <span>{cardTheme.shadowOpacity}%</span></div>
                              <input type="range" min="0" max="100" value={cardTheme.shadowOpacity} onChange={(e) => setCardTheme({ ...cardTheme, shadowOpacity: parseInt(e.target.value) || 0 })} className="w-full accent-gray-900 mt-1" />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Border */}
                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <div>
                        <Label className="text-[10px] mb-1 block text-gray-500">Grosor Borde</Label>
                        <Input type="number" min={0} max={20} value={cardTheme.cardBorderWidth} onChange={(e) => setCardTheme({ ...cardTheme, cardBorderWidth: parseInt(e.target.value) || 0 })} />
                      </div>
                      <div>
                        <Label className="text-[10px] mb-1 block text-gray-500">Color Borde</Label>
                        <input type="color" value={cardTheme.cardBorderColor} onChange={(e) => setCardTheme({ ...cardTheme, cardBorderColor: e.target.value })} className="w-full h-9 rounded-md cursor-pointer border-0 p-0" />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ÁREA CENTRAL: Canvas */}
          <div className="flex-1 flex flex-col bg-gray-100/50 relative" onPointerDown={() => !isPreview && setSelectedIds([])}>
            <div className="p-2 flex items-center justify-between border-b border-gray-200 bg-white shadow-sm z-10">
              <div className="flex-1" />
              <Toggle active={isPreview} onClick={() => { setIsPreview(!isPreview); setSelectedIds([]) }}>
                {isPreview ? <Monitor size={14} className="mr-2" /> : <MousePointer2 size={14} className="mr-2" />}
                {isPreview ? 'Modo Interactivo' : 'Modo Edición'}
              </Toggle>
              <div className="flex-1 flex justify-end">
                {realProducts.length > 0 && (
                  <select
                    value={selectedProductIdx}
                    onChange={(e) => setSelectedProductIdx(parseInt(e.target.value))}
                    className="text-xs border border-gray-200 rounded-md px-2 py-1.5 bg-white max-w-[180px] truncate"
                    title="Producto para previsualizar"
                  >
                    {realProducts.map((p, i) => (
                      <option key={p.id} value={i}>{p.name}</option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-auto p-8 flex items-center justify-center">
              <div
                className="relative transition-shadow duration-300 ring-1 ring-gray-200"
                style={{
                  width: `${CANVAS_WIDTH}px`,
                  height: `${CANVAS_HEIGHT}px`,
                  backgroundColor: cardTheme.bgType === 'solid' || !cardTheme.bgType ? cardTheme.bgColor : 'transparent',
                  ...(cardTheme.bgType === 'gradient' ? getBackgroundStyle(cardTheme as unknown as Record<string, unknown>) : {}),
                  borderRadius: `${cardTheme.cardRadius}px`,
                  border: `${cardTheme.cardBorderWidth || 0}px solid ${cardTheme.cardBorderColor || 'transparent'}`,
                  fontFamily: cardTheme.fontFamily,
                  boxShadow: getCustomShadow(cardTheme),
                  overflow: 'hidden',
                }}
              >
                {elements.map((el, index) => (
                  <DraggableElement
                    key={el.id}
                    element={el}
                    elements={elements}
                    selectedIds={selectedIds}
                    onSelect={handleSelect}
                    onChange={updateElement}
                    isPreview={isPreview}
                    zIndex={index + 1}
                    setGuidelines={setGuidelines}
                    previewQuantity={previewQuantity}
                    setPreviewQuantity={setPreviewQuantity}
                    editorProduct={editorProduct}
                  />
                ))}

                {!isPreview && guidelines.map((g, i) => (
                  <div
                    key={`guide-${i}`}
                    style={{
                      position: 'absolute',
                      top: g.type === 'h' ? `${g.pos}px` : 0,
                      left: g.type === 'v' ? `${g.pos}px` : 0,
                      width: g.type === 'h' ? '100%' : '1px',
                      height: g.type === 'v' ? '100%' : '1px',
                      backgroundColor: '#3b82f6',
                      zIndex: 2000,
                      pointerEvents: 'none',
                      opacity: 0.8,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* PANEL DERECHO: Propiedades */}
          <div className={`w-80 bg-white border-l border-gray-200 flex flex-col z-10 shrink-0 transition-transform duration-300 ${isPreview ? 'translate-x-full absolute right-0' : 'translate-x-0 relative'}`}>
            <div className="h-14 border-b border-gray-200 flex items-center px-4">
              <Label className="uppercase text-xs text-gray-500 font-bold tracking-wider">
                {selectedIds.length === 0 ? 'Propiedades' : selectedIds.length === 1 ? 'Propiedades Elemento' : `Editando ${selectedIds.length} Elementos`}
              </Label>
            </div>

            {primarySelected ? (
              <div className="p-5 space-y-6 overflow-y-auto">

                {/* Content / URL */}
                {!isMultiSelection && primarySelected.type !== 'SHAPE' && primarySelected.type !== 'BADGE_AMPLIAR' && (
                  <div className="space-y-2">
                    <Label>{['IMAGE', 'IMAGE_LINK'].includes(primarySelected.type) ? 'URL de la Imagen' : 'Contenido'}</Label>
                    {primarySelected.type === 'DESC' ? (
                      <textarea value={primarySelected.content || ''} onChange={(e) => updateSelectedElements({ content: e.target.value })} className="flex w-full rounded-md border border-gray-200 bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gray-950 min-h-[80px] resize-none" />
                    ) : (
                      <Input type="text" value={primarySelected.content || ''} onChange={(e) => updateSelectedElements({ content: e.target.value })} />
                    )}
                  </div>
                )}

                {/* Layer order */}
                {!isMultiSelection && (
                  <div className="space-y-2">
                    <Label>Orden Visual</Label>
                    <div className="flex gap-2">
                      <Button variant="outline" className="flex-1" disabled={elements.findIndex(e => e.id === primarySelected.id) === 0} onClick={() => moveLayer('down')}><ChevronDown size={14} className="mr-1" /> Atrás</Button>
                      <Button variant="outline" className="flex-1" disabled={elements.findIndex(e => e.id === primarySelected.id) === elements.length - 1} onClick={() => moveLayer('up')}>Adelante <ChevronUp size={14} className="ml-1" /></Button>
                    </div>
                  </div>
                )}

                {/* Typography */}
                {!['IMAGE', 'IMAGE_LINK', 'SHAPE'].includes(primarySelected.type) && (
                  <div className="space-y-4 border-t border-gray-100 pt-4">
                    <Label className="text-xs uppercase text-gray-400">Tipografía</Label>

                    <select
                      value={primarySelected.fontFamily || 'inherit'}
                      onChange={(e) => updateSelectedElements({ fontFamily: e.target.value })}
                      style={{ fontFamily: primarySelected.fontFamily === 'inherit' || !primarySelected.fontFamily ? cardTheme.fontFamily : primarySelected.fontFamily }}
                      className="flex h-9 w-full rounded-md border border-gray-200 bg-transparent px-3 py-2 text-sm"
                    >
                      <option value="inherit" style={{ fontFamily: cardTheme.fontFamily, fontStyle: 'italic' }}>
                        Heredar (Plantilla General)
                      </option>
                      {ALL_FONTS.map(f => (
                        <option key={f.name} value={f.value} style={{ fontFamily: f.value, fontSize: '14px', fontStyle: 'normal' }}>
                          {f.name}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-md p-1">
                      <Toggle active={primarySelected.fontWeight === 'bold'} onClick={() => updateSelectedElements({ fontWeight: primarySelected.fontWeight === 'bold' ? 'normal' : 'bold' })}><Bold size={16} /></Toggle>
                      <Toggle active={primarySelected.fontStyle === 'italic'} onClick={() => updateSelectedElements({ fontStyle: primarySelected.fontStyle === 'italic' ? 'normal' : 'italic' })}><Italic size={16} /></Toggle>
                      <Toggle active={primarySelected.textDecoration === 'underline'} onClick={() => updateSelectedElements({ textDecoration: primarySelected.textDecoration === 'underline' ? 'none' : 'underline' })}><Underline size={16} /></Toggle>
                      <div className="w-px h-5 bg-gray-300 mx-1"></div>
                      <Toggle active={!primarySelected.textAlign || primarySelected.textAlign === 'left'} onClick={() => updateSelectedElements({ textAlign: 'left' })}><AlignLeft size={16} /></Toggle>
                      <Toggle active={primarySelected.textAlign === 'center'} onClick={() => updateSelectedElements({ textAlign: 'center' })}><AlignCenter size={16} /></Toggle>
                      <Toggle active={primarySelected.textAlign === 'right'} onClick={() => updateSelectedElements({ textAlign: 'right' })}><AlignRight size={16} /></Toggle>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <Label className="text-xs text-gray-500">Tamaño</Label>
                          <span className="text-xs text-gray-400">{primarySelected.fontSize || 14}px</span>
                        </div>
                        <input type="range" min="10" max="60" value={primarySelected.fontSize || 14} onChange={(e) => updateSelectedElements({ fontSize: parseInt(e.target.value) })} className="w-full accent-gray-900" />
                      </div>
                      <div>
                        <Label className="text-xs text-gray-500 mb-2 block">Color</Label>
                        <input type="color" value={primarySelected.color || '#000000'} onChange={(e) => updateSelectedElements({ color: e.target.value })} className="w-full h-8 rounded-md cursor-pointer border-0 p-0" />
                      </div>
                    </div>
                  </div>
                )}

                {/* Background */}
                {!['IMAGE', 'IMAGE_LINK'].includes(primarySelected.type) && (
                  <div className="space-y-4 border-t border-gray-100 pt-4">
                    <Label className="text-xs uppercase text-gray-400">Fondo</Label>

                    <div className="flex bg-gray-100 p-1 rounded-md">
                      <button type="button" onClick={() => updateSelectedElements({ bgType: 'solid' })} className={`flex-1 text-xs py-1.5 rounded-sm font-medium transition-colors ${!primarySelected.bgType || primarySelected.bgType === 'solid' ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}>Sólido</button>
                      <button type="button" onClick={() => updateSelectedElements({ bgType: 'gradient' })} className={`flex-1 text-xs py-1.5 rounded-sm font-medium transition-colors ${primarySelected.bgType === 'gradient' ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}>Degradado</button>
                    </div>

                    {(!primarySelected.bgType || primarySelected.bgType === 'solid') ? (
                      <div className="space-y-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
                        <div className="flex items-center gap-3">
                          <input type="color" value={!primarySelected.bgColor || primarySelected.bgColor === 'transparent' ? '#ffffff' : primarySelected.bgColor} onChange={(e) => updateSelectedElements({ bgColor: e.target.value })} className="w-8 h-8 rounded-md cursor-pointer border-0 p-0" />
                          <Button variant="outline" size="sm" onClick={() => updateSelectedElements({ bgColor: 'transparent', bgOpacity: 0 })}>Quitar Fondo</Button>
                        </div>
                        {primarySelected.bgColor !== 'transparent' && (
                          <div>
                            <div className="flex justify-between items-center mb-2">
                              <span className="text-xs text-gray-500">Opacidad</span>
                              <span className="text-xs text-gray-400">{primarySelected.bgOpacity !== undefined ? primarySelected.bgOpacity : 100}%</span>
                            </div>
                            <input type="range" min="0" max="100" value={primarySelected.bgOpacity !== undefined ? primarySelected.bgOpacity : 100} onChange={(e) => updateSelectedElements({ bgOpacity: parseInt(e.target.value) })} className="w-full accent-gray-900" />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
                        <select value={primarySelected.gradientDirection || 'to bottom'} onChange={(e) => updateSelectedElements({ gradientDirection: e.target.value })} className="flex h-9 w-full rounded-md border border-gray-200 bg-transparent px-3 py-2 text-sm">
                          <option value="to bottom">Hacia Abajo</option>
                          <option value="to top">Hacia Arriba</option>
                          <option value="to right">Hacia la Derecha</option>
                          <option value="to left">Hacia la Izquierda</option>
                        </select>
                        <div className="grid grid-cols-2 gap-4 pt-1">
                          <div>
                            <Label className="text-[10px] text-gray-500 mb-1 block">Color 1</Label>
                            <input type="color" value={primarySelected.gradientColor1 || '#000000'} onChange={(e) => updateSelectedElements({ gradientColor1: e.target.value })} className="w-full h-8 rounded-md border-0 p-0 cursor-pointer" />
                            <input type="range" min="0" max="100" value={primarySelected.gradientOpacity1 !== undefined ? primarySelected.gradientOpacity1 : 0} onChange={(e) => updateSelectedElements({ gradientOpacity1: parseInt(e.target.value) })} className="w-full accent-gray-900 mt-2" />
                          </div>
                          <div>
                            <Label className="text-[10px] text-gray-500 mb-1 block">Color 2</Label>
                            <input type="color" value={primarySelected.gradientColor2 || '#000000'} onChange={(e) => updateSelectedElements({ gradientColor2: e.target.value })} className="w-full h-8 rounded-md border-0 p-0 cursor-pointer" />
                            <input type="range" min="0" max="100" value={primarySelected.gradientOpacity2 !== undefined ? primarySelected.gradientOpacity2 : 100} onChange={(e) => updateSelectedElements({ gradientOpacity2: parseInt(e.target.value) })} className="w-full accent-gray-900 mt-2" />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Borders */}
                <div className="space-y-4 border-t border-gray-100 pt-4">
                  <Label className="text-xs uppercase text-gray-400">Bordes y Esquinas</Label>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-xs text-gray-500 mb-1 block">Grosor</Label>
                      <Input type="number" min={0} max={20} value={primarySelected.borderWidth || 0} onChange={(e) => updateSelectedElements({ borderWidth: parseInt(e.target.value) || 0 })} />
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500 mb-1 block">Color</Label>
                      <input type="color" value={primarySelected.borderColor || '#000000'} onChange={(e) => updateSelectedElements({ borderColor: e.target.value })} className="w-full h-9 rounded-md cursor-pointer border-0 p-0" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <Label className="text-xs text-gray-500">Redondear Esquinas</Label>
                      <span className="text-xs text-gray-400">{primarySelected.borderRadius || 0}px</span>
                    </div>
                    <input type="range" min="0" max="100" value={primarySelected.borderRadius || 0} onChange={(e) => updateSelectedElements({ borderRadius: parseInt(e.target.value) })} className="w-full accent-gray-900" />
                  </div>
                </div>

                {/* Delete */}
                <div className="pt-6">
                  <Button variant="destructive" className="w-full gap-2" onClick={deleteElements}>
                    <Trash2 size={16} /> Eliminar {isMultiSelection ? 'Selección' : 'Elemento'}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center text-gray-400 p-6">
                <MousePointer2 size={32} className="mb-4 opacity-30" />
                <p className="text-sm">Selecciona uno o más elementos en la tarjeta para editar sus propiedades.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
