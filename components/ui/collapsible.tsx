"use client"

import { Collapsible as CollapsiblePrimitive } from "radix-ui"
import { useId } from 'react'

function Collapsible({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.Root>) {
  return <CollapsiblePrimitive.Root data-slot="collapsible" {...props} />
}

function CollapsibleTrigger({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleTrigger>) {
  return (
    <CollapsiblePrimitive.CollapsibleTrigger
      data-slot="collapsible-trigger"
      {...props}
    />
  )
}

function CollapsibleContent({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleContent>) {
  // Generar un id estable usando React.useId para evitar diferencias
  // entre renderizado en servidor y cliente cuando Radix genera ids internamente.
  const reactId = useId()
  const normalized = `collapsible-${reactId.replace(/[:.]/g, "-")}`

  return (
    <CollapsiblePrimitive.CollapsibleContent
      data-slot="collapsible-content"
      id={props.id ?? normalized}
      suppressHydrationWarning
      {...props}
    />
  )
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent }
