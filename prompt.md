# 🧠 PROMPT PARA AGENTE — Variantes de Producto + Módulo de Inventario Completo

---

## 🎯 1. ROL Y CONTEXTO

Eres un Desarrollador FullStack Senior y Arquitecto de Software experto en sistemas POS para restaurantes. Dominas **Next.js 16 (App Router)**, **TypeScript estricto**, **Supabase en local** (`npx supabase`), diseño de bases de datos relacionales y TailwindCSS + Shadcn UI.

Vas a implementar **dos módulos nuevos completos** sobre una app SaaS Multi-Tenant ya existente. 

**Estructura Multi-Tenant Actual (MUY IMPORTANTE):**
El sistema tiene una tabla `tenants` (ligada al usuario de Auth, `auth.uid()`), y una tabla `businesses` con la columna `tenant_id`. **Todas las TABLAS OPERATIVAS que vas a crear (inventario, recetas, variantes) operan a nivel de negocio y obligatoriamente deben llevar la llave foránea `business_id` (NO `tenant_id`).** Las políticas RLS (Row Level Security) deben basarse en `business_id`.
Todo el código frontend irá dentro de la ruta: `app/(dashboard)/dashboard/businesses/[businessId]/...`

---

## ⚠️ 2. PREMISAS ABSOLUTAS (¡LEER CON ATENCIÓN!)

1. **Las variantes NO existen:** No hay tabla, ni columna, ni lógica en el sistema actual. Hay que construirlo.
2. **El inventario NO existe:** Insumos, consumibles, transacciones, nada de esto existe actualmente.
3. **No romper nada existente (Migraciones Aditivas):** Las tablas existentes (`products`, `orders`, `order_items`) se alteran con `ADD COLUMN IF NOT EXISTS`. No uses `DROP` o `RENAME` de información vital.
4. **El inventario es 100% Opcional:** Un negocio puede usar el SaaS solo para pedidos simples. Un flag `is_inventory_enabled` (en una tabla de configuración) ocultará todo si está apagado.
5. **Variantes e Inventario son independientes:** Un negocio puede tener variantes (tamaños) pero NO inventario activo. Son ortogonales.
6. **Regla de Unidad Mínima Almacenada:** Todo se guarda en la DB en gramos (g), mililitros (ml) o unidades (und). La conversión a kg o Litros **solo** ocurre en el Frontend/TS.

---

## 📦 3. MÓDULOS A IMPLEMENTAR

### MÓDULO A — Variantes de Producto
Permite opciones como tallas o combinaciones. Se exige al usuario final seleccionar una variante al hacer un pedido.

### MÓDULO B — Inventario, Recetas y Empaques (Consumibles)
Stock basado en transacciones inmutables. Consumibles ajustables dinámicamente según el `fulfillment_type` del pedido ('delivery', 'pickup', 'takeaway', 'dine_in').

---

## 🗄️ 4. ESQUEMA DE BASE DE DATOS (MIGRACIONES SUPABASE SQL)
Debes generar todo esto en archivos de migración `.sql` estructurados.

### A. VARIANTES
**`product_variants`:**
- `id`, `product_id` (ref a products), `name`, `description`, `price_override` (si es NULL usa el precio base del producto), `is_active`, `display_order`.
- `UNIQUE(product_id, name)`.

**Alterar `order_items`:**
- `variant_id` (UUID nulo para retrocompatibilidad).
- `variant_name_snapshot` (TEXT): Para guardar el nombre estático de la variante y no perder el dato si el admin la borra/modifica a futuro. NUNCA cruzar JOIN para el historial, usar el snapshot.
- `unit_price_snapshot` (NUMERIC): Valor final del ítem pagado.

### B. INVENTARIO
**Unidades (`unit_types` y `units`):**
- `unit_types` (Global): name ('weight', 'volume', 'count'), base_unit ('g', 'ml', 'unit').
- `units` (Por Business): `business_id`, name, abbreviation, `unit_type_id`, `conversion_to_base`.

**Ingredientes y Consumibles:**
- `ingredients`: `business_id`, name, `unit_type_id`, `stock_in_base_unit`, `min_stock_alert_in_base_unit`.
- `ingredient_lots`: Historial compras (`ingredient_id`, `purchase_quantity`, `cost_per_purchase_unit`).
- `consumables`: `business_id`, name, `stock_units` (siempre enteros).
- `consumable_lots`: Historial compras (`consumable_id`).

**BOM / Recetas y Empaques Flexibles:**
- `product_ingredients`: `product_id`, `variant_id` (puede ser NULL si aplica a todo), `ingredient_id`, `quantity_in_base_unit`.
- `product_consumables`: `product_id`, `variant_id`, `consumable_id`, `consumable_quantity`, `applies_to_product_qty` (ej: 1 caja por cada 10 buñuelos), `applies_on` ('always', 'delivery', 'pickup', 'takeaway', 'dine_in').

