# Plan Arquitectónico: Gestión de Empleados y RBAC Multi-Tenant

## 0. Análisis del Estado Actual

Tras analizar el código fuente (`types/database.ts`, `lib/auth-server.ts`), la estructura actual del sistema es la siguiente:

1. **Modelo de Owner/Tenant:** El sistema asocia a cada usuario que se registra (`auth.users`) con un registro en la tabla `tenants`, compartiendo el mismo ID (`id = auth.users.id`). Este `tenant` representa la cuenta principal (el dueño/propietario).
2. **Negocios (Businesses):** Un `tenant` puede tener múltiples registros en la tabla `businesses` (vinculo `tenant_id`). Las entidades operativas (inventario, categorías, etc.) están vinculadas al `business_id` y al `tenant_id`.
3. **Autenticación (Supabase Auth):** Actualmente la autenticación fluye únicamente a través de la cuenta principal del `tenant`. No existe un modelo para usuarios delegados (empleados).
4. **Dashboard y Flujo Público:** Las rutas de gestión dependen de validar que el usuario conectado es el `tenant` propietario de la información. El flujo público consulta la información usando identificadores públicos (como el `slug` del negocio) y no debe contaminarse con lógica de sesión administrativa.

---

## 📦 MÓDULO 1 — Gestión de Empleados por Negocio

### 1.1 Decisiones de Diseño

Para manejar empleados que se autentican con *nombre (o usuario) y contraseña*, en lugar de forzarlos a tener un correo válido en Supabase Auth, se presentan dos posibles enfoques:
- **Opción A (Recomendada):** Mantenerlos en Supabase Auth generando correos sintácticos deterministas. **El correo se genera una sola vez** al crear el usuario en `auth.users` con el formato inmutable: `emp_{employee_uuid}@internal.{tenant_id}.local`. Esto evita depender del `slug` del negocio que podría cambiar en el futuro.
- **Opción B (Custom Auth):** Crear una tabla `employees` con contraseñas hasheadas (usando bcrypt en el backend edge/Node) e implementando un inicio de sesión que firme JWTs personalizados legibles por el middleware de Supabase.

Dado que estamos en un entorno Supabase, la **Opción A** es la más robusta porque el middleware y RLS (Row Level Security) actuales del proyecto confían en `auth.uid()`.

### 1.2 Estructura de Datos (Tablas nuevas)

```sql
-- Tabla base de empleado (perfil del empleado independiente del negocio origen)
CREATE TABLE employees (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  username VARCHAR(50) NOT NULL, -- Para login ("cajero1")
  created_by UUID REFERENCES tenants(id), -- Tenant que lo creó (Opción para auditoría de creación)
  created_at TIMESTAMPTZ DEFAULT NOW(),
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  UNIQUE(tenant_id, username) -- Username único dentro del tenant
);

-- Tabla pivote: Relación Empleado <-> Negocio (Para soportar herencia)
CREATE TABLE business_employees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
  employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
  is_owner_created BOOLEAN DEFAULT true, -- Diferencia al empleado nativo del heredado
  status VARCHAR(50) DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(business_id, employee_id)
);
```

### 1.3 Lógica de Negocio y Herencia

- **Empleado Propietario (Nativo):** Un empleado creado directamente desde el dashboard de un negocio. Su campo `is_owner_created = true` en la relación `business_employees`.
- **Empleado Heredado:** Si el `tenant` (dueño de varios negocios) necesita al mismo empleado en otro de sus negocios, simplemente inserta un registro en `business_employees` para el negocio destino (`is_owner_created = false`). 
- **Desvinculación:** Si un negocio elimina a un empleado heredado, simplemente se elimina (soft delete o hard delete) su registro de `business_employees`. El empleado en sí (`employees` y `auth.users`) se conserva intacto, por ende no afecta al negocio origen. Si un empleado es eliminado globalmente por el tenant, se elimina de `auth.users` y caen en cascada todas sus participaciones.

### 1.4 Autenticación de Empleado y Manejo de Sesiones

Para el login de empleados en un negocio específico se requerirá:
1. **Endpoint de Login Multi-Tenant:**
   El empleado ingresará: `slug` del negocio (para identificar el tenant y el contexto), `username` y `password`.
