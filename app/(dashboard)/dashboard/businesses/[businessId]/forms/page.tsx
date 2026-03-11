import { getUser } from '@/lib/auth-server'
import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import { FormList } from '@/components/forms/form-list'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FileText, ArrowLeft, Plus, Youtube } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

interface FormsPageProps {
  params: Promise<{
    businessId: string
  }>
}

export default async function FormsPage({ params }: FormsPageProps) {
  const { businessId } = await params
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

  // Obtener formularios del negocio
  const { data: forms } = await supabase
    .from('form_templates')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })

  // Obtener feature flags
  const { data: features } = await supabase
    .from('feature_flags')
    .select('*')
    .eq('tenant_id', user.id)
    .single()

  const formCount = forms?.length || 0
  const maxForms = features?.max_forms_per_business ?? 10
  const canCreateMore = (maxForms === 0 ? true : formCount < maxForms) && features?.feature_custom_form_builder

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/dashboard/businesses/${businessId}`}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Link>
        </Button>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
          <h1 className="text-3xl font-bold">Formularios de {business.name}</h1>
            <Link href="https://youtu.be/S7xLzbA2hmo?t=826" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
              <Youtube className="h-5 w-5 text-red-600" />
            </Link>
          </div>
          <p className="text-muted-foreground">
            Formularios de pedidos personalizados
          </p>
        </div>
        <Button
          asChild
          disabled={!canCreateMore}
        >
          <Link href={`/dashboard/businesses/${businessId}/forms/new`}>
            <Plus className="mr-2 h-4 w-4" />
            Nuevo Formulario
          </Link>
        </Button>
      </div>

      {!features?.feature_custom_form_builder && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardHeader>
            <CardTitle className="text-yellow-800">Funcionalidad no disponible</CardTitle>
            <CardDescription className="text-yellow-700">
              El constructor de formularios no está habilitado en tu plan actual
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {forms && forms.length > 0 ? (
        <FormList 
          forms={forms} 
          businessId={businessId} 
          businessSlug={(business as any).slug}
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              No hay formularios aún
            </CardTitle>
            <CardDescription>
              Crea tu primer formulario personalizado para recibir pedidos
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Los formularios te permiten diseñar campos personalizados, configurar horarios de entrega y gestionar pedidos de manera eficiente.
            </p>
          </CardContent>
        </Card>
      )}

      {!canCreateMore && features?.feature_custom_form_builder && (
        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="pt-6">
            <p className="text-sm text-orange-700">
              {maxForms === 0 
                ? `Tienes ${formCount} formularios (Ilimitado)` 
                : `Has alcanzado el límite de ${maxForms} formularios por negocio`}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
