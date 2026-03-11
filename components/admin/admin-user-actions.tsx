// PASO 3 — Dropdown de acciones administrativas por usuario
// Depende de: app/(dashboard)/dashboard/admin/tenants/admin-actions.ts
// Es importado por: components/admin/admin-tenants-list.tsx

'use client'

import { useState } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  MoreHorizontal,
  ShieldCheck,
  ShieldOff,
  Mail,
  KeyRound,
  Link2,
  BadgeCheck,
  Ban,
  UserX,
  Trash2,
  Loader2,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  verifyUserEmail,
  sendResetPasswordLink,
  sendMagicLink,
  changeUserRole,
  changeUserEmailByAdmin,
  banUser,
  unbanUser,
  hardDeleteUser,
} from '@/app/(dashboard)/dashboard/admin/tenants/admin-actions'

export interface AuthUserInfo {
  email: string | null
  email_confirmed_at: string | null
  last_sign_in_at: string | null
  banned_until: string | null
  providers: string[]
}

interface AdminUserActionsProps {
  userId: string
  email: string
  isAdmin: boolean
  authInfo: AuthUserInfo | null
}

type ConfirmAction =
  | { type: 'verify_email' }
  | { type: 'send_reset' }
  | { type: 'send_magic' }
  | { type: 'make_admin' }
  | { type: 'remove_admin' }
  | { type: 'ban' }
  | { type: 'unban' }
  | { type: 'hard_delete' }

