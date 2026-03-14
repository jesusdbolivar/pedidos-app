// PASO 4 — Endpoint paginado de auditoría de inventario
// Depende de: lib/supabase/server.ts
// Es importado por: components/inventory/inventory-dashboard-client.tsx

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getUser } from '@/lib/auth-server';
import type { TransactionItem, TransactionType } from '@/types/inventory-dashboard';

interface TransactionOrderRow {
  order_number: number | null;
  status: string | null;
}

interface TransactionRow {
  id: string;
  created_at: string;
  transaction_type: TransactionType;
  quantity_change_in_base: number | string | null;
  stock_after_in_base: number | string | null;
  notes: string | null;
  order_id: string | null;
  ingredient: { name: string | null } | { name: string | null }[] | null;
  consumable: { name: string | null } | { name: string | null }[] | null;
  order: TransactionOrderRow | TransactionOrderRow[] | null;
}

function firstOrSelf<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function mapTransactionRow(item: TransactionRow): TransactionItem {
  const ingredientRef = firstOrSelf(item.ingredient);
  const consumableRef = firstOrSelf(item.consumable);
  const orderRef = firstOrSelf(item.order);

  const ingredientName = ingredientRef?.name ?? null;
  const consumableName = consumableRef?.name ?? null;

  return {
    id: item.id,
    createdAt: item.created_at,
    transactionType: item.transaction_type,
    quantityChange: Number(item.quantity_change_in_base ?? 0),
    stockAfter: Number(item.stock_after_in_base ?? 0),
    notes: item.notes ?? '',
    itemName: ingredientName ?? consumableName ?? 'Ítem',
    itemType: (ingredientName ? 'Ingrediente' : 'Consumible') as 'Ingrediente' | 'Consumible',
    orderId: item.order_id,
    orderNumber: orderRef?.order_number ?? null,
    orderStatus: orderRef?.status ?? null,
  };
}

export async function GET(request: Request) {
  try {
    const user = await getUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const businessId = searchParams.get('businessId');
    const page = Number(searchParams.get('page') ?? '1');
    const pageSize = Number(searchParams.get('pageSize') ?? '20');

    if (!businessId) {
      return NextResponse.json({ error: 'businessId es requerido' }, { status: 400 });
    }

    const safePage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
    const safePageSize = Number.isFinite(pageSize) && pageSize > 0 ? Math.min(Math.floor(pageSize), 100) : 20;

    const supabase = await createClient();

    const { data: business, error: businessError } = await supabase
      .from('businesses')
      .select('id')
      .eq('id', businessId)
      .eq('tenant_id', user.id)
      .single();

    if (businessError || !business) {
      return NextResponse.json({ error: 'Negocio no encontrado' }, { status: 404 });
    }

    const start = (safePage - 1) * safePageSize;
    const end = start + safePageSize - 1;

    const [{ data: rows, error: txError }, { count, error: countError }] = await Promise.all([
      supabase
        .from('inventory_transactions')
        .select('id, created_at, transaction_type, quantity_change_in_base, stock_after_in_base, notes, order_id, ingredient:ingredients(name), consumable:consumables(name), order:orders(order_number, status)')
        .eq('business_id', businessId)
        .order('created_at', { ascending: false })
        .range(start, end)
        .returns<TransactionRow[]>(),
      supabase
        .from('inventory_transactions')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', businessId),
    ]);

    if (txError || countError) {
      return NextResponse.json({ error: 'No se pudieron cargar movimientos' }, { status: 500 });
    }

    const transactions = (rows ?? []).map(mapTransactionRow);

    return NextResponse.json({
      transactions,
      total: count ?? 0,
      page: safePage,
      pageSize: safePageSize,
    });
  } catch (_error) {
    return NextResponse.json({ error: 'Error inesperado al cargar auditoría' }, { status: 500 });
  }
}
