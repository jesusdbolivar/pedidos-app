// PASO 2 — Selector de negocio activo para empleados
// Depende de: /workspaces/devcontainers/pedidos-app/app/api/auth/set-active-business/route.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(employee)/employee/page.tsx

'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Building2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

type EmployeeBusinessItem = {
  businessId: string
  businessName: string
  businessSlug: string
  logoPath: string | null
}

type EmployeeBusinessSelectorProps = {
  businesses: EmployeeBusinessItem[]
}

export function EmployeeBusinessSelector({ businesses }: EmployeeBusinessSelectorProps) {
  const router = useRouter()
  const [loadingBusinessId, setLoadingBusinessId] = useState<string | null>(null)

  const handleSelect = async (businessId: string) => {
    try {
      setLoadingBusinessId(businessId)

      const response = await fetch('/api/auth/set-active-business', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ businessId }),
      })

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(payload.error ?? 'No fue posible seleccionar el negocio')
      }

      router.push(`/employee/businesses/${businessId}`)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error seleccionando negocio')
    } finally {
      setLoadingBusinessId(null)
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {businesses.map((item) => (
        <Card key={item.businessId} className="border-slate-200/80">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building2 className="h-5 w-5" />
              {item.businessName}
            </CardTitle>
            <CardDescription>/{item.businessSlug}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => handleSelect(item.businessId)}
              disabled={loadingBusinessId !== null}
              className="w-full"
            >
              {loadingBusinessId === item.businessId ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Abriendo...
                </>
              ) : (
                'Entrar al negocio'
              )}
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
