import { getUser } from '@/lib/auth-server'
import { createClient } from '@/lib/supabase/server'
import { BusinessList } from '@/components/businesses/business-list'
import { CreateBusinessButton } from '@/components/businesses/create-business-button'
import { countUserBusinessImages } from '@/lib/supabase/business-image-quota'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Building2, Youtube } from 'lucide-react'
import Link from 'next/link'

export default async function BusinessesPage() {
  const user = await getUser()
  if (!user) return null

  const supabase = await createClient()

  // Obtener negocios del usuario
  const { data: businesses } = await supabase
    .from('businesses')
    .select('*')
    .eq('tenant_id', user.id)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  // Obtener feature flags
  const { data: features } = await supabase
    .from('feature_flags')
    .select('*')
    .eq('tenant_id', user.id)
    .single()

  // Nuevo: obtener count de imágenes en el bucket
  const currentImagesInBucket = await countUserBusinessImages(user.id)

  const businessCount = businesses?.length || 0
  const maxBusinesses = features?.max_businesses ?? 5
  const maxBusinessImages = features?.max_business_images ?? 3
  const canCreateMore = maxBusinesses === 0 ? true : businessCount < maxBusinesses

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold">Negocios</h1>
              <Link href="https://youtu.be/S7xLzbA2hmo?t=274" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                <Youtube className="h-5 w-5 text-red-600" />
              </Link>
            </div>
          <p className="text-sm sm:text-base text-muted-foreground">
            Gestiona tus negocios y sus productos
          </p>
        </div>
        <div className="w-full sm:w-auto">
          <CreateBusinessButton 
            canCreate={canCreateMore}
            currentCount={businessCount}
            maxCount={maxBusinesses}
            maxBusinessImages={maxBusinessImages}
            currentBusinessImagesCount={currentImagesInBucket}
          />
        </div>
      </div>

      {businesses && businesses.length > 0 ? (
        <BusinessList 
          businesses={businesses}
          maxBusinessImages={maxBusinessImages}
          currentBusinessImagesCount={currentImagesInBucket}
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              No tienes negocios aún
            </CardTitle>
            <CardDescription>
              Crea tu primer negocio para comenzar a gestionar pedidos
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Un negocio te permite organizar tus productos, formularios de pedidos y clientes en un solo lugar.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
