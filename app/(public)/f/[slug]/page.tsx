import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { PublicOrderForm } from '@/components/public-forms/PublicOrderForm'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertCircle } from 'lucide-react'

interface PublicFormPageProps {
  params: Promise<{
    slug: string
  }>
}

export default async function PublicFormPage({ params }: PublicFormPageProps) {
  const { slug } = await params
  const supabase = await createClient()

  // Obtener formulario por slug
  const { data: form, error: formError } = await supabase
    .from('form_templates')
    .select(`
      *,
      business:businesses!inner(*)
    `)
    .eq('slug', slug)
    .eq('is_active', true)
    .is('businesses.deleted_at', null)
    .single()

  console.log('[PublicForm] Form data:', form, 'Error:', formError)

  if (!form) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-50 to-slate-100">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-600">
              <AlertCircle className="h-5 w-5" />
              Formulario no encontrado
            </CardTitle>
            <CardDescription>
              El formulario que buscas no existe o ha sido desactivado
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  // Asegurarse de que business es un objeto
  const business = Array.isArray(form.business) ? form.business[0] : form.business
  
  if (!business) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-50 to-slate-100">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-600">
              <AlertCircle className="h-5 w-5" />
              Formulario no encontrado
            </CardTitle>
            <CardDescription>
              El negocio asociado a este formulario no existe
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  // Obtener campos del formulario
  const { data: fields } = await supabase
    .from('form_fields')
    .select('*')
    .eq('form_template_id', form.id)
    .order('order_index')

  // Obtener productos activos del negocio
  const { data: products } = await supabase
    .from('products')
    .select('*')
    .eq('business_id', form.business_id)
    .eq('is_active', true)
    .order('name')

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-2">{business.name}</h1>
          <p className="text-xl text-muted-foreground">{form.name}</p>
        </div>

        <PublicOrderForm
          form={form}
          fields={fields || []}
          products={products || []}
        />
      </div>
    </div>
  )
}
