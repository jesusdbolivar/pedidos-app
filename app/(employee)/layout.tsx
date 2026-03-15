// PASO 2 — Layout base de rutas para empleado autenticado
// Depende de: /workspaces/devcontainers/pedidos-app/lib/auth-server.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(employee)/employee/page.tsx

import { redirect } from 'next/navigation'
import { getUser } from '@/lib/auth-server'

export default async function EmployeeRootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await getUser()

  if (!user) {
    redirect('/login')
  }

  return <>{children}</>
}
