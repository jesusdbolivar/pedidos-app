import { redirect } from 'next/navigation'
import { getUser } from '@/lib/auth-server'
import { DashboardNav } from '@/components/layout/dashboard-nav'
import { Footer } from '@/components/layout/footer'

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
      <div className="flex-1 flex flex-col overflow-y-auto bg-slate-50 dark:bg-slate-900">
        <main className="flex-1">
          <div className="container mx-auto p-6">
            {children}
          </div>
        </main>
        <Footer />
      </div>
    </div>
  )
}
