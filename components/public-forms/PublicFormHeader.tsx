"use client"

import React, { useState } from 'react'
import { ChevronUp, ChevronDown } from 'lucide-react'

interface Props {
  business: any
  form: any
  sanitizedDescription?: string | null
  rawDescription?: string | null
}

export default function PublicFormHeader({ business, form, sanitizedDescription, rawDescription }: Props) {
  const [open, setOpen] = useState(true)

  function handleToggleFromCard(e: React.MouseEvent) {
    const target = e.target as HTMLElement | null
    if (!target) return
    // don't toggle when clicking interactive elements
    if (target.closest && target.closest('a,button,input,textarea,select,label')) return
    setOpen(prev => !prev)
  }

  // When collapsed, pin the header to the top center of the viewport
  const outerWrapperClass = open
    ? 'w-full'
    : 'fixed left-0 right-0 top-4 flex justify-center z-50 px-4 pointer-events-none'

  return (
    <div className={outerWrapperClass}>
      <div className="w-full max-w-4xl pointer-events-auto">
        <div
          onClick={handleToggleFromCard}
          role="button"
          title={open ? 'Haz clic para ocultar' : 'Haz clic para mostrar'}
          className={`w-full bg-white shadow-sm rounded-xl border border-gray-100 overflow-hidden transition-all duration-300 ease-in-out ${
            open ? 'p-4 sm:p-6 cursor-auto' : 'p-2 cursor-pointer'
          }`}
          style={{ maxHeight: open ? 1000 : 68 }}
        >
          <div className={`flex items-center gap-4 justify-center ${open ? '' : 'justify-between'}`}>
            <div className={`flex items-center gap-4 ${open ? '' : 'ml-3'}`}>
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

              <div className={`min-w-0 ${open ? 'text-center' : 'text-left'}`}>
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

            <div className="ml-auto">
              <button
                aria-expanded={open}
                onClick={(e) => { e.stopPropagation(); setOpen(!open) }}
                className="text-gray-600 hover:text-gray-900 bg-transparent p-1 rounded"
                aria-label={open ? 'Ocultar encabezado' : 'Mostrar encabezado'}
                onMouseDown={(e) => e.stopPropagation()}
              >
                {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
            </div>
          </div>

          {open && (
            <div className="mt-3 text-sm text-muted-foreground text-left">
              {sanitizedDescription ? (
                <div dangerouslySetInnerHTML={{ __html: sanitizedDescription }} />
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
