import { redirect } from 'next/navigation'
import { getUser } from '@/lib/auth-server'
import { DashboardNav } from '@/components/layout/dashboard-nav'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await getUser()

  if (!user) {
    redirect('/login')
  }

  return (
    <div className="flex min-h-screen">
      <DashboardNav />
      <main className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-900">
        <div className="container mx-auto p-6">
          {children}
        </div>
      </main>
    </div>
  )
}
