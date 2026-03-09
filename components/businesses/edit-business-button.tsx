'use client'

import { useState } from 'react'
import type { Business } from '@/types/database'
import { Button } from '@/components/ui/button'
import { EditBusinessDialog } from './edit-business-dialog'

interface EditBusinessButtonProps {
  business: Business
  maxBusinessImages?: number          // nuevo
  currentBusinessImagesCount?: number // nuevo
}

export function EditBusinessButton({ business, maxBusinessImages = 3, currentBusinessImagesCount = 0 }: EditBusinessButtonProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button onClick={() => setOpen(true)} className="w-full md:w-auto">
        <span className="hidden md:inline">Editar Negocio</span>
        <span className="md:hidden">Editar</span>
      </Button>
      <EditBusinessDialog
        business={business}
        open={open}
        onOpenChange={setOpen}
        maxBusinessImages={maxBusinessImages}
        currentBusinessImagesCount={currentBusinessImagesCount}
      />
    </>
  )
}
