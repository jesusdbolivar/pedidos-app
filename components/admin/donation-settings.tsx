'use client'

import { useEffect, useState } from 'react'

export default function DonationSettings() {
  const [value, setValue] = useState('')
  const [visible, setVisible] = useState(true)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let mounted = true
    fetch('/api/settings/donation')
      .then((r) => r.json())
      .then((data) => {
        if (!mounted) return
        setValue(data?.value ?? '')
        setVisible(typeof data?.visible === 'boolean' ? data.visible : true)
      })
      .catch(() => {})
      .finally(() => { if (mounted) setLoading(false) })

    return () => { mounted = false }
  }, [])

  async function save() {
    setSaving(true)
    try {
      const res = await fetch('/api/settings/donation', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value, visible }),
      })
      if (!res.ok) throw new Error('failed')
      // notify other windows/components to refresh
      try { window.dispatchEvent(new Event('donation:changed')) } catch {}
      alert('Guardado')
    } catch (_err) {
      console.error(err)
      alert('Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3 p-4 border rounded bg-background">
      <h3 className="text-lg font-medium">Banner de Donación</h3>
      {loading ? (
        <div>Cargando...</div>
      ) : (
        <>
          <label className="block text-sm font-medium">Mensaje</label>
          <textarea
            value={value}
            onChange={(_e) => setValue(e.target.value)}
            className="w-full border rounded p-2 text-sm sm:text-base"
            rows={3}
          />

          <label className="flex items-center gap-2 mt-2">
            <input
              type="checkbox"
              checked={visible}
              onChange={(_e) => setVisible(e.target.checked)}
              className="w-4 h-4"
            />
            <span className="text-sm">Mostrar banner</span>
          </label>

          <div className="pt-2">
            <button className="px-4 py-2 bg-primary text-white rounded text-sm" onClick={save} disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
