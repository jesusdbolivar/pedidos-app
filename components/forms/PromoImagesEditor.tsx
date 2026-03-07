'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { X } from 'lucide-react'
import { toast } from 'sonner'

interface PromoImagesEditorProps {
  formId?: string
  initialUrls?: string[]
  onChange?: (urls: string[]) => void
}

export function PromoImagesEditor({ formId, initialUrls = [], onChange }: PromoImagesEditorProps) {
  const [urls, setUrls] = useState<string[]>(initialUrls.slice(0, 3))
  const [isSaving, setIsSaving] = useState(false)

  const updateUrl = (index: number, value: string) => {
    setUrls((prev) => {
      const copy = [...prev]
      copy[index] = value
      onChange?.(copy.filter((u) => u.trim() !== ''))
      return copy
    })
  }

  const addUrl = () => {
    if (urls.length >= 3) return
    setUrls((prev) => {
      const next = [...prev, '']
      onChange?.(next.filter((u) => u.trim() !== ''))
      return next
    })
  }

  const removeUrl = (index: number) => {
    setUrls((prev) => {
      const next = prev.filter((_, i) => i !== index)
      onChange?.(next.filter((u) => u.trim() !== ''))
      return next
    })
  }

  const handleSave = async () => {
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
      <h2 className="text-lg font-semibold mb-2">Imágenes promocionales</h2>
      <p className="text-sm text-muted-foreground mb-4">Hasta 3 URLs. Se mostrarán en el formulario público como un carrusel.</p>
      <div className="space-y-2">
        {urls.map((url, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <Input
              value={url}
              placeholder="https://..."
              onChange={(e) => updateUrl(idx, e.target.value)}
              className="flex-1"
            />
            <Button variant="ghost" size="icon" onClick={() => removeUrl(idx)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <Button variant="outline" size="sm" onClick={addUrl} disabled={urls.length >= 3}>
          Agregar URL
        </Button>
        {formId ? (
          <Button size="sm" onClick={handleSave} disabled={isSaving}>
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