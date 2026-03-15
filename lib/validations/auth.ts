// PASO 3 — Esquemas de validación para login owner y empleado
// Depende de: zod
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(auth)/login/page.tsx

import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
})

export const employeeLoginSchema = z.object({
  slug: z.string().min(1, 'El slug del negocio es obligatorio'),
  username: z.string().min(1, 'El usuario es obligatorio'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
})

export const registerSchema = z.object({
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Las contraseñas no coinciden',
  path: ['confirmPassword'],
})

export type LoginFormData = z.infer<typeof loginSchema>
export type EmployeeLoginFormData = z.infer<typeof employeeLoginSchema>
export type RegisterFormData = z.infer<typeof registerSchema>
