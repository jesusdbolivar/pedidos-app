import { getUser } from '@/lib/auth-server'
import { createClient } from '@/lib/supabase/server'
import { DashboardAnalytics } from '@/components/dashboard/dashboard-analytics'
import { redirect } from 'next/navigation'

export default async function DashboardPage() {
  const user = await getUser()
  if (!user) redirect('/login')

  const supabase = await createClient()

  // Get user's businesses
  const { data: businesses } = await supabase
    .from('businesses')
    .select('id, name, tenant_id, description, slug, contact_email, contact_phone, created_at, updated_at')
    .eq('tenant_id', user.id)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  return <DashboardAnalytics initialBusinesses={businesses || []} />
}
