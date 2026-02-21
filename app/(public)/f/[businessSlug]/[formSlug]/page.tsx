import { createClient, createServiceClient } from '@/lib/supabase/server'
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
    .order('order_index', { ascending: true })
    .order('name')

  // Filtrar productos que estén asociados sólo a formularios específicos
  const filteredProducts = (products || []).filter((p: any) => {
    // Si no existe la propiedad form_template_ids o está vacía, mostrar en todos
    if (!p.form_template_ids || (Array.isArray(p.form_template_ids) && p.form_template_ids.length === 0)) return true
    return (p.form_template_ids as string[]).includes(form.id)
  })

  // 5. Obtener posiciones por formulario (server-side, usando service role)
  const service = createServiceClient()
  const { data: positions } = await service
    .from('product_form_positions')
    .select('product_id,order_index')
    .eq('business_id', business.id)
    .eq('form_template_id', form.id)

  // Si hay posiciones, aplicar override al ordering local
  let finalProducts = filteredProducts
  if (positions && Array.isArray(positions) && positions.length > 0) {
    const map: Record<string, number> = {}
    positions.forEach((p: any) => { map[p.product_id] = p.order_index })
    finalProducts = [...filteredProducts]
    finalProducts.sort((a: any, b: any) => {
      const ai = map[a.id] ?? a.order_index
      const bi = map[b.id] ?? b.order_index
      if (ai === null || ai === undefined) return 1
      if (bi === null || bi === undefined) return -1
      if (ai !== bi) return ai - bi
      return a.name.localeCompare(b.name)
    })
  }

  // Combinar datos para pasar al componente
  const formWithBusiness = {
    ...form,
    business: business
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-6">
          <div className="w-full bg-white shadow-sm rounded-xl p-4 sm:p-6 border border-gray-100">
            <div className="flex items-center gap-4 justify-center">
              {business.image_url && (
                <div className="flex-shrink-0">
                  <div className="relative">
                    <div className="rounded-full p-0.5 bg-white shadow-sm">
                      <div className="h-30 w-30 rounded-full overflow-hidden bg-gray-100 border border-gray-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={business.image_url} alt={business.name} className="h-full w-full object-cover" />
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div className="min-w-0 text-center">
                {/* business name now styled like previous form title */}
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-semibold text-gray-900 leading-tight -mt-1">
                  {business.name}
                </h1>
                {/* form name highlighted but smaller */}
                <h2 className="text-xl sm:text-2xl font-semibold text-primary mt-1">
                  {form.name}
                </h2>
                {form.description && (
                  <div className="mt-3 text-sm text-muted-foreground text-left">
                    {(() => {
                      try {
                        const window = new JSDOM('').window as any
                        const DOMPurify = createDOMPurify(window)
                        const clean = DOMPurify.sanitize(form.description as string, {
                          ALLOWED_TAGS: ['p','br','strong','em','b','i','ul','ol','li','a','h2','h3','h4','code','pre'],
                          ALLOWED_ATTR: ['href','target','rel']
                        })
                        return <div dangerouslySetInnerHTML={{ __html: clean }} />
                      } catch (e) {
                        return (
                          <div>
                            {(form.description as string).split(/\n\s*\n/).map((para: string, i: number) => (
                              <p key={i} className="mb-2 whitespace-pre-line text-sm text-muted-foreground">{para}</p>
                            ))}
                          </div>
                        )
                      }
                    })()}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <hr className="my-8 border-t border-gray-300" />

        <PublicOrderForm
          form={formWithBusiness}
          fields={fields || []}
          products={finalProducts || []}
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
