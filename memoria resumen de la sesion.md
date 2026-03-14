## Estado actual
- Paso terminado: lint en verde tras corregir errores/warnings en acciones, inventario, órdenes, variantes y formularios.
- Siguiente paso exacto: rediseñar gráfico de "Top ítems más consumidos" para usar una métrica homogénea y comparable.

## Archivos creados/modificados
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-dashboard-client.tsx: tipado de handlers async ajustado a `Promise<void>` para compatibilidad con props de diálogos.
- /workspaces/devcontainers/pedidos-app/components/products/variants-client-manager.tsx: eliminación de recarga completa y actualización asíncrona vía callback `onUpdate`.
- /workspaces/devcontainers/pedidos-app/components/products/product-variants-sidepanel.tsx: refresco asíncrono por `refreshKey` y recarga silenciosa del panel sin recargar página.
- /workspaces/devcontainers/pedidos-app/supabase/migrations/20260314100000_fix_variant_delete_cascade.sql: trigger actualizado para permitir borrado de variantes con `ON DELETE SET NULL` sin romper snapshots históricos.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-charts.tsx: pendiente cambiar gráfico de consumo por métrica homogénea basada en frecuencia.

## Decisiones tomadas
- Mantener cambios de lint mínimos y localizados para evitar regresiones funcionales.
- Priorizar corrección de errores (`error`) y después warnings de hooks/estilo en la misma pasada.
- Para el ranking de inventario, evitar agregación por cantidad cuando mezcla unidades heterogéneas; preferir frecuencia de deducciones por ítem.

## Pendientes bloqueantes
- Ninguno; aplicar cambio de visualización y validar compilación/lint.

## Tipos/interfaces clave
- components/inventory/inventory-dashboard-client.tsx: props `onCreate` y `onSave` de diálogos esperan `() => Promise<void>`.
- components/products/product-variants-sidepanel.tsx: `PanelData` modela variantes, receta base y reglas de ingredientes/consumibles.