export function AdminUserActions({ userId, email, isAdmin, authInfo }: AdminUserActionsProps) {
  const [loading, setLoading] = useState(false)
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null)
  const [emailDialogOpen, setEmailDialogOpen] = useState(false)
  const [newEmail, setNewEmail] = useState('')

  const isBanned = authInfo?.banned_until
    ? new Date(authInfo.banned_until) > new Date()
    : false
  const isEmailConfirmed = !!authInfo?.email_confirmed_at

  async function executeAction(action: ConfirmAction) {
    setLoading(true)
    try {
      let result: { error?: string; success?: boolean }

      switch (action.type) {
        case 'verify_email':
          result = await verifyUserEmail(userId)
          break
        case 'send_reset':
          result = await sendResetPasswordLink(userId, email)
          break
        case 'send_magic':
          result = await sendMagicLink(userId, email)
          break
        case 'make_admin':
          result = await changeUserRole(userId, true)
          break
        case 'remove_admin':
          result = await changeUserRole(userId, false)
          break
        case 'ban':
          result = await banUser(userId)
          break
        case 'unban':
          result = await unbanUser(userId)
          break
        case 'hard_delete':
          result = await hardDeleteUser(userId)
          break
      }

      if (result.error) {
        toast.error(result.error)
      } else {
        const messages: Record<ConfirmAction['type'], string> = {
          verify_email: 'Email verificado',
          send_reset: 'Link de reset enviado',
          send_magic: 'Magic link enviado',
          make_admin: 'Rol de admin asignado',
          remove_admin: 'Rol de admin removido',
          ban: 'Usuario baneado',
          unban: 'Ban removido',
          hard_delete: 'Usuario eliminado permanentemente',
        }
        toast.success(messages[action.type])
      }
    } catch {
      toast.error('Error al ejecutar la acción')
    } finally {
      setLoading(false)
      setConfirmAction(null)
    }
  }

  async function handleChangeEmail() {
    if (!newEmail.trim()) return
    setLoading(true)
    try {
      const result = await changeUserEmailByAdmin(userId, newEmail.trim())
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success('Email actualizado')
        setEmailDialogOpen(false)
        setNewEmail('')
      }
    } catch {
      toast.error('Error al cambiar el email')
    } finally {
      setLoading(false)
    }
  }

  const confirmMessages: Record<ConfirmAction['type'], { title: string; description: string; destructive?: boolean }> = {
    verify_email: {
      title: 'Verificar email',
      description: `Se marcará el email de ${email} como verificado.`,
    },
    send_reset: {
      title: 'Enviar link de reset',
      description: `Se generará un link de reset de contraseña para ${email}. El usuario recibirá un email.`,
    },
    send_magic: {
      title: 'Enviar magic link',
      description: `Se generará un magic link para ${email}. El usuario recibirá un email para iniciar sesión.`,
    },
    make_admin: {
      title: 'Asignar rol admin',
      description: `${email} tendrá acceso al panel de administración como super admin.`,
      destructive: true,
    },
    remove_admin: {
      title: 'Remover rol admin',
      description: `${email} perderá acceso al panel de administración.`,
      destructive: true,
    },
    ban: {
      title: 'Banear usuario',
      description: `${email} será baneado y no podrá iniciar sesión. Su tenant se marcará como suspendido.`,
      destructive: true,
    },
    unban: {
      title: 'Remover ban',
      description: `Se removerá el ban de ${email} y podrá volver a iniciar sesión. Su tenant se reactivará.`,
    },
    hard_delete: {
      title: 'Eliminar permanentemente',
      description: `${email} será eliminado permanentemente del sistema. Esta acción NO se puede deshacer.`,
      destructive: true,
    },
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Acciones</DropdownMenuLabel>
          <DropdownMenuSeparator />

          {/* Email verification */}
          {!isEmailConfirmed && (
            <DropdownMenuItem onClick={() => setConfirmAction({ type: 'verify_email' })}>
              <BadgeCheck className="mr-2 h-4 w-4" />
              Verificar email
            </DropdownMenuItem>
          )}

          {/* Auth links */}
          <DropdownMenuItem onClick={() => setConfirmAction({ type: 'send_reset' })}>
            <KeyRound className="mr-2 h-4 w-4" />
            Enviar reset de contraseña
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setConfirmAction({ type: 'send_magic' })}>
            <Link2 className="mr-2 h-4 w-4" />
            Enviar magic link
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          {/* Email change */}
          <DropdownMenuItem onClick={() => setEmailDialogOpen(true)}>
            <Mail className="mr-2 h-4 w-4" />
            Cambiar email
          </DropdownMenuItem>

          {/* Role */}
          {isAdmin ? (
            <DropdownMenuItem onClick={() => setConfirmAction({ type: 'remove_admin' })}>
              <ShieldOff className="mr-2 h-4 w-4" />
              Remover admin
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => setConfirmAction({ type: 'make_admin' })}>
              <ShieldCheck className="mr-2 h-4 w-4" />
              Hacer admin
            </DropdownMenuItem>
          )}

          <DropdownMenuSeparator />

          {/* Ban/Unban */}
          {isBanned ? (
            <DropdownMenuItem onClick={() => setConfirmAction({ type: 'unban' })}>
              <UserX className="mr-2 h-4 w-4" />
              Remover ban
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              onClick={() => setConfirmAction({ type: 'ban' })}
              className="text-destructive focus:text-destructive"
            >
              <Ban className="mr-2 h-4 w-4" />
              Banear usuario
            </DropdownMenuItem>
          )}

          {/* Hard delete */}
          <DropdownMenuItem
            onClick={() => setConfirmAction({ type: 'hard_delete' })}
            className="text-destructive focus:text-destructive"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Eliminar permanentemente
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Confirm dialog */}
      <AlertDialog open={!!confirmAction} onOpenChange={(open) => !open && setConfirmAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction ? confirmMessages[confirmAction.type].title : ''}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction ? confirmMessages[confirmAction.type].description : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => confirmAction && executeAction(confirmAction)}
              disabled={loading}
              className={confirmAction && confirmMessages[confirmAction.type].destructive ? 'bg-destructive hover:bg-destructive/90' : ''}
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Change email dialog */}
      <Dialog open={emailDialogOpen} onOpenChange={setEmailDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cambiar email</DialogTitle>
            <DialogDescription>
              Nuevo email para {email}. Se verificará automáticamente.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="new-email">Nuevo email</Label>
            <Input
              id="new-email"
              type="email"
              value={newEmail}
              onChange={(_e) => setNewEmail(e.target.value)}
              placeholder="nuevo@email.com"
              className="mt-2"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEmailDialogOpen(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button onClick={handleChangeEmail} disabled={loading || !newEmail.trim()}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Cambiar email
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
