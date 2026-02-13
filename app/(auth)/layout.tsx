import { Footer } from '@/components/layout/footer'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-md p-6">
          {children}
        </div>
      </div>
      <Footer />
    </div>
  )
}
