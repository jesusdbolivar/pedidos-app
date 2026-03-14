// PASO 3 — Pantalla de inventario visible en dashboard
// Depende de: components/inventory/inventory-dashboard-client.tsx
// Es importado por: navegación de negocio en app/(dashboard)/dashboard/businesses/[businessId]/page.tsx

import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getUser } from '@/lib/auth-server';
import Link from 'next/link';
import { ArrowLeft, Boxes } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InventoryDashboardClient } from '@/components/inventory/inventory-dashboard-client';

interface InventoryPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function InventoryPage({ params }: InventoryPageProps) {
  const { businessId } = await params;
  const user = await getUser();
  if (!user) redirect('/login');

  const supabase = await createClient();

  const { data: business } = await supabase
    .from('businesses')
    .select('id, name')
    .eq('id', businessId)
    .eq('tenant_id', user.id)
    .single();

  if (!business) notFound();

  const [{ data: settings }, { data: ingredientsRaw }, { data: consumablesRaw }, { data: unitTypesRaw }, { data: transactionsRaw }] = await Promise.all([
    supabase
      .from('business_inventory_settings')
      .select('is_inventory_enabled, deduction_status')
      .eq('business_id', businessId)
      .single(),
    supabase
      .from('ingredients')
      .select('id, name, stock_in_base_unit, min_stock_alert_in_base_unit, unit_type:unit_types(base_unit)')
      .eq('business_id', businessId)
      .order('name'),
    supabase
      .from('consumables')
      .select('id, name, stock_units')
      .eq('business_id', businessId)
      .order('name'),
    supabase
      .from('unit_types')
      .select('id, name, base_unit')
      .order('name'),
    supabase
      .from('inventory_transactions')
      .select('id, created_at, transaction_type, quantity_change_in_base, stock_after_in_base, notes, order_id, ingredient:ingredients(name), consumable:consumables(name), order:orders(order_number, status)')
      .eq('business_id', businessId)
      .order('created_at', { ascending: false })
      .limit(80),
  ]);

  const ingredients = (ingredientsRaw || []).map((item: any) => ({
    id: item.id,
    name: item.name,
    stock: Number(item.stock_in_base_unit || 0),
    minStock: Number(item.min_stock_alert_in_base_unit || 0),
    unit: (item.unit_type?.base_unit || 'g') as 'g' | 'ml' | 'unit',
  }));

  const consumables = (consumablesRaw || []).map((item: any) => ({
    id: item.id,
    name: item.name,
    stock: Number(item.stock_units || 0),
  }));

  const unitTypes = (unitTypesRaw || []).map((item: any) => ({
    id: item.id,
    name: item.name,
    baseUnit: item.base_unit as 'g' | 'ml' | 'unit',
  }));

  const transactions = (transactionsRaw || []).map((item: any) => {
    const ingredientName = Array.isArray(item.ingredient) ? item.ingredient[0]?.name : item.ingredient?.name;
    const consumableName = Array.isArray(item.consumable) ? item.consumable[0]?.name : item.consumable?.name;
    const orderNumber = Array.isArray(item.order) ? item.order[0]?.order_number : item.order?.order_number;
    const orderStatus = Array.isArray(item.order) ? item.order[0]?.status : item.order?.status;

    return {
      id: item.id,
      createdAt: item.created_at,
      transactionType: item.transaction_type,
      quantityChange: Number(item.quantity_change_in_base || 0),
      stockAfter: Number(item.stock_after_in_base || 0),
      notes: item.notes || '',
      itemName: ingredientName || consumableName || 'Ítem',
      itemType: (ingredientName ? 'Ingrediente' : 'Consumible') as 'Ingrediente' | 'Consumible',
      orderId: item.order_id || null,
      orderNumber: orderNumber || null,
      orderStatus: orderStatus || null,
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Boxes className="h-7 w-7 text-orange-600" />
            Inventario de {business.name}
          </h1>
          <p className="text-muted-foreground mt-1">Gestiona stock, alertas y reglas de deducción desde una sola pantalla.</p>
        </div>
        <Button variant="outline" asChild>
          <Link href={`/dashboard/businesses/${businessId}`}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver al negocio
          </Link>
        </Button>
      </div>

      <InventoryDashboardClient
        businessId={businessId}
        initialIsEnabled={Boolean(settings?.is_inventory_enabled)}
        initialDeductionStatus={settings?.deduction_status || 'confirmed'}
        ingredients={ingredients}
        consumables={consumables}
        unitTypes={unitTypes}
        transactions={transactions}
      />
    </div>
  );
}
