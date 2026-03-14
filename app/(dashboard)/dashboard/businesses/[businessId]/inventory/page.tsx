// PASO 3 — Pantalla de inventario visible en dashboard
// Depende de: components/inventory/inventory-tabs.tsx
// Es importado por: navegación de negocio en app/(dashboard)/dashboard/businesses/[businessId]/page.tsx

import { Suspense } from 'react';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getUser } from '@/lib/auth-server';
import Link from 'next/link';
import { ArrowLeft, Boxes } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fetchInventoryData } from '@/lib/inventory/fetch-inventory-data';
import { InventoryTabs } from '@/components/inventory/inventory-tabs';

interface InventoryPageProps {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ tab?: string }>;
}

export default async function InventoryPage({ params, searchParams }: InventoryPageProps) {
  const { businessId } = await params;
  const resolvedSearchParams = await searchParams;
  const initialTab = resolvedSearchParams.tab === 'configuracion' ? 'configuracion' : 'dashboard';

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

  const { inventoryData, inventorySettings } = await fetchInventoryData(businessId, supabase);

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

      <Suspense fallback={<div className="h-9 w-64 rounded-lg bg-muted animate-pulse" />}>
        <InventoryTabs
          businessId={businessId}
          inventoryData={inventoryData}
          inventorySettings={inventorySettings}
          initialTab={initialTab}
        />
      </Suspense>
    </div>
  );
}
