import { getUser } from '@/lib/auth-server'
import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import dynamic from 'next/dynamic'
import { ArrowLeft, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

const FormBuilder = dynamic(
  () => import('@/components/forms/FormBuilder').then(mod => ({ default: mod.FormBuilder })),
  { ssr: false, loading: () => <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div> }
)

interface EditFormPageProps {
  params: Promise<{
    businessId: string
    formId: string
  }>
}

export default async function EditFormPage({ params }: EditFormPageProps) {
  const { businessId, formId } = await params
  const user = await getUser()
  if (!user) redirect('/login')

  const supabase = await createClient()

  // Verificar que el negocio pertenece al usuario
  const { data: business } = await supabase
    .from('businesses')
    .select('*')
    .eq('id', businessId)
    .eq('tenant_id', user.id)
    .single()

  if (!business) notFound()

  // Verificar feature flags
  const { data: features } = await supabase
      .from('feature_flags')
      .select('feature_custom_form_builder')
      .eq('tenant_id', user.id)
      .single()

  if (!features?.feature_custom_form_builder) {
      return (
          <div className="space-y-6">
              <div className="flex items-center gap-4">
                  <Button variant="ghost" size="sm" asChild>
                  <Link href={`/dashboard/businesses/${businessId}/forms`}>
                      <ArrowLeft className="h-4 w-4 mr-2" />
                      Volver
                  </Link>
                  </Button>
              </div>
              <div className="p-8 text-center border rounded-lg bg-muted/20">
                  <h2 className="text-xl font-semibold mb-2">Funcionalidad no disponible</h2>
                  <p className="text-muted-foreground">
                      El constructor de formularios no está habilitado en tu plan actual.
                  </p>
              </div>
          </div>
      )
  }

  // Obtener el formulario existente
  const { data: form } = await supabase
    .from('form_templates')
    .select('*')
    .eq('id', formId)
    .eq('business_id', businessId)
    .single()

  if (!form) notFound()

  // Obtener los campos del formulario
  const { data: fields } = await supabase
    .from('form_fields')
    .select('*')
    .eq('form_template_id', formId)
    .order('order_index')

  // Obtener productos del negocio
  const { data: products } = await supabase
    .from('products')
    .select('*')
    .is('deleted_at', null)
    .eq('business_id', businessId)
    .eq('is_active', true)
    .order('name')

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/dashboard/businesses/${businessId}/forms`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold">Editar Formulario</h1>
          <p className="text-muted-foreground">
            Modifica la configuración y campos de tu formulario
          </p>
        </div>
      </div>

      <FormBuilder
        businessId={businessId}
        businessSlug={(business as any).slug}
        products={products || []}
        existingForm={form}
        existingFields={fields || []}
        isEditing={true}
      />
    </div>
  )
}
