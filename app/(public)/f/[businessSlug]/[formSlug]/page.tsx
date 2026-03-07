import { createClient } from '@/lib/supabase/server'
import createDOMPurify from 'dompurify'
import { JSDOM } from 'jsdom'
import PublicFormHeader from '@/components/public-forms/PublicFormHeader'
import { PublicOrderForm } from '@/components/public-forms/PublicOrderForm'
import { PublicFormLoader } from '@/components/public-forms/PublicFormLoader'
import { PromoOverlay } from '@/components/public-forms/PromoOverlay'
import { DEFAULT_CONTACT_SECTION } from '@/lib/constants/default-form-fields'
import { getEffectiveStatus } from '@/lib/form-status'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertCircle } from 'lucide-react'

interface PublicFormPageProps {
  params: Promise<{
    businessSlug: string
    formSlug: string
  }>
}

export default async function PublicFormPage({ params }: PublicFormPageProps) {
  const { businessSlug, formSlug } = await params
  const supabase = await createClient()

  

  // 1. Obtener el negocio primero
  const { data: business, error: businessError } = await supabase
    .from('businesses')
    .select('*')
    .eq('slug', businessSlug)
    .is('deleted_at', null)
    .single()

  if (businessError || !business) {
    console.error('Business not found or error:', businessError)
    return <NotFoundCard message="El negocio que buscas no existe" />
  }

  // 2. Obtener el formulario asociado al negocio
  const { data: form, error: formError } = await supabase
    .from('form_templates')
    .select('*, promo_image_urls')
    .eq('slug', formSlug)
    .eq('business_id', business.id)
    .eq('is_active', true)
    .single()

  if (formError || !form) {
    console.error('Form not found or error:', formError)
    return <NotFoundCard message="El formulario que buscas no existe o ha sido desactivado" />
  }

  // 3. Obtener campos del formulario
  const { data: fields } = await supabase
    .from('form_fields')
    .select('*')
    .eq('form_template_id', form.id)
    .order('order_index')

  // 4. Construir lista combinada: campos predeterminados (código) + campos adicionales desde BD
  const defaultNames = new Set(DEFAULT_CONTACT_SECTION.fields.map((f: any) => f.field_name))
  const defaultFields = DEFAULT_CONTACT_SECTION.fields.map((f: any) => ({
    id: f.id || `default-${f.field_name}`,
    form_template_id: form.id,
    section_name: DEFAULT_CONTACT_SECTION.section_name,
    field_type: f.field_type,
    field_label: f.field_label,
    field_name: f.field_name,
    is_required: f.is_required,
    order_index: f.order_index,
    placeholder: (f as any).placeholder || null,
    validation_rules: (f as any).validation_rules || null,
    is_locked: true,
    is_conditional: (f as any).is_conditional || false,
    conditional_parent_field: ((f as any).validation_rules?.conditionalRequired) || null,
    created_at: new Date().toISOString(),
  }))

  const dbFields = (fields || []).filter((f: any) => !defaultNames.has(f.field_name))
  const combinedFields = [...defaultFields, ...dbFields].sort((a, b) => (a.order_index || 0) - (b.order_index || 0))

  // Combinar datos para pasar al componente
  const formWithBusiness = {
    ...form,
    business: business
  }

  // 5. Evaluar estado efectivo del formulario en servidor
  const effectiveStatus = getEffectiveStatus(form as any)
  const isAutoClosedBySchedule = form.status === 'open' && (form as any).auto_close_by_schedule && effectiveStatus === 'closed'

  // Sanitizar descripción en servidor para pasar al componente cliente
  let sanitizedDescription: string | null = null
  if (form.description) {
    try {
      const window = new JSDOM('').window as any
      const DOMPurify = createDOMPurify(window)
      sanitizedDescription = DOMPurify.sanitize(form.description as string, {
        ALLOWED_TAGS: ['img','p','br','strong','em','b','i','u','ul','ol','li','a','h2','h3','h4','code','pre'],
        ALLOWED_ATTR: ['href','target','rel', 'src', 'width', 'height', 'style', 'alt'],
        ADD_ATTR: ['target'],
      })
    } catch (e) {
      sanitizedDescription = null
    }
  }

  return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-8 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-6">
            <PublicFormHeader
              business={business}
              form={form}
              sanitizedDescription={sanitizedDescription}
              rawDescription={form.description}
              effectiveStatus={effectiveStatus}
            />
          </div>

          <hr className="my-8 border-t border-gray-300" />

          <PublicOrderForm
            form={formWithBusiness}
            fields={combinedFields}
            effectiveStatus={effectiveStatus}
            isAutoClosedBySchedule={isAutoClosedBySchedule}
          />
          <PromoOverlay urls={(formWithBusiness as any).promo_image_urls || []} />
        </div>
      </div>
  )
}

function NotFoundCard({ message }: { message: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-50 to-slate-100">
      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-600">
            <AlertCircle className="h-5 w-5" />
            No encontrado
          </CardTitle>
          <CardDescription>{message}</CardDescription>
        </CardHeader>
      </Card>
    </div>
  )
}

