"use client"

import React, { useState } from 'react'
import { ChevronUp, ChevronDown } from 'lucide-react'

interface Props {
  business: any
  form: any
  sanitizedDescription?: string | null
  rawDescription?: string | null
  effectiveStatus?: 'open' | 'busy' | 'closed'
}

export default function PublicFormHeader({ business, form, sanitizedDescription, rawDescription, effectiveStatus = 'open' }: Props) {
  const [open, setOpen] = useState(true)

  // Removed sticky behavior when collapsed - filters now handle that
  const outerWrapperClass = 'w-full'

  return (
    <div className={outerWrapperClass}>
      <div className="w-full max-w-4xl mx-auto">
        <div
          role="button"
          title={open ? 'Haz clic para ocultar' : 'Haz clic para mostrar'}
          className={`w-full bg-white shadow-sm rounded-xl border border-gray-100 overflow-hidden transition-all duration-300 ease-in-out relative ${
            open ? 'p-4 sm:p-6' : 'p-2 cursor-pointer hover:shadow-md'
          }`}
          style={{ maxHeight: open ? 1000 : 68 }}
          onClick={() => !open && setOpen(true)}
        >
          {/* Badge de estado en la esquina superior derecha */}
          <div className="absolute top-3 right-3 z-10 pointer-events-none">
            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium shadow-sm ${
              effectiveStatus === 'open' 
                ? 'bg-green-50 text-green-700 border border-green-200' 
                : effectiveStatus === 'busy'
                ? 'bg-orange-50 text-orange-700 border border-orange-200'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}>
              <span className="relative flex h-2 w-2">
                {effectiveStatus !== 'closed' && (
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    effectiveStatus === 'open' ? 'bg-green-400' : 'bg-orange-400'
                  }`} />
                )}
                <span className={`relative inline-flex rounded-full h-2 w-2 ${
                  effectiveStatus === 'open' ? 'bg-green-500' : effectiveStatus === 'busy' ? 'bg-orange-500' : 'bg-red-500'
                }`} />
              </span>
              <span>
                {effectiveStatus === 'open' ? 'Abierto' : effectiveStatus === 'busy' ? 'Ocupado' : 'Cerrado'}
              </span>
            </div>
          </div>

          <div className={`flex items-center gap-4 ${open ? 'justify-center md:justify-start' : 'justify-between'}`}>
            <div className={`flex items-center gap-4 ${open ? '' : 'ml-1'}`}>
              {business?.image_url && (
                <div className="flex-shrink-0">
                  <div className="relative">
                    <div className="rounded-full p-0.5 bg-white shadow-sm">
                      <div
                        className={`rounded-full overflow-hidden bg-gray-100 border border-gray-200 transition-all duration-300 ease-in-out ${
                          open ? 'h-30 w-30' : 'h-8 w-8'
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={business.image_url} alt={business.name} className="h-full w-full object-cover" />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className={`min-w-0 ${open ? 'text-center md:text-left' : 'text-left'}`}>
                <h1
                  className={`font-semibold text-gray-900 leading-tight -mt-1 transition-all duration-300 ease-in-out ${
                    open ? 'text-2xl sm:text-3xl md:text-4xl' : 'text-sm'
                  }`}
                >
                  {business?.name}
                </h1>
                <h2
                  className={`font-semibold text-primary mt-1 transition-all duration-300 ease-in-out ${
                    open ? 'text-xl sm:text-2xl' : 'text-xs'
                  }`}
                >
                  {form?.name}
                </h2>
              </div>
            </div>

            <div className={open ? '' : 'mr-1'}>
              <button
                aria-expanded={open}
                onClick={(e) => { e.stopPropagation(); setOpen(!open) }}
                className="text-gray-600 hover:text-gray-900 bg-transparent p-1 rounded"
                aria-label={open ? 'Ocultar encabezado' : 'Mostrar encabezado'}
                onMouseDown={(e) => e.stopPropagation()}
              >
                {open ? <ChevronUp size={16} /> : <ChevronDown size={20} />}
              </button>
            </div>
          </div>

          {open && (
            <div className="mt-3 text-sm text-muted-foreground text-left">
              {sanitizedDescription ? (
                <div 
                  className="prose prose-sm max-w-none [&_a]:text-primary [&_a]:underline [&_img]:inline-block [&_img]:align-middle" 
                  dangerouslySetInnerHTML={{ __html: sanitizedDescription }} 
                />
              ) : (
                rawDescription && (
                  <div>
                    {rawDescription.split(/\n\s*\n/).map((para: string, i: number) => (
                      <p key={i} className="mb-2 whitespace-pre-line text-sm text-muted-foreground">
                        {para}
                      </p>
                    ))}
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
