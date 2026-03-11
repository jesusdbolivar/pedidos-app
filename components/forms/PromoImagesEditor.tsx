'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { X, Youtube } from 'lucide-react'
import { toast } from 'sonner'
import Link from 'next/link'

interface PromoImagesEditorProps {
  formId?: string
  initialUrls?: string[]
  onChange?: (urls: string[]) => void
}

// Valida que sea un embed de Instagram legítimo
const ALLOWED_INSTAGRAM_HOSTS = new Set(['instagram.com', 'www.instagram.com'])

function isValidInstagramEmbed(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed) return true

  const parser = new DOMParser()
  const doc = parser.parseFromString(trimmed, 'text/html')
  const bodyChildren = Array.from(doc.body.childNodes).filter(
    (n) => !(n.nodeType === Node.TEXT_NODE && n.textContent?.trim() === '')
  )

  let blockquoteCount = 0

  for (const node of bodyChildren) {
    if (node.nodeType !== Node.ELEMENT_NODE) return false
    const el = node as Element

    if (el.tagName === 'BLOCKQUOTE') {
      blockquoteCount++

      // Solo un blockquote permitido
      if (blockquoteCount > 1) return false

      // Debe tener exactamente la clase instagram-media
      if (!el.classList.contains('instagram-media')) return false

      // Validar permalink con hostname exacto
      const permalink = el.getAttribute('data-instgrm-permalink')
      if (!permalink) return false
      try {
        const url = new URL(permalink)
        // FIX 1: hostname exacto, no endsWith
        if (!ALLOWED_INSTAGRAM_HOSTS.has(url.hostname)) return false
        // Solo https
        if (url.protocol !== 'https:') return false
      } catch {
        return false
      }

      // FIX 3: no se permiten event handlers ni javascript: en ningún nodo hijo
      if (containsDangerousContent(el)) return false

    } else if (el.tagName === 'SCRIPT') {
      const src = el.getAttribute('src')

      // No se permite script inline (sin src)
      if (!src) return false

      // FIX 2: parsear la URL del script y validar hostname + path exactos
      try {
        const scriptUrl = new URL(src)
        if (!ALLOWED_INSTAGRAM_HOSTS.has(scriptUrl.hostname)) return false
        if (scriptUrl.pathname !== '/embed.js') return false
        if (scriptUrl.protocol !== 'https:' && scriptUrl.protocol !== 'http:') return false
      } catch {
        return false
      }

      // No se permite contenido inline aunque tenga src
      if (el.textContent?.trim()) return false

    } else {
      // Cualquier otro tag → rechazar
      return false
    }
  }

  return blockquoteCount === 1
}

/** Recorre todo el árbol del elemento buscando vectores de ataque */
function containsDangerousContent(root: Element): boolean {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT)

  let current: Node | null = root
  while (current) {
    const el = current as Element

    // Revisar todos los atributos del nodo
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase()
      const val = attr.value.toLowerCase().trim()

      // Event handlers (on*)
      if (name.startsWith('on')) return true

      // javascript: en cualquier atributo que acepte URLs
      if (['href', 'src', 'action', 'formaction', 'data'].includes(name)) {
        if (val.replace(/\s/g, '').startsWith('javascript:')) return true
        if (val.replace(/\s/g, '').startsWith('data:')) return true
        if (val.replace(/\s/g, '').startsWith('vbscript:')) return true
      }

      // srcdoc en iframes (por si el parser los crea internamente)
      if (name === 'srcdoc') return true
    }

    current = walker.nextNode()
  }

  return false
}

export function PromoImagesEditor({ formId, initialUrls = [], onChange }: PromoImagesEditorProps) {
  const [urls, setUrls] = useState<string[]>(initialUrls.slice(0, 3))
  const [errors, setErrors] = useState<Record<number, string>>({})
  const [isSaving, setIsSaving] = useState(false)

  const validateField = (value: string): string => {
    if (!value.trim()) return ''
    if (!isValidInstagramEmbed(value)) {
      return 'Solo se acepta código embebido de Instagram'
    }
    return ''
  }

  const updateUrl = (index: number, value: string) => {
    setUrls((prev) => {
      const copy = [...prev]
      copy[index] = value
      return copy
    })
    setErrors((prev) => ({ ...prev, [index]: validateField(value) }))
  }

  const addUrl = () => {
    if (urls.length >= 3) return
    setUrls((prev) => [...prev, ''])
  }

  const removeUrl = (index: number) => {
    setUrls((prev) => prev.filter((_, i) => i !== index))
    setErrors((prev) => {
      const copy = { ...prev }
      delete copy[index]
      return copy
    })
  }

  const hasErrors = Object.values(errors).some((e) => e !== '')

  useEffect(() => {
    const valid = urls.filter((u) => u.trim() !== '' && isValidInstagramEmbed(u))
    onChange?.(valid)
  }, [urls, onChange])

  const handleSave = async () => {
    // Validar todos antes de guardar
    const newErrors: Record<number, string> = {}
    urls.forEach((u, i) => {
      const err = validateField(u)
      if (err) newErrors[i] = err
    })

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      toast.error('Corrige los errores antes de guardar')
      return
    }

    setIsSaving(true)
    try {
      const res = await fetch('/api/forms/update-promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ formId, promoUrls: urls.filter((u) => u.trim() !== '') }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al guardar')
      toast.success('Imágenes promocionales actualizadas')
    } catch (err: any) {
      toast.error(err.message || 'Error al guardar')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="mb-6 p-4 border rounded-lg bg-white">
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold mb-2">Contenido promocional</h2>
        <Link href="https://youtu.be/S7xLzbA2hmo?t=829" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
          <Youtube className="h-5 w-5 text-red-600" />
        </Link>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        Hasta 3 publicaciones de Instagram.
      </p>
      <div className="space-y-3">
        {urls.map((url, idx) => (
          <div key={idx} className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Input
                value={url}
                placeholder='<blockquote class="instagram-media" ...'
                onChange={(e) => updateUrl(idx, e.target.value)}
                className={`flex-1 ${errors[idx] ? 'border-red-500 focus-visible:ring-red-500' : ''}`}
              />
              <Button variant="ghost" size="icon" onClick={() => removeUrl(idx)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            {errors[idx] && (
              <p className="text-xs text-red-500 pl-1">{errors[idx]}</p>
            )}
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="outline" size="sm" onClick={addUrl} disabled={urls.length >= 3}>
          Agregar publicación <img src="https://cdn-icons-png.flaticon.com/16/174/174855.png" alt="" />
        </Button>
        {formId ? (
          <Button size="sm" onClick={handleSave} disabled={isSaving || hasErrors}>
            Guardar
          </Button>
        ) : (
          <Button size="sm" variant="outline" disabled>
            Guardar (guarda el formulario primero)
          </Button>
        )}
      </div>
    </div>
  )
}