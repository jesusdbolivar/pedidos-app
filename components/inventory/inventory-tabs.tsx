'use client';

// PASO 4 — Tabs del centro de inventario
// Depende de: components/inventory/inventory-charts.tsx
// Es importado por: app/(dashboard)/dashboard/businesses/[businessId]/inventory/page.tsx

import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { InventoryDashboardClient } from '@/components/inventory/inventory-dashboard-client';
import { InventoryCharts } from '@/components/inventory/inventory-charts';
import type { InventoryData, InventorySettings } from '@/types/inventory-dashboard';

type AllowedTab = 'dashboard' | 'configuracion';

interface InventoryTabsProps {
  businessId: string;
  inventoryData: InventoryData;
  inventorySettings: InventorySettings;
  initialTab: AllowedTab;
}

function safeTab(value: string | null): AllowedTab {
  return value === 'configuracion' ? 'configuracion' : 'dashboard';
}

export function InventoryTabs({ businessId, inventoryData, inventorySettings, initialTab }: InventoryTabsProps) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<AllowedTab>(initialTab);

  useEffect(() => {
    setActiveTab(safeTab(searchParams.get('tab')));
  }, [searchParams]);

  const onTabChange = (nextValue: string) => {
    const nextTab = safeTab(nextValue);
    setActiveTab(nextTab);

    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', nextTab);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return (
    <Tabs value={activeTab} onValueChange={onTabChange} className="space-y-4 md:space-y-6">
      <TabsList className="grid grid-cols-2 w-full md:w-fit">
        <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
        <TabsTrigger value="configuracion">Configuración</TabsTrigger>
      </TabsList>

      <TabsContent value="dashboard" className="space-y-4 md:space-y-6">
        <InventoryCharts
          ingredients={inventoryData.ingredients}
          consumables={inventoryData.consumables}
          transactions={inventoryData.transactions}
        />
      </TabsContent>

      <TabsContent value="configuracion">
        <InventoryDashboardClient
          businessId={businessId}
          initialIsEnabled={inventorySettings.isEnabled}
          initialDeductionStatus={inventorySettings.deductionStatus}
          ingredients={inventoryData.ingredients}
          consumables={inventoryData.consumables}
          unitTypes={inventoryData.unitTypes}
          transactions={inventoryData.transactions}
        />
      </TabsContent>
    </Tabs>
  );
}
