'use client'

import dynamic from 'next/dynamic'
import { Loader2 } from 'lucide-react'

export const FormBuilderDynamic = dynamic(
  () => import('@/components/forms/FormBuilder').then(mod => ({ default: mod.FormBuilder })),
  { ssr: false, loading: () => <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div> }
)
