// PASO 1 — Packaging resolution y deduccion consumibles
// Depende de: N/A
// Es importado por: N/A

## Estado actual
- Panel lateral de variantes ya implementado en la lista de productos sin navegación.
- Siguiente paso exacto: ocultar sección Receta e inventario cuando inventario esté inactivo y ajustar botón Guardar Cambios (negro + deshabilitado sin cambios).

## Archivos creados/modificados
- /workspaces/devcontainers/pedidos-app/memoria resumen de la sesion.md: memoria persistente de progreso para retomar sin pérdida de contexto.
- /workspaces/devcontainers/pedidos-app/supabase/migrations/20260314090000_packaging_resolution.sql: agrega columnas de empaques, tabla de overrides y valida stock de consumibles en RPC.
- /workspaces/devcontainers/pedidos-app/supabase/migrations/20260314093000_inventory_manual_reversal.sql: permite transaction_type manual_reversal en inventory_transactions.
- /workspaces/devcontainers/pedidos-app/lib/inventory/packaging-resolution.ts: tipos de empaques y servicio de resolucion de empaques (dominio).
- /workspaces/devcontainers/pedidos-app/app/actions/inventory.ts: refactor de deduccion de consumibles usando plan de empaques y error tipado.
- /workspaces/devcontainers/pedidos-app/lib/inventory/packaging-resolution.test.ts: tests unitarios del servicio de resolucion de empaques.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-dashboard-client.tsx: agrega etiqueta y badge para manual_reversal.
- /workspaces/devcontainers/pedidos-app/supabase/migrations/20260313002000_rls_and_order_items_guardrails.sql: políticas RLS por business_id y trigger DB para validar variante/precio/snapshots en order_items.
- /workspaces/devcontainers/pedidos-app/components/public-forms/ContactInfoSection.tsx: selector de fulfillment_type y sincronización de customer_data conservando compatibilidad.
- /workspaces/devcontainers/pedidos-app/components/public-forms/PublicOrderForm.tsx: uso estricto de fulfillment_type en creación de orders y en totales de delivery.
- /workspaces/devcontainers/pedidos-app/components/public-forms/ProductSelectionCustom.tsx: ahora soporta variantes (modal selector, claves productId::variantId y bloqueo de cantidad base para productos con variantes).
- /workspaces/devcontainers/pedidos-app/components/public-forms/PublicOrderForm.tsx: validación preventiva de variantes antes de continuar y antes de submit para evitar inserts inválidos en order_items.
- /workspaces/devcontainers/pedidos-app/components/public-forms/ProductSelection.tsx: UX reforzada en grid/list con botón explícito de seleccionar variante y fallback funcional en tarjetas sin imagen.
- /workspaces/devcontainers/pedidos-app/hooks/useInfiniteProducts.ts: cache de productos ahora fusiona datos frescos para no perder `variants` en productos ya cargados.
- /workspaces/devcontainers/pedidos-app/app/api/orders/update-status/route.ts: pre-chequeo de faltantes de inventario y respuesta 409 con detalle para bloqueo no obstructivo.
- /workspaces/devcontainers/pedidos-app/components/orders/order-status-admin.tsx: modal de faltantes con opción de proceder en negativo.
- /workspaces/devcontainers/pedidos-app/components/orders/orders-list.tsx: cambio de estado via API (sin bypass directo) y confirmación para continuar en negativo.
- /workspaces/devcontainers/pedidos-app/app/(public)/track/[orderNumber]/page.tsx: pasa businessId al componente de cambio de estado para permitir acceso directo a inventario.
- /workspaces/devcontainers/pedidos-app/app/actions/inventory-settings.ts: server action para guardar configuración de inventario visible.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-dashboard-client.tsx: centro visual de inventario (estado, deducción, alertas y ajustes manuales).
- /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/businesses/[businessId]/inventory/page.tsx: nueva página visible de inventario en dashboard.
- /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/businesses/[businessId]/page.tsx: acceso directo a Centro de Inventario en estadísticas y acciones rápidas.
- /workspaces/devcontainers/pedidos-app/components/products/product-list.tsx: accesos directos a Gestión de Variantes en menú y tarjetas de producto.
- /workspaces/devcontainers/pedidos-app/app/actions/product-recipe.ts: server actions para alta/baja de reglas de ingredientes y consumibles por producto/variante.
- /workspaces/devcontainers/pedidos-app/components/products/product-recipe-manager.tsx: UI de receta por alcance (base o variante) para consumos automáticos.
- /workspaces/devcontainers/pedidos-app/components/products/product-recipe-manager.tsx: ahora muestra reglas heredadas de base al ver una variante y marca esas reglas como solo lectura (badge “Heredado base”).
- /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/businesses/[businessId]/products/[productId]/variants/page.tsx: integra el gestor de receta junto al CRUD de variantes.

## Decisiones tomadas
- Priorizar seguridad e aislamiento (RLS por business_id) antes de UX, para cumplir requisito multi-tenant del prompt.
- Mantener enfoque aditivo con nuevas migraciones en lugar de reescribir migraciones previas.
- Endurecer validación de variante/precio en la DB con trigger para no confiar en payload cliente.
- Mantener herencia por diseño sin duplicar filas en DB: mostrarla explícita en UI evita doble deducción de inventario y permite agregar solo diferenciales en variantes.

## Pendientes bloqueantes
- Pendiente validar que no haya errores TS y decidir comando de tests.
- Pendiente ejecutar migracion y validar log de reversión manual en UI.
- Pendiente crear PackagingResolutionService y tests unitarios.
- Pendiente refactor de app/actions/inventory.ts para aplicar plan de consumibles en transaccion atomica.
- Falta ejecutar prueba funcional manual del caso de faltantes (confirmar 409, abrir modal, proceder en negativo y revisar ledger).
- Falta prueba funcional manual de deducción automática con reglas de receta por variante.
- Falta validar en navegador que el flujo de selección de variantes sea evidente y funcional en grid/list/custom en móvil y desktop.
- Falta validar UX del editor de receta para confirmar que la herencia base→variante quede explícita y no confunda con duplicación manual.
- Falta validar UX y lógica de exclusión de heredados por variante (caso: reemplazar pan base por pan premium en variante).
- Falta validar transición de estados no lineal (pending -> completed/delivered) para deducción de inventario y reversión.
- Falta validar transición cancelado -> deducible para confirmar re-deducción cuando la deducción previa fue revertida.
- Falta validar en logs los escenarios clave de transición (pending->completed, completed->cancelled, cancelled->confirmed).
- Falta validar visualmente en dashboard que el historial muestre movimientos por orden con fecha, tipo, item y notas.

## Punto de continuación exacto
- Implementar en `app/(dashboard)/dashboard/businesses/[businessId]/inventory/page.tsx` y `components/inventory/inventory-dashboard-client.tsx` una tabla de historial de movimientos de inventario.


## Tipos/interfaces clave
- lib/inventory/packaging-resolution.ts: OrderItem, PackagingPlan, PackagingGroup, VariantPackagingOverride, ProductPackagingRule, InsufficientStockError.
- types/database.ts: Tables<'product_variants'> y columnas snapshot de order_items (variant_id, variant_name_snapshot, unit_price_snapshot).
- types/database.ts: orders.fulfillment_type y tablas de inventario (ingredients, consumables, inventory_transactions, order_consumables).
- components/public-forms/ContactInfoSection.tsx: `onComplete` ahora incluye `fulfillment_type` tipado (`delivery|pickup|takeaway|dine_in`).