2. El backend buscará el registro en la tabla `employees` cruzando `username` y el `tenant_id` inferido del negocio.
3. Transformará el intento a un login nativo de Supabase Auth usando la generación determinista de correo (ej: `emp_{uuid}@internal.{tenant_id}.local`).
4. **Contexto de Sesión:** Al validar el token, la sesión debe tener consciencia del negocio activo. El `business_id` se almacenará explícitamente, ya sea como un *claim* en el JWT mediante un **hook nativo de Supabase** (`custom_access_token_hook`), o a través de una cookie HttpOnly separada gestionada por el Middleware de Next.js. Esto asegura el aislamiento estricto entre negocios.
5. **Invalidación de Sesiones:** El sistema implementará un Trigger en BD o una Edge Function de tal forma que, al actualizar el estado de un empleado a `suspended` en la tabla `employees`, se invaliden o revoquen inmediatamente sus sesiones activas en `auth.users`, expulsándolo del sistema.

---

## 🔐 MÓDULO 2 — Sistema de Roles, Permisos y Acciones (RBAC Dinámico)

⚠️ **Restricción:** Todo este esquema se evalúa a nivel de API/Middleware/Server Actions en el contexto del módulo administrativo `(dashboard)`. El flujo público `(public)` no requerirá RBAC.

### 2.1 Filosofía y Estructura de Datos

El sistema debe ser 100% dinámico apoyado por la BD.

```sql
-- Módulos del sistema (Inventario, Reportes, Configuración, etc.)
CREATE TABLE sys_modules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(50) UNIQUE NOT NULL, -- ej: "business", "inventory"
  description TEXT,
  is_system BOOLEAN DEFAULT false -- Si es true, la migración lo siembra y el usuario no lo puede borrar
);

-- Permisos/Acciones atómicas por módulo
CREATE TABLE permissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  module_id UUID REFERENCES sys_modules(id) ON DELETE CASCADE,
  action VARCHAR(50) NOT NULL, -- ej: "ver", "crear", "editar", "eliminar"
  codename VARCHAR(100) UNIQUE NOT NULL, -- ej: "inventory.crear"
  description TEXT,
  is_system BOOLEAN DEFAULT false
);

-- Semilla inicial en migración (ejemplo conceptual)
-- INSERT INTO sys_modules (name, is_system) VALUES ('business', true), ('inventory', true), ('employees', true), ('roles', true), ('reports', true);

-- Roles (Creados por y para el Tenant, o globales por defecto)
CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  business_id UUID REFERENCES businesses(id) ON DELETE CASCADE, -- NULL = disponible para todos los negocios del tenant
  name VARCHAR(100) NOT NULL, -- ej: "Cajero Principal"
  is_system_default BOOLEAN DEFAULT false, -- Roles base que el sistema seed-ea (no editables)
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT chk_scope CHECK (tenant_id IS NOT NULL) -- Siempre debe pertenecer al menos a un tenant
);

-- Relación Rol <-> Permisos
CREATE TABLE role_permissions (
  role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
  permission_id UUID REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

-- Relación Empleado <-> Rol (dentro del contexto de un Negocio)
-- Esto permite que el mismo empleado tenga Rol de "Gerente" en Negocio A y "Cajero" en Negocio B
CREATE TABLE business_employee_roles (
  business_employee_id UUID REFERENCES business_employees(id) ON DELETE CASCADE,
  role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
  PRIMARY KEY (business_employee_id, role_id)
);

-- Excepciones: Permisos directos al empleado (override) para un negocio específico
CREATE TABLE business_employee_permissions (
  business_employee_id UUID REFERENCES business_employees(id) ON DELETE CASCADE,
  permission_id UUID REFERENCES permissions(id) ON DELETE CASCADE,
  is_revoked BOOLEAN DEFAULT false, -- Si es true, se le niega aunque su Rol lo permita (override negativo)
  PRIMARY KEY (business_employee_id, permission_id)
);
```

### 2.2 Granularidad por Módulo

De acuerdo al código fuente (`app/(dashboard)/...`, `actions/...`), defino los módulos iniciales y sus acciones:

