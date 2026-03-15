-- PASO 5 — Extensión RBAC para módulo de pedidos
-- Depende de: /workspaces/devcontainers/pedidos-app/supabase/migrations/20260315090000_employees_rbac_multi_tenant.sql
-- Es importado por: /workspaces/devcontainers/pedidos-app/lib/rbac/require-permission.ts

INSERT INTO public.sys_modules (name, description, is_system)
VALUES ('orders', 'Gestión operativa de pedidos', true)
ON CONFLICT (name) DO UPDATE
SET description = EXCLUDED.description,
    is_system = true;

INSERT INTO public.permissions (module_id, action, codename, description, is_system)
SELECT m.id, v.action, v.codename, v.description, true
FROM public.sys_modules m
JOIN (
  VALUES
    ('orders', 'ver', 'orders.ver', 'Permite ver pedidos del negocio'),
    ('orders', 'crear', 'orders.crear', 'Permite crear pedidos del negocio'),
    ('orders', 'editar_estado', 'orders.editar_estado', 'Permite actualizar el estado de pedidos')
) AS v(module_name, action, codename, description)
  ON m.name = v.module_name
ON CONFLICT (codename) DO UPDATE
SET action = EXCLUDED.action,
    description = EXCLUDED.description,
    is_system = true,
    module_id = EXCLUDED.module_id;
