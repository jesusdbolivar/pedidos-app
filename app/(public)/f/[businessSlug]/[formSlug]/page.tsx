import { createClient } from '@/lib/supabase/server'
import createDOMPurify from 'dompurify'
import { JSDOM } from 'jsdom'
import PublicFormHeader from '@/components/public-forms/PublicFormHeader'
import { PublicOrderForm } from '@/components/public-forms/PublicOrderForm'
import { PublicFormLoader } from '@/components/public-forms/PublicFormLoader'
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
    .select('*')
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


  // Combinar datos para pasar al componente
  const formWithBusiness = {
    ...form,
    business: business
  }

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
            />
          </div>

          <hr className="my-8 border-t border-gray-300" />

          <PublicOrderForm
            form={formWithBusiness}
            fields={fields || []}
          />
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

