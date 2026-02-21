import { redirect } from 'next/navigation'
import { getUser } from '@/lib/auth-server'
import { DashboardNav } from '@/components/layout/dashboard-nav'
import { DonationBanner } from '@/components/layout/donation-banner'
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
      <div className="flex-1 flex flex-col overflow-y-auto bg-slate-50 dark:bg-slate-900 w-full">
        <DonationBanner defaultText={"Si quieres apoyar a que el proyecto continue puedes realizar tu donacion a la siguiente llave Bre-B: @jdbn09"} />
        <main className="flex-1 w-full">
          <div className="container mx-auto p-4 md:p-6 pt-16 md:pt-6">
            {children}
          </div>
        </main>
        <Footer />
      </div>
    </div>
  )
}
