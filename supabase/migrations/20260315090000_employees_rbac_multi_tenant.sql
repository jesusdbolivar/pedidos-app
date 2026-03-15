-- PASO 1 — Base de datos de empleados y RBAC multi-tenant
-- Depende de: /workspaces/devcontainers/pedidos-app/supabase/migrations/20260314100000_fix_variant_delete_cascade.sql
-- Es importado por: /workspaces/devcontainers/pedidos-app/lib/rbac/require-permission.ts

CREATE TABLE IF NOT EXISTS public.employees (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  username VARCHAR(50) NOT NULL,
  created_by UUID REFERENCES public.tenants(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  UNIQUE (tenant_id, username)
);

CREATE TABLE IF NOT EXISTS public.business_employees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  is_owner_created BOOLEAN NOT NULL DEFAULT true,
  status VARCHAR(50) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, employee_id)
);

CREATE TABLE IF NOT EXISTS public.sys_modules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(50) UNIQUE NOT NULL,
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  module_id UUID NOT NULL REFERENCES public.sys_modules(id) ON DELETE CASCADE,
  action VARCHAR(50) NOT NULL,
  codename VARCHAR(100) UNIQUE NOT NULL,
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  business_id UUID REFERENCES public.businesses(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  is_system_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_roles_scope CHECK (tenant_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.business_employee_roles (
  business_employee_id UUID NOT NULL REFERENCES public.business_employees(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  PRIMARY KEY (business_employee_id, role_id)
);

CREATE TABLE IF NOT EXISTS public.business_employee_permissions (
  business_employee_id UUID NOT NULL REFERENCES public.business_employees(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  is_revoked BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (business_employee_id, permission_id)
);

CREATE INDEX IF NOT EXISTS idx_employees_tenant_id ON public.employees (tenant_id);
CREATE INDEX IF NOT EXISTS idx_employees_tenant_username ON public.employees (tenant_id, username);
CREATE INDEX IF NOT EXISTS idx_business_employees_business_id ON public.business_employees (business_id);
CREATE INDEX IF NOT EXISTS idx_business_employees_employee_id ON public.business_employees (employee_id);
CREATE INDEX IF NOT EXISTS idx_permissions_module_id ON public.permissions (module_id);
CREATE INDEX IF NOT EXISTS idx_roles_tenant_id ON public.roles (tenant_id);
CREATE INDEX IF NOT EXISTS idx_roles_business_id ON public.roles (business_id);
CREATE INDEX IF NOT EXISTS idx_bep_permission_id ON public.business_employee_permissions (permission_id);
CREATE INDEX IF NOT EXISTS idx_ber_role_id ON public.business_employee_roles (role_id);

ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sys_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_employee_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_employee_permissions ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.employee_login_email(p_employee_id UUID, p_tenant_id UUID)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT 'emp_' || p_employee_id::text || '@internal.' || p_tenant_id::text || '.local';
$$;

CREATE OR REPLACE FUNCTION public.current_business_employee_id(p_business_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS UUID
LANGUAGE SQL
STABLE
AS $$
  SELECT be.id
  FROM public.business_employees be
  WHERE be.business_id = p_business_id
    AND be.employee_id = p_user_id
    AND be.status = 'active'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_employee_permissions(p_user_id UUID, p_business_id UUID)
RETURNS TABLE (codename TEXT)
LANGUAGE SQL
STABLE
AS $$
  WITH selected_business AS (
    SELECT id, tenant_id
    FROM public.businesses
    WHERE id = p_business_id
  ),
  owner_bypass AS (
    SELECT 1 AS ok
    FROM selected_business sb
    WHERE sb.tenant_id = p_user_id
  ),
  business_employee AS (
    SELECT be.id
    FROM public.business_employees be
    JOIN public.employees e ON e.id = be.employee_id
    JOIN selected_business sb ON sb.id = be.business_id AND sb.tenant_id = e.tenant_id
    WHERE be.employee_id = p_user_id
      AND be.status = 'active'
      AND e.status = 'active'
    LIMIT 1
  ),
  role_based AS (
    SELECT p.codename
    FROM business_employee be
    JOIN public.business_employee_roles ber ON ber.business_employee_id = be.id
    JOIN public.role_permissions rp ON rp.role_id = ber.role_id
    JOIN public.permissions p ON p.id = rp.permission_id
  ),
  direct_overrides AS (
    SELECT p.codename, bep.is_revoked
    FROM business_employee be
    JOIN public.business_employee_permissions bep ON bep.business_employee_id = be.id
    JOIN public.permissions p ON p.id = bep.permission_id
  )
  SELECT DISTINCT perms.codename
  FROM (
    SELECT codename FROM role_based
    UNION
    SELECT codename FROM direct_overrides WHERE is_revoked = false
  ) AS perms
  WHERE NOT EXISTS (
    SELECT 1
    FROM direct_overrides d
    WHERE d.codename = perms.codename
      AND d.is_revoked = true
  )
  UNION
  SELECT p.codename
  FROM owner_bypass
  CROSS JOIN public.permissions p;
$$;

CREATE OR REPLACE FUNCTION public.has_permission(p_user_id UUID, p_business_id UUID, p_codename TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.get_employee_permissions(p_user_id, p_business_id)
    WHERE codename = p_codename
  );
$$;

CREATE OR REPLACE FUNCTION public.resolve_employee_login(p_business_slug TEXT, p_username TEXT)
RETURNS TABLE (
  employee_id UUID,
  tenant_id UUID,
  business_id UUID,
  generated_email TEXT,
  employee_status TEXT,
  business_employee_status TEXT
)
LANGUAGE SQL
STABLE
AS $$
  SELECT
    e.id AS employee_id,
    e.tenant_id,
    b.id AS business_id,
    public.employee_login_email(e.id, e.tenant_id) AS generated_email,
    e.status::text AS employee_status,
    be.status::text AS business_employee_status
  FROM public.businesses b
  JOIN public.business_employees be ON be.business_id = b.id
  JOIN public.employees e ON e.id = be.employee_id
  WHERE b.slug = p_business_slug
    AND e.username = p_username
  ORDER BY be.created_at ASC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.sync_employee_auth_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  IF NEW.status = 'suspended' THEN
    UPDATE auth.users
    SET banned_until = NOW() + INTERVAL '100 years'
    WHERE id = NEW.id;

    IF to_regclass('auth.sessions') IS NOT NULL THEN
      DELETE FROM auth.sessions WHERE user_id = NEW.id;
    END IF;
  ELSE
    UPDATE auth.users
    SET banned_until = NULL
    WHERE id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_employee_auth_status ON public.employees;
CREATE TRIGGER trg_sync_employee_auth_status
AFTER UPDATE OF status ON public.employees
FOR EACH ROW
EXECUTE FUNCTION public.sync_employee_auth_status();

DROP POLICY IF EXISTS "Users can view employees in their tenant" ON public.employees;
CREATE POLICY "Users can view employees in their tenant"
ON public.employees FOR SELECT
USING (
  tenant_id = auth.uid()
  OR id = auth.uid()
);

DROP POLICY IF EXISTS "Owners can manage employees in their tenant" ON public.employees;
CREATE POLICY "Owners can manage employees in their tenant"
ON public.employees FOR ALL
USING (tenant_id = auth.uid())
WITH CHECK (tenant_id = auth.uid());

DROP POLICY IF EXISTS "Users can view business employees in their tenant" ON public.business_employees;
CREATE POLICY "Users can view business employees in their tenant"
ON public.business_employees FOR SELECT
USING (
  business_id IN (
    SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
  )
  OR employee_id = auth.uid()
);

DROP POLICY IF EXISTS "Owners can manage business employees in their tenant" ON public.business_employees;
CREATE POLICY "Owners can manage business employees in their tenant"
ON public.business_employees FOR ALL
USING (
  business_id IN (
    SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
  )
)
WITH CHECK (
  business_id IN (
    SELECT id FROM public.businesses WHERE tenant_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Authenticated users can view system modules" ON public.sys_modules;
CREATE POLICY "Authenticated users can view system modules"
ON public.sys_modules FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "Service role can manage system modules" ON public.sys_modules;
CREATE POLICY "Service role can manage system modules"
ON public.sys_modules FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated users can view permissions catalog" ON public.permissions;
CREATE POLICY "Authenticated users can view permissions catalog"
ON public.permissions FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "Service role can manage permissions catalog" ON public.permissions;
CREATE POLICY "Service role can manage permissions catalog"
ON public.permissions FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Users can view roles in their tenant" ON public.roles;
CREATE POLICY "Users can view roles in their tenant"
ON public.roles FOR SELECT
USING (
  tenant_id = auth.uid()
  OR id IN (
    SELECT ber.role_id
    FROM public.business_employee_roles ber
    JOIN public.business_employees be ON be.id = ber.business_employee_id
    WHERE be.employee_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Owners can manage roles in their tenant" ON public.roles;
CREATE POLICY "Owners can manage roles in their tenant"
ON public.roles FOR ALL
USING (tenant_id = auth.uid())
WITH CHECK (tenant_id = auth.uid());

DROP POLICY IF EXISTS "Users can view role permissions in their tenant" ON public.role_permissions;
CREATE POLICY "Users can view role permissions in their tenant"
ON public.role_permissions FOR SELECT
USING (
  role_id IN (
    SELECT r.id FROM public.roles r WHERE r.tenant_id = auth.uid()
  )
  OR role_id IN (
    SELECT ber.role_id
    FROM public.business_employee_roles ber
    JOIN public.business_employees be ON be.id = ber.business_employee_id
    WHERE be.employee_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Owners can manage role permissions in their tenant" ON public.role_permissions;
CREATE POLICY "Owners can manage role permissions in their tenant"
ON public.role_permissions FOR ALL
USING (
  role_id IN (
    SELECT r.id FROM public.roles r WHERE r.tenant_id = auth.uid()
  )
)
WITH CHECK (
  role_id IN (
    SELECT r.id FROM public.roles r WHERE r.tenant_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Users can view business employee roles in their tenant" ON public.business_employee_roles;
CREATE POLICY "Users can view business employee roles in their tenant"
ON public.business_employee_roles FOR SELECT
USING (
  business_employee_id IN (
    SELECT be.id
    FROM public.business_employees be
    JOIN public.businesses b ON b.id = be.business_id
    WHERE b.tenant_id = auth.uid() OR be.employee_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Owners can manage business employee roles in their tenant" ON public.business_employee_roles;
CREATE POLICY "Owners can manage business employee roles in their tenant"
ON public.business_employee_roles FOR ALL
USING (
  business_employee_id IN (
    SELECT be.id
    FROM public.business_employees be
    JOIN public.businesses b ON b.id = be.business_id
    WHERE b.tenant_id = auth.uid()
  )
)
WITH CHECK (
  business_employee_id IN (
    SELECT be.id
    FROM public.business_employees be
    JOIN public.businesses b ON b.id = be.business_id
    WHERE b.tenant_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Users can view business employee permissions in their tenant" ON public.business_employee_permissions;
CREATE POLICY "Users can view business employee permissions in their tenant"
ON public.business_employee_permissions FOR SELECT
USING (
  business_employee_id IN (
    SELECT be.id
    FROM public.business_employees be
    JOIN public.businesses b ON b.id = be.business_id
    WHERE b.tenant_id = auth.uid() OR be.employee_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Owners can manage business employee permissions in their tenant" ON public.business_employee_permissions;
CREATE POLICY "Owners can manage business employee permissions in their tenant"
ON public.business_employee_permissions FOR ALL
USING (
  business_employee_id IN (
    SELECT be.id
    FROM public.business_employees be
    JOIN public.businesses b ON b.id = be.business_id
    WHERE b.tenant_id = auth.uid()
  )
)
WITH CHECK (
  business_employee_id IN (
    SELECT be.id
    FROM public.business_employees be
    JOIN public.businesses b ON b.id = be.business_id
    WHERE b.tenant_id = auth.uid()
  )
);

INSERT INTO public.sys_modules (name, description, is_system)
VALUES
  ('business', 'Gestión del negocio', true),
  ('inventory', 'Inventario y catálogo', true),
  ('employees', 'Gestión de empleados', true),
  ('roles', 'Gestión de roles y asignaciones', true),
  ('reports', 'Reportería y exportaciones', true)
ON CONFLICT (name) DO UPDATE
SET description = EXCLUDED.description,
    is_system = true;

INSERT INTO public.permissions (module_id, action, codename, description, is_system)
SELECT m.id, v.action, v.codename, v.description, true
FROM public.sys_modules m
JOIN (
  VALUES
    ('business', 'ver', 'business.ver', 'Permite ver información del negocio'),
    ('business', 'editar', 'business.editar', 'Permite editar información del negocio'),

    ('inventory', 'ver', 'inventory.ver', 'Permite ver inventario'),
    ('inventory', 'crear', 'inventory.crear', 'Permite crear elementos de inventario'),
    ('inventory', 'editar', 'inventory.editar', 'Permite editar elementos de inventario'),
    ('inventory', 'eliminar', 'inventory.eliminar', 'Permite eliminar elementos de inventario'),
    ('inventory', 'ajustar_stock', 'inventory.ajustar_stock', 'Permite ajustar stock manualmente'),

    ('employees', 'ver', 'employees.ver', 'Permite ver empleados'),
    ('employees', 'crear', 'employees.crear', 'Permite crear empleados'),
    ('employees', 'editar', 'employees.editar', 'Permite editar empleados'),
    ('employees', 'eliminar', 'employees.eliminar', 'Permite eliminar empleados'),
    ('employees', 'heredar', 'employees.heredar', 'Permite heredar empleados entre negocios'),

    ('roles', 'ver', 'roles.ver', 'Permite ver roles'),
    ('roles', 'crear', 'roles.crear', 'Permite crear roles'),
    ('roles', 'editar', 'roles.editar', 'Permite editar roles'),
    ('roles', 'eliminar', 'roles.eliminar', 'Permite eliminar roles'),
    ('roles', 'asignar', 'roles.asignar', 'Permite asignar roles'),

    ('reports', 'ver', 'reports.ver', 'Permite ver reportes'),
    ('reports', 'exportar', 'reports.exportar', 'Permite exportar reportes')
) AS v(module_name, action, codename, description)
  ON m.name = v.module_name
ON CONFLICT (codename) DO UPDATE
SET action = EXCLUDED.action,
    description = EXCLUDED.description,
    is_system = true,
    module_id = EXCLUDED.module_id;
