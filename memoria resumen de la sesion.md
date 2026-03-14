// PASO 1 — Packaging resolution y deduccion consumibles
// Depende de: N/A
- Actualización actual: en selección pública de productos con variantes se implementará opción "Producto base" como primera variante seleccionable.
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
