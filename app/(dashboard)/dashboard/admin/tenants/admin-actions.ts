// PASO 3 — Server Actions admin con service role para gestión avanzada de usuarios
// Depende de: lib/supabase/admin.ts, lib/supabase/server.ts, types/database.ts
// Es importado por: components/admin/admin-user-actions.tsx, components/admin/delete-tenant-dialog.tsx, components/admin/restore-tenant-dialog.tsx

'use server'

import { createClient } from '@/lib/supabase/server'
import { createServiceClient, createAuthAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import type { AuditAction } from '@/types/database'

// ============================================
// Helpers
// ============================================

async function verifyAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'No autenticado' as const, adminId: null }

  const { data: adminUser } = await supabase
    .from('admin_users')
    .select('is_super_admin')
    .eq('user_id', user.id)
    .single()

  if (!adminUser?.is_super_admin) return { error: 'No autorizado' as const, adminId: null }
  return { error: null, adminId: user.id }
}

async function logAudit(
  adminId: string,
  action: AuditAction,
  targetUserId: string | null,
  metadata: Record<string, unknown> = {}
) {
  const admin = createServiceClient()
  await admin.from('audit_logs').insert({
    admin_id: adminId,
    action,
    target_user_id: targetUserId,
    metadata,
  })
}

// ============================================
// Acciones de autenticación
// ============================================

export async function verifyUserEmail(userId: string) {
  const { error, adminId } = await verifyAdmin()
  if (error) return { error }

  const authAdmin = await createAuthAdminClient()
  const { data, error: updateError } = await authAdmin.auth.admin.updateUserById(userId, {
    email_confirm: true,
  })

  if (updateError) return { error: updateError.message }

  await logAudit(adminId!, 'verify_email', userId)
  revalidatePath('/dashboard/admin/tenants')
  return { success: true }
}

export async function sendResetPasswordLink(userId: string, email: string) {
  const { error, adminId } = await verifyAdmin()
  if (error) return { error }

  const authAdmin = await createAuthAdminClient()
  const { error: linkError } = await authAdmin.auth.admin.generateLink({
    type: 'recovery',
    email,
    options: { redirectTo: `${process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/:\d+$/, ':3000')}/auth/callback?next=/reset-password` },
  })

  if (linkError) return { error: linkError.message }

  await logAudit(adminId!, 'send_reset_password', userId, { email })
  return { success: true }
}

export async function sendMagicLink(userId: string, email: string) {
  const { error, adminId } = await verifyAdmin()
  if (error) return { error }

  const authAdmin = await createAuthAdminClient()
  const { error: linkError } = await authAdmin.auth.admin.generateLink({
    type: 'magiclink',
    email,
    options: { redirectTo: `${process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/:\d+$/, ':3000')}/auth/callback?next=/dashboard` },
  })

  if (linkError) return { error: linkError.message }

  await logAudit(adminId!, 'send_magic_link', userId, { email })
  return { success: true }
}

// ============================================
// Gestión de roles
// ============================================

export async function changeUserRole(userId: string, makeSuperAdmin: boolean) {
  const { error, adminId } = await verifyAdmin()
  if (error) return { error }

  const admin = createServiceClient()

  if (makeSuperAdmin) {
    // Insertar o actualizar en admin_users
    const { error: upsertError } = await admin
      .from('admin_users')
      .upsert({ user_id: userId, is_super_admin: true }, { onConflict: 'user_id' })

    if (upsertError) return { error: upsertError.message }
  } else {
    // Eliminar de admin_users
    const { error: deleteError } = await admin
      .from('admin_users')
      .delete()
      .eq('user_id', userId)

    if (deleteError) return { error: deleteError.message }
  }

  await logAudit(adminId!, 'change_role', userId, { is_super_admin: makeSuperAdmin })
  revalidatePath('/dashboard/admin/tenants')
  return { success: true }
}

// ============================================
// Cambiar email del usuario (admin)
// ============================================

export async function changeUserEmailByAdmin(userId: string, newEmail: string) {
  const { error, adminId } = await verifyAdmin()
  if (error) return { error }

  const authAdmin = await createAuthAdminClient()
  const { error: updateError } = await authAdmin.auth.admin.updateUserById(userId, {
    email: newEmail,
    email_confirm: true,
  })

  if (updateError) return { error: updateError.message }

  // Actualizar email en tabla tenants también
  const dbAdmin = createServiceClient()
  await dbAdmin.from('tenants').update({ email: newEmail }).eq('id', userId)

  await logAudit(adminId!, 'change_email', userId, { new_email: newEmail })
  revalidatePath('/dashboard/admin/tenants')
  return { success: true }
}

// ============================================
// Ban / Unban
// ============================================

export async function banUser(userId: string) {
  const { error, adminId } = await verifyAdmin()
  if (error) return { error }

  const authAdmin = await createAuthAdminClient()
  const { error: banError } = await authAdmin.auth.admin.updateUserById(userId, {
    ban_duration: '876000h', // ~100 years
  })

  if (banError) return { error: banError.message }

  // Suspender tenant también
  const dbAdmin = createServiceClient()
  await dbAdmin.from('tenants').update({ status: 'suspended' }).eq('id', userId)

  await logAudit(adminId!, 'suspend_user', userId)
  revalidatePath('/dashboard/admin/tenants')
  return { success: true }
}

export async function unbanUser(userId: string) {
  const { error, adminId } = await verifyAdmin()
  if (error) return { error }

  const authAdmin = await createAuthAdminClient()
  const { error: unbanError } = await authAdmin.auth.admin.updateUserById(userId, {
    ban_duration: 'none',
  })

  if (unbanError) return { error: unbanError.message }

  // Reactivar tenant
  const dbAdmin = createServiceClient()
  await dbAdmin.from('tenants').update({ status: 'active' }).eq('id', userId)

  await logAudit(adminId!, 'activate_user', userId)
  revalidatePath('/dashboard/admin/tenants')
  return { success: true }
}

// ============================================
// Soft delete / Restore / Hard delete
// ============================================

export async function softDeleteTenant(tenantId: string) {
  const { error, adminId } = await verifyAdmin()
  if (error) return { error }

  const admin = createServiceClient()
  const { error: deleteError } = await admin
    .from('tenants')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', tenantId)

  if (deleteError) return { error: deleteError.message }

  await logAudit(adminId!, 'soft_delete_user', tenantId)
  revalidatePath('/dashboard/admin/tenants')
  revalidatePath('/dashboard/admin/deleted-tenants')
  return { success: true }
}

export async function restoreTenant(tenantId: string) {
  const { error, adminId } = await verifyAdmin()
  if (error) return { error }

  const admin = createServiceClient()
  const { error: restoreError } = await admin
    .from('tenants')
    .update({ deleted_at: null, status: 'active' })
    .eq('id', tenantId)

  if (restoreError) return { error: restoreError.message }

  await logAudit(adminId!, 'activate_user', tenantId)
  revalidatePath('/dashboard/admin/tenants')
  revalidatePath('/dashboard/admin/deleted-tenants')
  return { success: true }
}

export async function hardDeleteUser(userId: string) {
  const { error, adminId } = await verifyAdmin()
  if (error) return { error }

  const authAdmin = await createAuthAdminClient()

  // Eliminar el usuario de auth (cascade borra tenant por FK o trigger)
  const { error: deleteError } = await authAdmin.auth.admin.deleteUser(userId)

  if (deleteError) return { error: deleteError.message }

  await logAudit(adminId!, 'hard_delete_user', userId)
  revalidatePath('/dashboard/admin/tenants')
  revalidatePath('/dashboard/admin/deleted-tenants')
  return { success: true }
}
