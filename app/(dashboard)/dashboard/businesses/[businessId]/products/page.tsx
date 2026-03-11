import { getUser } from '@/lib/auth-server'
import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import { ProductList } from '@/components/products/product-list'
import { CreateProductButton } from '@/components/products/create-product-button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Package, ArrowLeft, Tags, Youtube } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

interface ProductsPageProps {
  params: Promise<{
    businessId: string
  }>
  searchParams: Promise<{ categories?: string }>
}

export default async function ProductsPage({ params, searchParams }: ProductsPageProps) {
  const { businessId } = await params
  const sp = await searchParams
  const openCategories = sp.categories === 'open'
  const user = await getUser()
  if (!user) redirect('/login')

  const supabase = await createClient()

  // Verificar que el negocio pertenece al usuario
  const { data: business } = await supabase
    .from('businesses')
    .select('*')
    .eq('id', businessId)
    .eq('tenant_id', user.id)
    .single()

  if (!business) notFound()

  // Obtener productos del negocio
  const { data: products } = await supabase
    .from('products')
    .select('*')
    .is('deleted_at', null)
    .eq('business_id', businessId)
    // Ordenar por order_index (menor primero), los NULLs al final, luego por nombre
    .order('order_index', { ascending: true, nullsFirst: false })
    .order('name')

  // Obtener feature flags
  const { data: features } = await supabase
    .from('feature_flags')
    .select('*')
    .eq('tenant_id', user.id)
    .single()

  const productCount = products?.length || 0
  const maxProducts = features?.max_products_per_business ?? 100
  const canCreateMore = maxProducts === 0 ? true : productCount < maxProducts

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/dashboard/businesses/${businessId}`}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Link>
        </Button>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold">{business.name}</h1>
            <Link href="https://youtu.be/S7xLzbA2hmo?t=720" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
              <Youtube className="h-5 w-5 text-red-600" />
            </Link>
          </div>
          <p className="text-muted-foreground">
            Gestiona los productos de tu negocio
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/businesses/${businessId}/products?categories=open`}>
              <Tags className="h-4 w-4 mr-2" />
              Categorías
            </Link>
          </Button>
          <CreateProductButton
            businessId={businessId}
            canCreate={canCreateMore}
            currentCount={productCount}
            maxCount={maxProducts}
          />
        </div>
      </div>

      {products && products.length > 0 ? (
        <ProductList products={products} businessId={businessId} openCategoryManager={openCategories} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              No hay productos aún
            </CardTitle>
            <CardDescription>
              Agrega tu primer producto para comenzar a recibir pedidos
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Los productos son los artículos que tus clientes podrán pedir a través de los formularios.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
