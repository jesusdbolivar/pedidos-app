// PASO 1 — Packaging resolution y deduccion consumibles
// Depende de: N/A
// Es importado por: N/A

## Estado actual
- Sidebar del dashboard actualizado con UX final: botón X dentro del nav abierto y botón externo solo para abrir cuando está cerrado.
- Sidebar del dashboard actualizado: en desktop, al cerrar queda en modo colapsado con iconos visibles; en móvil se mantiene ocultamiento total.
- Siguiente paso exacto: validación visual/manual de interacción (tooltips por title, navegación y transición en resize).

- /workspaces/devcontainers/pedidos-app/components/layout/dashboard-nav.tsx: habilita toggle de sidebar en desktop + móvil con clases responsivas y estado compartido.
- /workspaces/devcontainers/pedidos-app/supabase/migrations/20260314090000_packaging_resolution.sql: agrega columnas de empaques, tabla de overrides y valida stock de consumibles en RPC.
- /workspaces/devcontainers/pedidos-app/supabase/migrations/20260314093000_inventory_manual_reversal.sql: permite transaction_type manual_reversal en inventory_transactions.
- /workspaces/devcontainers/pedidos-app/lib/inventory/packaging-resolution.ts: tipos de empaques y servicio de resolucion de empaques (dominio).
- Falta validar funcionalmente en navegador que el sidebar se pueda abrir/cerrar en desktop y que móvil conserve overlay/cierre por ruta.
- /workspaces/devcontainers/pedidos-app/lib/inventory/packaging-resolution.test.ts: tests unitarios del servicio de resolucion de empaques.
- Probar visualmente el toggle del sidebar en `components/layout/dashboard-nav.tsx` al cambiar entre viewport mobile/desktop y navegar rutas internas.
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
- /workspaces/devcontainers/pedidos-app/types/inventory-dashboard.ts: tipos compartidos para inventario, dashboard y props de tabs.
- /workspaces/devcontainers/pedidos-app/lib/inventory/fetch-inventory-data.ts: helper reutilizable que centraliza queries y mapeo de inventario.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-charts.tsx: 5 gráficos de inteligencia de inventario con skeleton/empty states.
- /workspaces/devcontainers/pedidos-app/components/businesses/business-detail-tabs.tsx: tabs Dashboard/Configuración con persistencia en URL por searchParams.
- /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/businesses/[businessId]/page.tsx: server component simplificado; fetch paralelo y render de tabs con Suspense.
- /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/businesses/[businessId]/inventory/page.tsx: mantiene ruta directa de inventario usando helper central.
- /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/businesses/[businessId]/page.tsx: restaurado como detalle general del negocio sin dashboard de inventario embebido.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-tabs.tsx: nuevo client component con tabs Dashboard/Configuración específicas de inventario.
- /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/businesses/[businessId]/inventory/page.tsx: ahora renderiza tabs de inventario con Suspense y searchParams.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-dashboard-client.tsx: reescrito con layout compacto, 3 modales internos, acciones por DropdownMenu y paginación local en auditoría.
- /workspaces/devcontainers/pedidos-app/app/api/inventory/transactions/route.ts: nuevo endpoint GET paginado para auditoría de inventario con validación de tenant.
- /workspaces/devcontainers/pedidos-app/components/inventory/inventory-dashboard-client.tsx: auditoría ahora usa fetch asíncrono por `page` y `pageSize` con fallback local.
- /workspaces/devcontainers/pedidos-app/components/layout/dashboard-nav.tsx: pendiente de ajuste para permitir colapsar/desplegar sidebar en escritorio.

## Decisiones tomadas
- Priorizar seguridad e aislamiento (RLS por business_id) antes de UX, para cumplir requisito multi-tenant del prompt.
- Mantener enfoque aditivo con nuevas migraciones en lugar de reescribir migraciones previas.
- Endurecer validación de variante/precio en la DB con trigger para no confiar en payload cliente.
- Mantener herencia por diseño sin duplicar filas en DB: mostrarla explícita en UI evita doble deducción de inventario y permite agregar solo diferenciales en variantes.
- Reutilizar la librería de gráficos existente (Recharts vía `components/ui/chart.tsx`) para mantener consistencia visual y técnica.
- Unificar el fetch de inventario en helper para evitar divergencia entre la ruta directa `/inventory` y la pestaña Configuración.
- Forzar únicamente tema moderno en gráficos nuevos (sin toggle clásico/moderno) para cumplir requerimiento de producto.
- Mantener estado de formularios en el componente padre para reutilizar la lógica previa sin duplicar server actions ni side effects.
- Reemplazar formularios inline por `Dialog` y acciones por `DropdownMenu` para reducir scroll y ancho de filas en mobile.
- Resolver la asincronía de auditoría sin romper API pública del componente: mantener prop `transactions` como fallback inicial y sincronizar desde endpoint en cliente.
- Para el sidebar de dashboard, usar un único estado de apertura y clases responsivas para soportar toggle tanto en móvil como en desktop.

## Pendientes bloqueantes
- Falta validar funcionalmente en navegador que el sidebar se pueda abrir/cerrar en desktop y que móvil conserve overlay/cierre por ruta.

## Punto de continuación exacto
- Implementar y probar toggle de sidebar en `components/layout/dashboard-nav.tsx` (botón visible en desktop + clases para colapso real).


## Tipos/interfaces clave
- lib/inventory/packaging-resolution.ts: OrderItem, PackagingPlan, PackagingGroup, VariantPackagingOverride, ProductPackagingRule, InsufficientStockError.
- types/database.ts: Tables<'product_variants'> y columnas snapshot de order_items (variant_id, variant_name_snapshot, unit_price_snapshot).
- types/database.ts: orders.fulfillment_type y tablas de inventario (ingredients, consumables, inventory_transactions, order_consumables).
- components/public-forms/ContactInfoSection.tsx: `onComplete` ahora incluye `fulfillment_type` tipado (`delivery|pickup|takeaway|dine_in`).
