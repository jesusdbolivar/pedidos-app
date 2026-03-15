'use client'

// PASO 6 — Flujo de orden rápida en módulo de órdenes
// Depende de: components/public-forms/ContactInfoSection.tsx
// Es importado por: components/orders/orders-list.tsx

import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ProductSelection } from '@/components/public-forms/ProductSelection'
import { ContactInfoSection } from '@/components/public-forms/ContactInfoSection'
import { createClient } from '@/lib/supabase/client'
import type { FormTemplate, Product } from '@/types/database'

type QuickOrderDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  businessId: string
  forms: { id: string; name: string }[]
  prefetchedForms?: FormTemplate[]
  onOrderCreated: () => void
}

type ContactCompletePayload = {
  nombre: string
  whatsapp: string
  direccion: string
  requiere_domicilio: boolean
  fulfillment_type: 'delivery' | 'pickup' | 'takeaway' | 'dine_in'
  delivery_date: string
  delivery_time_slot: string
}

type FormValues = {
  customer_data: Record<string, any>
  observaciones?: string
}

type UploadResult = {
  publicUrl: string
}

function nowInputDate(): string {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function nowInputDateTime(): string {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hour = String(d.getHours()).padStart(2, '0')
  const minute = String(d.getMinutes()).padStart(2, '0')
  return `${year}-${month}-${day}T${hour}:${minute}`
}

export function QuickOrderDialog({ open, onOpenChange, businessId, forms, prefetchedForms, onOrderCreated }: QuickOrderDialogProps) {
  const supabase = createClient()

  const [step, setStep] = useState<'products' | 'contact'>('products')
  const [selectedFormId, setSelectedFormId] = useState<string>('')
  const [selectedForm, setSelectedForm] = useState<FormTemplate | null>(null)
  const [loadingForm, setLoadingForm] = useState(false)
  const [creating, setCreating] = useState(false)
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null)

  const [selectedProducts, setSelectedProducts] = useState<Record<string, number>>({})
  const [allProducts, setAllProducts] = useState<Product[]>([])

  const { register, setValue, watch, reset } = useForm<FormValues>({
    defaultValues: {
      customer_data: {},
      observaciones: '',
    },
  })

  useEffect(() => {
    if (!open) return

    const defaultFormId = forms[0]?.id || ''
    setSelectedFormId((prev) => prev || defaultFormId)
    setStep('products')
  }, [open, forms])

  useEffect(() => {
    if (!open || !selectedFormId) return

    if (prefetchedForms && prefetchedForms.length > 0) {
      const form = prefetchedForms.find((item) => item.id === selectedFormId && item.business_id === businessId) ?? null
      setSelectedForm(form)
      setLoadingForm(false)
      return
    }

    let active = true
    const loadForm = async () => {
      try {
        setLoadingForm(true)
        const { data, error } = await supabase
          .from('form_templates')
          .select('*')
          .eq('id', selectedFormId)
          .eq('business_id', businessId)
          .single()

        if (error) throw error
        if (active) setSelectedForm(data as FormTemplate)
      } catch (_e) {
        toast.error('No se pudo cargar el formulario para orden rápida')
      } finally {
        if (active) setLoadingForm(false)
      }
    }

    loadForm()
    return () => { active = false }
  }, [open, selectedFormId, businessId, supabase, prefetchedForms])

  const totals = useMemo(() => {
    let subtotal = 0
    let quantity = 0

    for (const [key, qty] of Object.entries(selectedProducts)) {
      const quantityNum = Number(qty || 0)
      if (quantityNum <= 0) continue

      const [productId, variantId] = key.split('::')
      const product = allProducts.find((p) => p.id === productId)
      if (!product) continue

      let price = selectedForm?.type === 'wholesale'
        ? Number(product.price_wholesale || 0)
        : Number(product.price_normal || 0)

      if (variantId && variantId !== 'base') {
        const variant = (product as any).variants?.find((v: any) => v.id === variantId)
        if (variant && variant.price_override !== null && variant.price_override !== undefined) {
          price = Number(variant.price_override)
        }
      }

      subtotal += price * quantityNum
      quantity += quantityNum
    }

    return { subtotal, quantity }
  }, [selectedProducts, allProducts, selectedForm])

  const validateVariantSelections = (): boolean => {
    const missingVariantProducts = new Set<string>()

    Object.entries(selectedProducts)
      .filter(([, quantity]) => Number(quantity) > 0)
      .forEach(([key]) => {
        const [productId, variantId] = key.split('::')
        const product = allProducts.find((p) => p.id === productId)
        if (!product) return

        const activeVariants = (((product as any).variants) || []).filter((v: any) => v?.is_active !== false)
        if (activeVariants.length > 0 && (!variantId || variantId === 'base')) {
          missingVariantProducts.add(product.name)
        }
      })

    if (missingVariantProducts.size > 0) {
      const productList = Array.from(missingVariantProducts).slice(0, 2).join(', ')
      const suffix = missingVariantProducts.size > 2 ? '...' : ''
      toast.error(`Debes seleccionar una variante para: ${productList}${suffix}`)
      return false
    }

    return true
  }

  const handleClose = (next: boolean) => {
    if (!next) {
      setStep('products')
      setSelectedProducts({})
      setAllProducts([])
      setPaymentProofFile(null)
      reset({ customer_data: {}, observaciones: '' })
    }
    onOpenChange(next)
  }

  const uploadPaymentProof = async (file: File): Promise<UploadResult> => {
    const fileExt = file.name.split('.').pop() || 'bin'
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`
    const filePath = `payment-proofs/${businessId}/${fileName}`

    const { error: uploadError } = await supabase.storage
      .from('payment-proofs')
      .upload(filePath, file)

    if (uploadError) {
      throw uploadError
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from('payment-proofs').getPublicUrl(filePath)

    return { publicUrl }
  }

  const handleContactComplete = (info: ContactCompletePayload) => {
    const currentData = watch('customer_data') || {}
    setValue('customer_data', {
      ...currentData,
      nombre: info.nombre,
      whatsapp: info.whatsapp,
      phone: info.whatsapp,
      contact_direccion: info.direccion,
      direccion: info.direccion,
      contact_requiere_domicilio: info.requiere_domicilio ? 'Si' : 'No',
      fulfillment_type: info.fulfillment_type,
      delivery_date: info.delivery_date,
      delivery_time_slot: info.delivery_time_slot,
    })
  }

  const handleCreateOrder = async () => {
    if (!selectedForm) {
      toast.error('Selecciona un formulario válido')
      return
    }

    if (totals.quantity <= 0) {
      toast.error('Selecciona al menos un producto')
      return
    }

    if (!validateVariantSelections()) {
      return
    }

    const currentData = watch('customer_data') || {}
    const nombre = String(currentData.nombre || '').trim()
    if (!nombre) {
      toast.error('El nombre es obligatorio')
      return
    }

    const deliveryDate = currentData.delivery_date || (
      selectedForm.delivery_date_type === 'date'
        ? nowInputDate()
        : nowInputDateTime()
    )

    setCreating(true)
    try {
      let paymentProofUrl: string | null = null
      if (paymentProofFile) {
        const uploadResult = await uploadPaymentProof(paymentProofFile)
        paymentProofUrl = uploadResult.publicUrl
      }

      const response = await fetch('/api/orders/create-quick', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId,
          formId: selectedForm.id,
          selectedProducts,
          paymentProofUrl,
          customerData: {
            ...currentData,
            delivery_date: deliveryDate,
            observaciones: watch('observaciones') || currentData.observaciones || '',
          },
        }),
      })

      const result = await response.json()
      if (!response.ok) {
        throw new Error(result?.error || 'No se pudo crear la orden rápida')
      }

      toast.success(`Orden creada${result?.orderNumber ? ` #${result.orderNumber}` : ''}`)
      onOrderCreated()
      handleClose(false)
    } catch (error: any) {
      toast.error(error?.message || 'Error al crear orden rápida')
    } finally {
      setCreating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-6xl max-h-[92vh] overflow-y-auto overflow-x-hidden scrollbar-hide rounded-xl! border-border/60">
        <DialogHeader>
          <DialogTitle>Orden rápida</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div className="space-y-2 md:col-span-2">
              <Label>Formulario para crear la orden</Label>
              <Select
                value={selectedFormId}
                onValueChange={(value) => {
                  setSelectedFormId(value)
                  setSelectedProducts({})
                  setAllProducts([])
                }}
                disabled={loadingForm || creating}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona un formulario" />
                </SelectTrigger>
                <SelectContent>
                  {forms.map((form) => (
                    <SelectItem key={form.id} value={form.id}>{form.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="text-sm text-muted-foreground border rounded-lg px-3 py-2 bg-muted/20">
              <p><span className="font-medium">Productos:</span> {totals.quantity}</p>
              <p><span className="font-medium">Subtotal:</span> ${totals.subtotal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
            </div>
          </div>

          {!selectedFormId ? (
            <p className="text-sm text-muted-foreground">No hay formularios disponibles para este negocio.</p>
          ) : loadingForm || !selectedForm ? (
            <p className="text-sm text-muted-foreground">Cargando formulario...</p>
          ) : step === 'products' ? (
            <>
              <ProductSelection
                businessId={businessId}
                formTemplateId={selectedForm.id}
                selectedProducts={selectedProducts}
                setSelectedProducts={setSelectedProducts}
                formType={selectedForm.type}
                wholesaleMinQuantity={selectedForm.wholesale_min_total_quantity}
                totalQuantity={totals.quantity}
                onProductsChange={setAllProducts}
                initialViewMode="list"
              />

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => handleClose(false)} disabled={creating}>Cancelar</Button>
                <Button onClick={() => { if (validateVariantSelections()) setStep('contact') }} disabled={totals.quantity <= 0 || creating}>Continuar a cliente</Button>
              </div>
            </>
          ) : (
            <ContactInfoSection
              deliveryPrice={selectedForm.delivery_price || 0}
              form={selectedForm}
              onComplete={handleContactComplete}
              onBack={() => setStep('products')}
              hasCustomFields={false}
              isSubmitting={creating}
              onSubmitDirect={handleCreateOrder}
              showPaymentProof={Boolean(selectedForm.show_payment_proof)}
              setPaymentProofFile={setPaymentProofFile}
              register={register}
              setValue={setValue as any}
              watch={watch as any}
              requiredMode="name-only"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
