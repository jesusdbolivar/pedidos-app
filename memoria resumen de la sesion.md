## Estado actual
- Paso terminado: build de Next.js en verde después de corregir tipos en inventory dashboard.
- Siguiente paso exacto: corregir todos los errores/warnings de `npm run lint` y volver a ejecutarlo hasta quedar limpio.

## Archivos creados/modificados
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-dashboard-client.tsx: tipado de handlers async ajustado a `Promise<void>` para compatibilidad con props de diálogos.
- /workspaces/devcontainers/pedidos-app/components/products/variants-client-manager.tsx: eliminación de recarga completa y actualización asíncrona vía callback `onUpdate`.
- /workspaces/devcontainers/pedidos-app/components/products/product-variants-sidepanel.tsx: refresco asíncrono por `refreshKey` y recarga silenciosa del panel sin recargar página.
- /workspaces/devcontainers/pedidos-app/supabase/migrations/20260314100000_fix_variant_delete_cascade.sql: trigger actualizado para permitir borrado de variantes con `ON DELETE SET NULL` sin romper snapshots históricos.

## Decisiones tomadas
- Mantener cambios de lint mínimos y localizados para evitar regresiones funcionales.
- Priorizar corrección de errores (`error`) y después warnings de hooks/estilo en la misma pasada.

## Pendientes bloqueantes
- Ninguno por ahora; pendiente solo aplicar y validar fixes de lint.

## Tipos/interfaces clave
- components/inventory/inventory-dashboard-client.tsx: props `onCreate` y `onSave` de diálogos esperan `() => Promise<void>`.
- components/products/product-variants-sidepanel.tsx: `PanelData` modela variantes, receta base y reglas de ingredientes/consumibles.
