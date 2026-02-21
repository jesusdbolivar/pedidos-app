import { createClient } from '@/lib/supabase/server'
import createDOMPurify from 'dompurify'
import { JSDOM } from 'jsdom'
import { PublicOrderForm } from '@/components/public-forms/PublicOrderForm'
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

  console.log('Fetching public form:', { businessSlug, formSlug })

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

  // 4. Obtener productos activos del negocio
  const { data: products } = await supabase
    .from('products')
    .select('*')
    .eq('business_id', business.id)
    .eq('is_active', true)
    .order('order_index', { ascending: true, nulls: 'last' })
    .order('name')

  // Filtrar productos que estén asociados sólo a formularios específicos
  const filteredProducts = (products || []).filter((p: any) => {
    // Si no existe la propiedad form_template_ids o está vacía, mostrar en todos
    if (!p.form_template_ids || (Array.isArray(p.form_template_ids) && p.form_template_ids.length === 0)) return true
    return (p.form_template_ids as string[]).includes(form.id)
  })

  // Combinar datos para pasar al componente
  const formWithBusiness = {
    ...form,
    business: business
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-2">{form.name}</h1>
          {form.description && (
            <div className="text-xl text-muted-foreground">
              {(() => {
                // Sanitize server-side using JSDOM + DOMPurify to allow only safe HTML
                try {
                  const window = new JSDOM('').window as any
                  const DOMPurify = createDOMPurify(window)
                  const clean = DOMPurify.sanitize(form.description as string, {
                    ALLOWED_TAGS: ['p','br','strong','em','b','i','ul','ol','li','a','h2','h3','h4','code','pre'],
                    ALLOWED_ATTR: ['href','target','rel']
                  })
                  return <div dangerouslySetInnerHTML={{ __html: clean }} />
                } catch (e) {
                  // Fallback: show plain text with line breaks
                  return (
                    <div>
                      {(form.description as string).split(/\n\s*\n/).map((para: string, i: number) => (
                        <p key={i} className="mb-4 whitespace-pre-line">{para}</p>
                      ))}
                    </div>
                  )
                }
              })()}
            </div>
          )}
        </div>

        <PublicOrderForm
          form={formWithBusiness}
          fields={fields || []}
          products={filteredProducts || []}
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
