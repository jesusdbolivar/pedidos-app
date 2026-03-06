// PASO 4 — Página de Settings con tabs de Perfil y Cuenta
// Depende de: lib/supabase/server.ts, components/settings/*
// Es importado por: navegación del dashboard

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ProfileSettings } from '@/components/settings/profile-settings'
import { ChangePasswordSettings } from '@/components/settings/change-password-settings'
import { ChangeEmailSettings } from '@/components/settings/change-email-settings'

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Obtener datos del tenant
  const { data: tenant } = await supabase
    .from('tenants')
    .select('*')
    .eq('id', user.id)
    .single()

  return (
    <div className="container mx-auto py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Configuración</h1>
        <p className="text-muted-foreground mt-2">
          Gestiona tu perfil y preferencias
        </p>
      </div>

      <Tabs defaultValue="profile" className="w-full">
        <TabsList>
          <TabsTrigger value="profile">Perfil</TabsTrigger>
          <TabsTrigger value="account">Cuenta</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-6">
          <ProfileSettings user={user} tenant={tenant} />
        </TabsContent>

        <TabsContent value="account" className="mt-6 space-y-6">
          <ChangePasswordSettings />
          <ChangeEmailSettings currentEmail={user.email || ''} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
