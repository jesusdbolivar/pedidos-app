// PASO 1 — Resolución memoizada de actor super_admin/owner/employee
// Depende de: /workspaces/devcontainers/pedidos-app/lib/supabase/server.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/lib/rbac/require-permission.ts

import { cache } from 'react'
import { cookies } from 'next/headers'
import { createServiceClient } from '@/lib/supabase/admin'
import type { BusinessActorContext } from '@/lib/rbac/types'

export const ACTIVE_BUSINESS_COOKIE = 'active_business_id'

export const getActiveBusinessIdFromCookie = cache(async (): Promise<string | null> => {
  const cookieStore = await cookies()
  return cookieStore.get(ACTIVE_BUSINESS_COOKIE)?.value ?? null
})

export const getBusinessActorContext = cache(
  async (userId: string, businessId: string): Promise<BusinessActorContext | null> => {
    const supabase = createServiceClient()

    const { data: business, error: businessError } = await supabase
      .from('businesses')
      .select('id, tenant_id')
      .eq('id', businessId)
      .maybeSingle()

    if (businessError || !business) {
      return null
    }

    const { data: adminUser, error: adminError } = await supabase
      .from('admin_users')
      .select('is_super_admin')
      .eq('user_id', userId)
      .maybeSingle()

    if (!adminError && adminUser?.is_super_admin) {
      return {
        userId,
        businessId: business.id,
        tenantId: business.tenant_id,
        actorType: 'super_admin',
        businessEmployeeId: null,
      }
    }

    if (business.tenant_id === userId) {
      return {
        userId,
        businessId: business.id,
        tenantId: business.tenant_id,
        actorType: 'owner',
        businessEmployeeId: null,
      }
    }

    const { data: businessEmployee, error: beError } = await supabase
      .from('business_employees')
      .select('id, employee:employees!inner(id, tenant_id, status)')
      .eq('business_id', business.id)
      .eq('employee_id', userId)
      .eq('status', 'active')
      .maybeSingle()

    if (beError || !businessEmployee) {
      return null
    }

    const employee = Array.isArray(businessEmployee.employee)
      ? businessEmployee.employee[0]
      : businessEmployee.employee

    if (!employee || employee.status !== 'active' || employee.tenant_id !== business.tenant_id) {
      return null
    }

    return {
      userId,
      businessId: business.id,
      tenantId: business.tenant_id,
      actorType: 'employee',
      businessEmployeeId: businessEmployee.id,
    }
  }
)
