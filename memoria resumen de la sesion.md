## Estado actual
- Paso terminado: edición de ingredientes ahora permite cambiar nombre y tipo de unidad (g/ml/und); compilación TS validada.
- Siguiente paso exacto: validar en UI con datos reales y revisar si se desea evitar recarga completa tras guardar.

## Archivos creados/modificados
- /workspaces/devcontainers/pedidos-app/app/actions/inventory-catalog.ts: se ampliará con update/delete para ingredientes y consumibles.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-dashboard-client.tsx: se ampliará UI con diálogos de edición y confirmación de eliminación.
- /workspaces/devcontainers/pedidos-app/app/actions/inventory-catalog.ts: agregadas `updateIngredient`, `deleteIngredient`, `updateConsumable`, `deleteConsumable` con `revalidatePath`.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-dashboard-client.tsx: agregados `EditNameDialog` y `DeleteConfirmDialog`, estados/handlers y opciones en menú para editar/eliminar en ingredientes e insumos.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-dashboard-client.tsx: `EditNameDialog` extendido con selector opcional de tipo de unidad para ingredientes y guardado por `unitTypeId` seleccionado.

## Decisiones tomadas
- Reutilizar server actions en `app/actions/inventory-catalog.ts` para mantener permisos y revalidación centralizada.
- Mantener recarga por `window.location.reload()` en éxito para no introducir estado local complejo en este paso.

## Pendientes bloqueantes
- Ninguno; ajuste puntual de UI/estado para edición de tipo de unidad.

## Tipos/interfaces clave
- app/actions/inventory-catalog.ts: nuevos inputs `updateIngredient`, `deleteIngredient`, `updateConsumable`, `deleteConsumable`.
- components/inventory/inventory-dashboard-client.tsx: nuevos estados de edición/borrado para ingredientes y consumibles.
- components/inventory/inventory-dashboard-client.tsx: `EditNameDialogProps` y `DeleteConfirmDialogProps` para flujos de edición/eliminación.
- components/inventory/inventory-dashboard-client.tsx: `EditNameDialogProps` ahora acepta `unitTypes`, `selectedUnitTypeId`, `onUnitTypeChange` para edición de unidad en ingredientes.
