'use client';

// PASO 4 — Tabs de detalle de negocio con inventario embebido
// Depende de: components/inventory/inventory-charts.tsx
// Es importado por: app/(dashboard)/dashboard/businesses/[businessId]/page.tsx

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Boxes,
  FileText,
  Mail,
  Package,
  Phone,
  Settings,
  ShoppingCart,
  Users,
  Youtube,
  Calendar,
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FormattedDate } from '@/components/ui/formatted-date';
import { InventoryDashboardClient } from '@/components/inventory/inventory-dashboard-client';
import { InventoryCharts } from '@/components/inventory/inventory-charts';
import type { BusinessDetailTabsProps } from '@/types/inventory-dashboard';

type AllowedTab = 'dashboard' | 'configuracion';

function safeTab(value: string | null): AllowedTab {
  return value === 'configuracion' ? 'configuracion' : 'dashboard';
}

export function BusinessDetailTabs({
  businessId,
  dashboardData,
  inventoryData,
  inventorySettings,
}: BusinessDetailTabsProps) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<AllowedTab>('dashboard');

  useEffect(() => {
    setActiveTab(safeTab(searchParams.get('tab')));
  }, [searchParams]);

  const stats = useMemo(
    () => [
      {
        title: 'Productos',
        value: dashboardData.productsCount,
        icon: Package,
        href: `/dashboard/businesses/${businessId}/products`,
        color: 'text-blue-600',
        bgColor: 'bg-blue-50',
      },
      {
        title: 'Formularios',
        value: dashboardData.formsCount,
        icon: FileText,
        href: `/dashboard/businesses/${businessId}/forms`,
        color: 'text-green-600',
        bgColor: 'bg-green-50',
      },
      {
        title: 'Pedidos',
        value: dashboardData.ordersCount,
        icon: ShoppingCart,
        href: `/dashboard/businesses/${businessId}/orders`,
        color: 'text-violet-600',
        bgColor: 'bg-violet-50',
      },
      {
        title: 'Clientes',
        value: dashboardData.uniqueCustomersCount,
        icon: Users,
        href: `/dashboard/businesses/${businessId}/customers`,
        color: 'text-orange-600',
        bgColor: 'bg-orange-50',
      },
    ],
    [businessId, dashboardData]
  );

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

      <TabsContent value="dashboard" className="space-y-6">
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <Link key={stat.title} href={stat.href}>
                <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground truncate">
                      {stat.title}
                    </CardTitle>
                    <div className={`h-10 w-10 rounded-lg ${stat.bgColor} flex items-center justify-center shrink-0`}>
                      <Icon className={`h-5 w-5 ${stat.color}`} />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl md:text-3xl font-bold">{stat.value}</div>
                    <p className="text-xs text-muted-foreground mt-1">Ver todos →</p>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>

        <InventoryCharts
          ingredients={inventoryData.ingredients}
          consumables={inventoryData.consumables}
          transactions={inventoryData.transactions}
        />

        <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base md:text-lg">Información del Negocio</CardTitle>
              <CardDescription>Detalles de contacto y creación</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-3">
                <Calendar className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="font-medium text-sm md:text-base">Fecha de Creación</div>
                  <div className="text-xs md:text-sm text-muted-foreground">
                    <FormattedDate date={dashboardData.createdAt} formatStr="d 'de' MMMM, yyyy" />
                  </div>
                </div>
              </div>

              {dashboardData.contactEmail && (
                <div className="flex items-start gap-3">
                  <Mail className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-sm md:text-base">Email de Contacto</div>
                    <div className="text-xs md:text-sm text-muted-foreground truncate">{dashboardData.contactEmail}</div>
                  </div>
                </div>
              )}

              {dashboardData.contactPhone && (
                <div className="flex items-start gap-3">
                  <Phone className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-medium text-sm md:text-base">Teléfono de Contacto</div>
                    <div className="text-xs md:text-sm text-muted-foreground">{dashboardData.contactPhone}</div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base md:text-lg">Accesos de Configuración</CardTitle>
                <Link
                  href="https://youtu.be/hPROgD-9QwA?t=2351"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:opacity-80 transition-opacity"
                >
                  <Youtube className="h-5 w-5 text-red-600" />
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <Link href={`/dashboard/businesses/${businessId}/notifications`}>
                <Button variant="outline" className="w-full justify-start text-sm md:text-base mt-2">
                  <Mail className="mr-2 h-4 w-4" />
                  <span className="hidden sm:inline">Configurar Notificaciones</span>
                  <span className="sm:hidden">Notificaciones</span>
                </Button>
              </Link>
              <Link href={`/dashboard/businesses/${businessId}/settings/smtp`}>
                <Button variant="outline" className="w-full justify-start text-sm md:text-base mt-2">
                  <Settings className="mr-2 h-4 w-4" />
                  <span className="hidden sm:inline">Configuración SMTP</span>
                  <span className="sm:hidden">SMTP</span>
                </Button>
              </Link>
              <Link href={`/dashboard/businesses/${businessId}/inventory`}>
                <Button variant="outline" className="w-full justify-start text-sm md:text-base mt-2 border-rose-200 text-rose-700 hover:bg-rose-50">
                  <Boxes className="mr-2 h-4 w-4" />
                  Centro de Inventario (ruta directa)
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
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
