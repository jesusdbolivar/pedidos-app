## Estado actual
- Paso terminado: barras de scroll ocultas en modal de edición de órdenes (vertical y horizontal) manteniendo el scroll funcional.
- Siguiente paso exacto: validación visual manual en pantalla de pedidos para confirmar que el modal se desplaza sin mostrar barras.

## Archivos creados/modificados
- /workspaces/devcontainers/pedidos-app/app/actions/inventory-catalog.ts: se ampliará con update/delete para ingredientes y consumibles.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-dashboard-client.tsx: se ampliará UI con diálogos de edición y confirmación de eliminación.
- /workspaces/devcontainers/pedidos-app/app/actions/inventory-catalog.ts: agregadas `updateIngredient`, `deleteIngredient`, `updateConsumable`, `deleteConsumable` con `revalidatePath`.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-dashboard-client.tsx: agregados `EditNameDialog` y `DeleteConfirmDialog`, estados/handlers y opciones en menú para editar/eliminar en ingredientes e insumos.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-dashboard-client.tsx: `EditNameDialog` extendido con selector opcional de tipo de unidad para ingredientes y guardado por `unitTypeId` seleccionado.
- /workspaces/devcontainers/pedidos-app/components/orders/orders-list.tsx: agregado campo de búsqueda y filtros en consulta Supabase por `order_number` y claves de `form_data` para nombre/celular.
- /workspaces/devcontainers/pedidos-app/components/orders/orders-list.tsx: se extenderá con botón y flujo de creación rápida.
- /workspaces/devcontainers/pedidos-app/components/orders/quick-order-dialog.tsx: se creará diálogo de orden rápida reutilizando selección de productos y datos de contacto.
- /workspaces/devcontainers/pedidos-app/app/api/orders/create-quick/route.ts: se creará endpoint seguro para persistir orden rápida (orders + order_items).
- /workspaces/devcontainers/pedidos-app/components/public-forms/ContactInfoSection.tsx: se ajustará para modo de validación "solo nombre requerido" sin romper flujo público.
- /workspaces/devcontainers/pedidos-app/components/orders/quick-order-dialog.tsx: creado diálogo con pasos productos/contacto, integración de `ProductSelection` y `ContactInfoSection`, y submit a API interna.
- /workspaces/devcontainers/pedidos-app/app/api/orders/create-quick/route.ts: creado endpoint con auth, validación de pertenencia del negocio, cálculo de precios y creación transaccional defensiva (`orders` + `order_items`).
- /workspaces/devcontainers/pedidos-app/components/orders/orders-list.tsx: agregado botón "Nueva orden rápida" e integración del diálogo.
- /workspaces/devcontainers/pedidos-app/components/public-forms/ContactInfoSection.tsx: agregado prop `requiredMode` (`full` | `name-only`) para relajar validaciones y dejar obligatorio solo nombre en flujo interno.
- /workspaces/devcontainers/pedidos-app/components/orders/quick-order-dialog.tsx: agregada validación `validateVariantSelections` antes de avanzar y antes de crear pedido.
- /workspaces/devcontainers/pedidos-app/app/api/orders/create-quick/route.ts: agregada validación previa en servidor para bloquear productos con variantes activas sin `variant_id`.
- /workspaces/devcontainers/pedidos-app/components/orders/order-details-dialog.tsx: se ajustará overflow para no mostrar scrollbars durante edición.
- /workspaces/devcontainers/pedidos-app/components/orders/order-details-dialog.tsx: aplicado `scrollbar-hide` y `overflow-x-hidden` en contenedores del modal de detalle/edición.

## Decisiones tomadas
- Reutilizar server actions en `app/actions/inventory-catalog.ts` para mantener permisos y revalidación centralizada.
- Mantener recarga por `window.location.reload()` en éxito para no introducir estado local complejo en este paso.
- En órdenes, implementar búsqueda server-side con `ilike` + `or(...)` sobre `order_number` y rutas JSON de `form_data` para no limitar el filtro a la página actual.
- Reutilizar `ProductSelection` y `ContactInfoSection` para evitar duplicar UX y asegurar consistencia de captura de datos.
- Mover la creación real al backend (`/api/orders/create-quick`) para mantener validaciones y cálculo de totales del lado servidor.
- Mantener `ContactInfoSection` en modo `full` por defecto para no alterar el flujo público existente; usar `name-only` solo en orden rápida interna.

## Pendientes bloqueantes
- Ninguno de compilación; pendiente revisar comportamiento visual del modal de edición tras ocultar scrollbars.

## Tipos/interfaces clave
- app/actions/inventory-catalog.ts: nuevos inputs `updateIngredient`, `deleteIngredient`, `updateConsumable`, `deleteConsumable`.
- components/inventory/inventory-dashboard-client.tsx: nuevos estados de edición/borrado para ingredientes y consumibles.
- components/inventory/inventory-dashboard-client.tsx: `EditNameDialogProps` y `DeleteConfirmDialogProps` para flujos de edición/eliminación.
- components/inventory/inventory-dashboard-client.tsx: `EditNameDialogProps` ahora acepta `unitTypes`, `selectedUnitTypeId`, `onUnitTypeChange` para edición de unidad en ingredientes.
- components/orders/orders-list.tsx: nuevo estado `searchTerm` y ref `searchTermRef` para aplicar búsqueda estable durante refresh/realtime.
- app/api/orders/create-quick/route.ts: payload con `formId`, `businessId`, `selectedProducts` y `customerData`.
- components/public-forms/ContactInfoSection.tsx: nuevo modo opcional para relajar validaciones y dejar solo `nombre` como requerido.
- components/orders/quick-order-dialog.tsx: `QuickOrderDialogProps` y `FormValues` para coordinar steps y envío.
