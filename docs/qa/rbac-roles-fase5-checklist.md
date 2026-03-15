# QA Fase 5 - Roles Tenant y Super Admin

Fecha: 2026-03-15

## Estado automatizable
- Lint: OK
- TypeScript no-unused: OK
- TypeScript strict check: OK

Comandos ejecutados:
- npm run -s lint
- npm run -s check-unused
- npx tsc --noEmit

## Alcance validado en código
- Gestión de roles tenant: app/(dashboard)/dashboard/businesses/[businessId]/roles/page.tsx
- Server Actions de roles: app/(dashboard)/dashboard/businesses/[businessId]/roles/actions.ts
- UI de roles: components/roles/business-roles-manager.tsx
- Acceso principal tenant a roles: components/layout/dashboard-nav.tsx y app/(dashboard)/dashboard/roles/page.tsx
- Extensión super admin (roles por negocio):
  - app/(dashboard)/dashboard/admin/tenants/[tenantId]/layout.tsx
  - app/(dashboard)/dashboard/admin/tenants/[tenantId]/roles/page.tsx
  - components/admin/tenant-roles-by-business.tsx
- Consistencia permisos por actor: app/api/auth/my-permissions/route.ts

## Checklist funcional manual (Tenant)

### 1) Navegación principal a Roles
Pasos:
1. Iniciar sesión como tenant owner.
2. Abrir sidebar del dashboard.
3. Entrar a "Roles".

Esperado:
- Se ve la ruta /dashboard/roles.
- Lista de negocios con botón "Gestionar roles" para cada uno.

Resultado: [ ]

### 2) Crear rol por negocio
Pasos:
1. Ir a /dashboard/businesses/{businessId}/roles.
2. Clic en "Nuevo rol".
3. Elegir alcance "Solo este negocio".
4. Seleccionar permisos y guardar.

Esperado:
- Rol creado y visible en listado.
- "Permisos asignados" refleja cantidad seleccionada.
- "Empleados activos asignados" inicia en 0.

Resultado: [ ]

### 3) Crear rol global tenant
Pasos:
1. Mismo flujo de creación.
2. Elegir alcance "Todos los negocios del tenant".

Esperado:
- Rol visible en este negocio con etiqueta "Tenant".
- Puede asignarse a empleados según reglas existentes.

Resultado: [ ]

### 4) Editar rol con empleados activos asignados
Precondición:
- Tener un rol con al menos 1 empleado activo asignado.

Pasos:
1. Abrir "Editar" del rol.
2. Modificar nombre o permisos.

Esperado:
- Se muestra aviso de impacto indicando cantidad de empleados activos afectados.
- Guardado exitoso si no hay otra restricción.

Resultado: [ ]

### 5) Eliminar rol sin asignados
Pasos:
1. Seleccionar un rol sin empleados activos asignados.
2. Clic en "Eliminar" y confirmar.

Esperado:
- Eliminación exitosa.
- Rol desaparece del listado.

Resultado: [ ]

### 6) Eliminar rol con asignados activos (bloqueado)
Precondición:
- Rol con empleados activos asignados.

Pasos:
1. Intentar eliminar rol.

Esperado:
- Botón de eliminar deshabilitado en tarjeta/modal.
- Si se fuerza acción, backend devuelve error descriptivo con cantidad y negocios afectados.
- No se elimina el rol.

Resultado: [ ]

### 7) Roles de sistema no editables
Precondición:
- Existencia de rol con is_system_default = true.

Pasos:
1. Revisar tarjeta de rol sistema.

Esperado:
- Editar y Eliminar deshabilitados.

Resultado: [ ]

## Checklist funcional manual (Super Admin)

### 8) Navegación por tabs de tenant
Pasos:
1. Iniciar sesión como super admin.
2. Ir a /dashboard/admin/tenants.
3. Abrir detalle de un tenant.

Esperado:
- Se ven tabs: "Cuenta y Permisos", "Empleados por Negocio", "Roles por Negocio".

Resultado: [ ]

### 9) Gestión de roles por negocio en super admin
Pasos:
1. Entrar a tab "Roles por Negocio".
2. Seleccionar negocio en el selector.
3. Crear/editar/eliminar roles según casos 2-6.

Esperado:
- Reutiliza mismo comportamiento de tenant.
- Acciones permitidas por bypass de super admin en requirePermission.
- Sin APIs paralelas dedicadas a super admin.

Resultado: [ ]

## Checklist de no regresión RBAC

### 10) Endpoint de permisos por actor
Pasos:
1. Llamar /api/auth/my-permissions?businessId={id} con actor owner/super_admin.
2. Repetir con empleado.

Esperado:
- Owner y super admin reciben catálogo completo de permisos.
- Empleado recibe permisos efectivos según roles + overrides.

Resultado: [ ]

## Observaciones
- No se modificó migración existente.
- No se modificó flujo público de pedidos.
- No se agregaron librerías.
