// PASO 5 — Índice de roles desde navegación principal del tenant
// Depende de: /workspaces/devcontainers/pedidos-app/lib/supabase/server.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/components/layout/dashboard-nav.tsx

import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getUser } from '@/lib/auth-server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ShieldCheck } from 'lucide-react'

export default async function RolesIndexPage() {
  const user = await getUser()
  if (!user) redirect('/login')

  const supabase = await createClient()
  const { data: businesses } = await supabase
    .from('businesses')
    .select('id, name, slug')
    .eq('tenant_id', user.id)
    .is('deleted_at', null)
    .order('name', { ascending: true })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <ShieldCheck className="h-7 w-7" />
          Roles
        </h1>
        <p className="text-muted-foreground mt-1">
          Accede a la gestión de roles por negocio.
        </p>
      </div>

      {(businesses ?? []).length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">No hay negocios activos para administrar roles.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {(businesses ?? []).map((business) => (
            <Card key={business.id}>
              <CardHeader>
                <CardTitle className="text-base">{business.name}</CardTitle>
                <p className="text-xs text-muted-foreground">/{business.slug}</p>
              </CardHeader>
              <CardContent>
                <Button asChild>
                  <Link href={`/dashboard/businesses/${business.id}/roles`}>Gestionar roles</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
