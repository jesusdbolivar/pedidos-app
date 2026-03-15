## Estado actual
- Paso terminado: búsqueda en módulo de órdenes agregada para código de orden, nombre y celular de cliente.
- Siguiente paso exacto: validar funcionalmente en UI con datos reales que los filtros JSON del `form_data` cubran todas las variantes de campos.

## Archivos creados/modificados
- /workspaces/devcontainers/pedidos-app/app/actions/inventory-catalog.ts: se ampliará con update/delete para ingredientes y consumibles.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-dashboard-client.tsx: se ampliará UI con diálogos de edición y confirmación de eliminación.
- /workspaces/devcontainers/pedidos-app/app/actions/inventory-catalog.ts: agregadas `updateIngredient`, `deleteIngredient`, `updateConsumable`, `deleteConsumable` con `revalidatePath`.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-dashboard-client.tsx: agregados `EditNameDialog` y `DeleteConfirmDialog`, estados/handlers y opciones en menú para editar/eliminar en ingredientes e insumos.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-dashboard-client.tsx: `EditNameDialog` extendido con selector opcional de tipo de unidad para ingredientes y guardado por `unitTypeId` seleccionado.
- /workspaces/devcontainers/pedidos-app/components/orders/orders-list.tsx: agregado campo de búsqueda y filtros en consulta Supabase por `order_number` y claves de `form_data` para nombre/celular.

## Decisiones tomadas
- Reutilizar server actions en `app/actions/inventory-catalog.ts` para mantener permisos y revalidación centralizada.
- Mantener recarga por `window.location.reload()` en éxito para no introducir estado local complejo en este paso.
- En órdenes, implementar búsqueda server-side con `ilike` + `or(...)` sobre `order_number` y rutas JSON de `form_data` para no limitar el filtro a la página actual.

## Pendientes bloqueantes
- Ninguno de compilación; riesgo funcional: algunos tenants pueden usar claves distintas en `form_data` y requerir ampliar el `or(...)`.

## Tipos/interfaces clave
- app/actions/inventory-catalog.ts: nuevos inputs `updateIngredient`, `deleteIngredient`, `updateConsumable`, `deleteConsumable`.
- components/inventory/inventory-dashboard-client.tsx: nuevos estados de edición/borrado para ingredientes y consumibles.
- components/inventory/inventory-dashboard-client.tsx: `EditNameDialogProps` y `DeleteConfirmDialogProps` para flujos de edición/eliminación.
- components/inventory/inventory-dashboard-client.tsx: `EditNameDialogProps` ahora acepta `unitTypes`, `selectedUnitTypeId`, `onUnitTypeChange` para edición de unidad en ingredientes.
- components/orders/orders-list.tsx: nuevo estado `searchTerm` y ref `searchTermRef` para aplicar búsqueda estable durante refresh/realtime.
