'use client'

import { useState } from 'react'
import type { Product } from '@/types/database'
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { MoreVertical, Pencil, Trash2, Package } from 'lucide-react'
import Image from 'next/image'
import { DeleteProductDialog } from './delete-product-dialog'
import { EditProductDialog } from './edit-product-dialog'

interface ProductListProps {
  products: Product[]
  businessId: string
}

export function ProductList({ products, businessId }: ProductListProps) {
  const [productToDelete, setProductToDelete] = useState<Product | null>(null)
  const [productToEdit, setProductToEdit] = useState<Product | null>(null)

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => (
          <Card key={product.id} className="overflow-hidden hover:shadow-lg transition-shadow">
            <CardHeader className="p-0">
              {product.image_url ? (
                <div className="relative h-48 w-full bg-slate-100">
                  <Image
                    src={product.image_url}
                    alt={product.name}
                    fill
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="h-48 w-full bg-slate-100 flex items-center justify-center">
                  <Package className="h-12 w-12 text-slate-400" />
                </div>
              )}
            </CardHeader>
            <CardContent className="p-4">
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <h3 className="font-semibold text-lg">{product.name}</h3>
                  {!product.is_active && (
                    <Badge variant="secondary" className="mt-1">Inactivo</Badge>
                  )}
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setProductToEdit(product)}>
                      <Pencil className="mr-2 h-4 w-4" />
                      Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setProductToDelete(product)}
                      className="text-red-600"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Eliminar
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              
              <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                {product.description || 'Sin descripción'}
              </p>

              <div className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Precio normal:</span>
                  <span className="font-semibold">${product.price_normal.toFixed(2)}</span>
                </div>
                
                {product.price_wholesale && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Precio mayorista:</span>
                    <span className="font-semibold text-green-600">
                      ${product.price_wholesale.toFixed(2)}
                    </span>
                  </div>
                )}
                
                {product.wholesale_min_quantity_specific && (
                  <div className="text-xs text-muted-foreground mt-2">
                    Mínimo por mayor: {product.wholesale_min_quantity_specific} unidades
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <DeleteProductDialog
        product={productToDelete}
        open={!!productToDelete}
        onOpenChange={(open) => !open && setProductToDelete(null)}
      />

      <EditProductDialog
        product={productToEdit}
        businessId={businessId}
        open={!!productToEdit}
        onOpenChange={(open) => !open && setProductToEdit(null)}
      />
    </>
  )
}