| Módulo (`module_name`) | Acciones Posibles (`action`) | Codename de Permiso |
| :--- | :--- | :--- |
| **Negocio** (`business`) | `ver`, `editar` | `business.ver`, `business.editar` |
| **Inventario** (`inventory`) | `ver`, `crear`, `editar`, `eliminar`, `ajustar_stock` | `inventory.ver`, `inventory.crear`, etc. |
| **Empleados** (`employees`) | `ver`, `crear`, `editar`, `eliminar`, `heredar` | `employees.ver`, `employees.crear`, etc. |
| **Roles** (`roles`) | `ver`, `crear`, `editar`, `eliminar`, `asignar` | `roles.ver`, `roles.crear`, etc. |
| **Reportes** (`reports`) | `ver`, `exportar` | `reports.ver`, `reports.exportar` |

*(La tabla `permissions` actuará como fuente de verdad en el catálogo general, y el Tenant armará sus Roles usando estos bloques).*

### 2.3 Seguridad y Evaluación (El MiddleWare y los Guards)

**Estrategia de Evaluación en Backend (Fuente de Verdad):**
No confiaremos el volumen de permisos en un JWT pesado. En su lugar, el backend evaluará bajo demanda aprovechando el ciclo de vida de React Server Components:

```typescript
// lib/rbac/require-permission.ts
type PermissionContext = {
  userId: string;       // auth.uid()
  businessId: string;   // Del contexto de sesión activo
  codename: string;     // Ej: "inventory.crear"
};

type PermissionResult =
  | { authorized: true }
  | { authorized: false; reason: 'no_session' | 'not_employee' | 'permission_denied' };

export async function requirePermission(ctx: PermissionContext): Promise<PermissionResult> {
  // Implementación de validación
}
```

**Memoización y Optimización (Caché):**
Para evitar múltiples llamadas a la base de datos dentro del mismo ciclo de renderización del servidor, usaremos la caché por request de React (`cache()`). Si el guard `requirePermission()` y varios componentes UI consultan los permisos en la misma visita, la consulta SQL ocurrirá solo una vez.

```typescript
import { cache } from 'react';

export const getEmployeePermissions = cache(async (employeeId: string, businessId: string) => {
  // Una sola consulta a BD por render cycle. 
  // Retorna el array cruzado de los permisos procedentes de roles y excepciones.
});
```

**Lógica de Evaluación:**
1. **El Super-Admin Implícito (Owner Bypass):** Se documenta explícitamente que el Tenant propietario de la cuenta matriz es el administrador supremo. Si `auth.uid() === business.tenant_id` (o el usuario tiene un flag de super admin), la función `requirePermission()` retorna siempre `{ authorized: true }` de forma inmediata sin consultar las tablas transaccionales de RBAC.
2. **Empleados (Role Check):** Para el empleado, se llama a `getEmployeePermissions()` (memoizado). Se suman todos los permisos de `business_employee_roles`, más los *overrides* otorgados directamente, y se extirpan las excepciones explícitamente revocadas (`is_revoked = true`).

### 2.4 Obligatoriedad de Políticas RLS y Seguridad Inicial

**Importante:** Antes de iniciar cualquier implementación de interfaces o endpoints, será **obligatorio formular y aplicar las políticas RLS (Row Level Security)** sobre estas nuevas tablas en la base de datos de Supabase. 

Ninguna tabla del sistema debe poder ser leída o alterada indiscriminadamente. Cada tabla (`employees`, `business_employees`, `roles`, etc.) requerirá políticas estrictas que validen el acceso solo si el `auth.uid()` corresponde al tenant propietario o a un empleado debidamente autorizado para esa acción específica.

**Principio del Mínimo Privilegio:** 
Un registro en `business_employees` que no tenga registros correspondientes en `business_employee_roles` devolverá una lista vacía de permisos funcionales. El empleado simplemente podrá loguearse al negocio, pero no verá módulos si la UI lo bloquea ni podrá hacer acciones si intenta llamar la API (responderá con un `403 Forbidden`).

**Seguridad y Frontend:**
Por UI/UX, el frontend consultará un endpoint `/api/auth/my-permissions?businessId=...` al cargar el dashboard para ocultar menús ("optimistic hiding"), pero la validación real la hace siempre el Server Action (`app/actions/...`) llamando a `requirePermission()`.
