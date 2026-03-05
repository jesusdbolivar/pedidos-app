// PASO 4 — Ruta y página del CardBuilder
// Depende de: types/database.ts, lib/auth-server.ts, lib/supabase/server.ts
// Es importado por: navegación desde FormBuilder

import { getUser } from '@/lib/auth-server'
import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { CardBuilder } from '@/components/forms/CardBuilder'

interface CardBuilderPageProps {
  params: Promise<{
    businessId: string
    formId: string
  }>
}

export default async function CardBuilderPage({ params }: CardBuilderPageProps) {
  const { businessId, formId } = await params
  const user = await getUser()
  if (!user) redirect('/login')

  const supabase = await createClient()

  // Verificar que el negocio pertenece al usuario
  const { data: business } = await supabase
    .from('businesses')
    .select('id')
    .eq('id', businessId)
    .eq('tenant_id', user.id)
    .single()

  if (!business) notFound()

  // Obtener el formulario
  const { data: form } = await supabase
    .from('form_templates')
    .select('id, name, custom_card_template')
    .eq('id', formId)
    .eq('business_id', businessId)
    .single()

  if (!form) notFound()

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      <div className="flex items-center justify-between px-4 py-2 border-b bg-background">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/dashboard/businesses/${businessId}/forms/${formId}/edit`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver al formulario
          </Link>
        </Button>
        <h1 className="text-sm font-medium text-muted-foreground">
          Diseñador de tarjeta — {form.name}
        </h1>
      </div>
      <div className="flex-1 overflow-hidden">
        <CardBuilder
          formId={formId}
          businessId={businessId}
          initialTemplate={form.custom_card_template as any}
        />
      </div>
    </div>
  )
}