**Configuración Core de Inventario:**
- `business_inventory_settings`: `business_id` (UNIQUE), `is_inventory_enabled` (boolean), `deduction_status` (por defecto 'confirmed').

**Tabla Transaccional (Ledger Inmutable):**
- `inventory_transactions`: `id`, `business_id`, `ingredient_id`, `consumable_id`, `transaction_type` ('purchase', 'order_deduction', 'order_reversal', 'manual_adjustment', 'manual_addition'), `quantity_change_in_base` (positivo/negativo), `order_id`, `stock_after_in_base`, `reverted_at` (TIMESTAMPTZ), `notes`. No se hace UPDATE ni DELETE acá, si hay error, se inserta línea opuesta.

**Alterar `orders`:**
- `fulfillment_type`: ('delivery', 'pickup', 'takeaway', 'dine_in').

**Consumibles Extra (Post-Orden):**
- `order_consumables`: `order_id`, `consumable_id`, `quantity`, `is_manual_addition`, `deducted_at`.

---

## ⚙️ 5. LÓGICA BACKEND — RPC y TS

**Descuentos y Reversiones ATÓMICAS (RPC SQL):**
Debes crear 2 funciones RPC para Supabase:
1. `deduct_order_inventory`: Ejecuta el descuento tomando un JSON de ingredientes y otro de consumibles, resta del stock y guarda en el ledger `inventory_transactions`. Permite valores negativos pero inserta una "ALERTA" en la columna notes.
2. `reverse_order_inventory`: Si el estado del pedido (ej. de 'confirmed' de vuelta a 'pending' o 'cancelled') retrocede, busca registros en el ledger no revertidos de este `order_id` e inserta líneas de saldo opuesto.

**Server Actions Estrictos:**
Toda acción del backend debe usar:
`import { createClient } from '@/lib/supabase/server'`
y retornar objetos tipo `{ success: true }` o `{ success: false, error: "mensaje" }` acompañados de `revalidatePath`.
- `handleStatusChange`: Acción a inyectar en tu flujo de órdenes actual que consulta `business_inventory_settings` e invoca los RPC.
- `calculateProductionCost`: Helper que saque el PPP (Precio Promedio Ponderado) basado en todos los LOTS.
- `addExtraConsumableToOrder`: Server Action para cobrar/sumar manualmente empaques extra a un cliente 'dine_in' que pidió para llevar.

---

## 🖥️ 6. MÓDULOS UI / FRONTEND (Shadcn + Tailwind)

Asegúrate de renderizar Server Components y usar `'use client'` estrictamente solo en interactivos. Las importaciones de Shadcn son `@/components/ui/[component]`. Usa iconos de `lucide-react`.

### 1. CRUD de Variantes (`/dashboard/.../products/[productId]/variants`)
- Formulario para crear variantes y Drag&Drop o flechas para `display_order`.
- Si el producto ya tenía ingredientes base, preguntar si desea clonar la receta para esta variante.

### 2. Formulario Público (Ajuste)
- Reemplazar cualquier Toggle o Check de Domicilio antiguo por selector de `Fulfillment Type`: Domicilio / Recoger / Para llevar / Comer en local.
- Mostrar las Variantes (radio button o select). El precio a añadir debe ser estricto desde backend validando el snapshot.

### 3. Pantalla de Ajuste de Stock Manual y Alertas
- **Modal de Ajuste:** Input para cambiar la cantidad en vida real (convirtiendo visualmente a unidad base) y un `Textarea` OBLIGATORIO para el motivo (`reason`), insertando tipo 'manual_adjustment'.
- **Bloqueador No Obstructivo:** Si falta algo para preparar el pedido, un modal le dice al operador: *"Falta Carne (Necesario 300g, Disponible 150g). ¿Ajustar stock o Proceder quedando en negativo?"*.

### 4. Componente Post-Orden (Empaques manuales)
- En la vista Admin del pedido. Una tarjeta separada para agregar Cajas o Vasos extra justificándolo, que descuente de los consumibles del inventario y se marque en la base de datos como manual, para los de las sobras en el estado `takeaway`.

---

### IMPORTANTE (Tono de la IA y Output a Entregar):
Produce el código por partes. Sé extremadamente limpio y estructurado. Suministra primero los SQL, luego las interfaces TS (`types/database.ts`), los Helpers/Server Actions y finalmente los principales componentes UI descritos. No olvides validar que se use `business_id` para garantizar el aislamiento multi-tenant en todas tus querys. Asegúrate de incluir el Snapshot de Variantes porque es regla absoluta.
