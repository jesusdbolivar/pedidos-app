import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PublicOrderForm } from '../PublicOrderForm'

const {
  pushMock,
  toastErrorMock,
  toastSuccessMock,
  toastWarningMock,
} = vi.hoisted(() => ({
  pushMock: vi.fn(),
  toastErrorMock: vi.fn(),
  toastSuccessMock: vi.fn(),
  toastWarningMock: vi.fn(),
}))

type SupabaseScenario = {
  monthOrderCount?: number
  maxOrdersPerMonth?: number
  additionalOrders?: number
}

let supabaseScenario: SupabaseScenario = {}
let insertedOrder: Record<string, unknown> | null = null
let insertedItems: Array<Record<string, unknown>> | null = null

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}))

vi.mock('sonner', () => ({
  toast: {
    error: toastErrorMock,
    success: toastSuccessMock,
    warning: toastWarningMock,
    loading: vi.fn(),
    dismiss: vi.fn(),
  },
}))

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: any }) => <>{children}</>,
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
}))

vi.mock('../ProductSelection', () => ({
  ProductSelection: ({ setSelectedProducts, onProductsChange }: any) => (
    <div>
      <button
        type="button"
        onClick={() => {
          onProductsChange([
            {
              id: 'prod-1',
              name: 'Arepa',
              price_normal: 10000,
              price_wholesale: 7000,
              variants: [],
            },
          ])
          setSelectedProducts({ 'prod-1::base': 2 })
        }}
      >
        seleccionar-normal
      </button>
      <button
        type="button"
        onClick={() => {
          onProductsChange([
            {
              id: 'prod-1',
              name: 'Arepa',
              price_normal: 10000,
              price_wholesale: 7000,
              variants: [],
            },
          ])
          setSelectedProducts({ 'prod-1::base': 1 })
        }}
      >
        seleccionar-wholesale-1
      </button>
      <button
        type="button"
        onClick={() => {
          onProductsChange([
            {
              id: 'prod-2',
              name: 'Pizza',
              price_normal: 20000,
              price_wholesale: 15000,
              variants: [{ id: 'var-1', name: 'Grande', price_override: 25000, is_active: true }],
            },
          ])
          setSelectedProducts({ 'prod-2::base': 1 })
        }}
      >
        seleccionar-sin-variante
      </button>
      <button
        type="button"
        onClick={() => {
          onProductsChange([
            {
              id: 'prod-2',
              name: 'Pizza',
              price_normal: 20000,
              price_wholesale: 15000,
              variants: [{ id: 'var-1', name: 'Grande', price_override: 25000, is_active: true }],
            },
          ])
          setSelectedProducts({ 'prod-2::var-1': 1 })
        }}
      >
        seleccionar-con-variante
      </button>
    </div>
  ),
}))

vi.mock('../ProductSelectionCustom', () => ({
  ProductSelectionCustom: ({ setSelectedProducts, onProductsChange }: any) => (
    <div>
      <button
        type="button"
        onClick={() => {
          onProductsChange([
            {
              id: 'prod-1',
              name: 'Arepa',
              price_normal: 10000,
              price_wholesale: 7000,
              variants: [],
            },
          ])
          setSelectedProducts({ 'prod-1::base': 2 })
        }}
      >
        seleccionar-custom
      </button>
    </div>
  ),
}))

vi.mock('../ContactInfoSection', () => ({
  ContactInfoSection: ({ onComplete, onSubmitDirect, setValue }: any) => {
    const now = new Date()
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000)
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000)
    const validDate = tomorrow.toISOString().slice(0, 10)
    const pastDate = yesterday.toISOString().slice(0, 10)
    const validDateTime = `${validDate}T10:30`
    const invalidSlotDateTime = `${validDate}T12:30`

    const submitAfterStateSync = () => {
      setTimeout(() => {
        onSubmitDirect?.()
      }, 120)
    }

    return (
      <div>
        <button
          type="button"
          onClick={() => {
            setValue('customer_data', { nombre: 'Ana', whatsapp: '3001234567' })
            onComplete({
              nombre: 'Ana',
              whatsapp: '3001234567',
              direccion: 'Calle 1',
              requiere_domicilio: true,
              fulfillment_type: 'delivery',
              delivery_date: validDate,
              delivery_time_slot: '',
            })
            submitAfterStateSync()
          }}
        >
          contacto-delivery-submit-date
        </button>
        <button
          type="button"
          onClick={() => {
            setValue('customer_data', { nombre: 'Ana', whatsapp: '3001234567' })
            onComplete({
              nombre: 'Ana',
              whatsapp: '3001234567',
              direccion: '',
              requiere_domicilio: false,
              fulfillment_type: 'takeaway',
              delivery_date: validDate,
              delivery_time_slot: '',
            })
            submitAfterStateSync()
          }}
        >
          contacto-takeaway-submit-date
        </button>
        <button
          type="button"
          onClick={() => {
            setValue('customer_data', { nombre: 'Ana', whatsapp: '3001234567' })
            onComplete({
              nombre: 'Ana',
              whatsapp: '3001234567',
              direccion: 'Calle 1',
              requiere_domicilio: true,
              fulfillment_type: 'delivery',
              delivery_date: pastDate,
              delivery_time_slot: '',
            })
            submitAfterStateSync()
          }}
        >
          contacto-past-date-submit
        </button>
        <button
          type="button"
          onClick={() => {
            setValue('customer_data', { nombre: 'Ana', whatsapp: '3001234567' })
            onComplete({
              nombre: 'Ana',
              whatsapp: '3001234567',
              direccion: 'Calle 1',
              requiere_domicilio: true,
              fulfillment_type: 'delivery',
              delivery_date: invalidSlotDateTime,
              delivery_time_slot: '',
            })
            submitAfterStateSync()
          }}
        >
          contacto-invalid-slot-submit
        </button>
        <button
          type="button"
          onClick={() => {
            setValue('customer_data', { nombre: 'Ana', whatsapp: '3001234567' })
            onComplete({
              nombre: 'Ana',
              whatsapp: '3001234567',
              direccion: 'Calle 1',
              requiere_domicilio: true,
              fulfillment_type: 'delivery',
              delivery_date: validDateTime,
              delivery_time_slot: '',
            })
            submitAfterStateSync()
          }}
        >
          contacto-valid-datetime-submit
        </button>
        <button
          type="button"
          onClick={() => {
            setValue('customer_data', { nombre: 'Ana', whatsapp: '3001234567' })
            onComplete({
              nombre: 'Ana',
              whatsapp: '3001234567',
              direccion: 'Calle 1',
              requiere_domicilio: true,
              fulfillment_type: 'delivery',
              delivery_date: validDate,
              delivery_time_slot: '',
            })
          }}
        >
          contacto-solo-completar
        </button>
      </div>
    )
  },
}))

vi.mock('../CustomerDataForm', () => ({
  CustomerDataForm: ({ watch, setValue }: any) => (
    <div>
      <button
        type="button"
        onClick={() => {
          const current = watch('customer_data') || {}
          setValue('customer_data', { ...current, custom_nit: '123456789' })
        }}
      >
        set-custom-field
      </button>
    </div>
  ),
}))

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: (table: string) => {
      const state: {
        action?: 'select' | 'insert' | 'update'
        filters: Record<string, unknown>
        singleResult: boolean
        payload?: unknown
      } = {
        filters: {},
        singleResult: false,
      }

      const builder: any = {
        select: () => {
          state.action = 'select'
          return builder
        },
        eq: (key: string, value: unknown) => {
          state.filters[key] = value
          return builder
        },
        gte: () => builder,
        in: () => builder,
        single: () => {
          state.singleResult = true
          return builder
        },
        insert: (payload: unknown) => {
          state.action = 'insert'
          state.payload = payload
          return Promise.resolve(resolveQuery(table, state))
        },
        update: (payload: unknown) => {
          state.action = 'update'
          state.payload = payload
          return builder
        },
        then: (resolve: (value: any) => void, reject: (reason?: unknown) => void) =>
          Promise.resolve(resolveQuery(table, state)).then(resolve, reject),
      }

      return builder
    },
    storage: {
      from: () => ({
        upload: vi.fn().mockResolvedValue({ error: null }),
        getPublicUrl: vi.fn().mockReturnValue({ data: { publicUrl: 'https://cdn.test/proof.png' } }),
      }),
    },
  }),
}))

function resolveQuery(table: string, state: { action?: 'select' | 'insert' | 'update'; filters: Record<string, unknown>; singleResult: boolean; payload?: unknown }) {
  if (table === 'businesses' && state.action === 'select') {
    if (state.filters.id) {
      return { data: { tenant_id: 'tenant-1' }, error: null }
    }
    if (state.filters.tenant_id) {
      return { data: [{ id: 'business-1' }], error: null }
    }
  }

  if (table === 'feature_flags' && state.action === 'select') {
    return {
      data: {
        max_orders_per_month: supabaseScenario.maxOrdersPerMonth ?? 500,
        additional_orders: supabaseScenario.additionalOrders ?? 0,
      },
      error: null,
    }
  }

  if (table === 'feature_flags' && state.action === 'update') {
    return { data: null, error: null }
  }

  if (table === 'orders' && state.action === 'select') {
    return { count: supabaseScenario.monthOrderCount ?? 0, error: null }
  }

  if (table === 'form_templates' && state.action === 'select') {
    return { data: [{ id: 'form-1' }], error: null }
  }

  if (table === 'orders' && state.action === 'insert') {
    insertedOrder = state.payload as Record<string, unknown>
    return { error: null }
  }

  if (table === 'order_items' && state.action === 'insert') {
    insertedItems = state.payload as Array<Record<string, unknown>>
    return { error: null }
  }

  return { data: null, error: null }
}

function createForm(overrides: Record<string, unknown> = {}) {
  return {
    id: 'form-1',
    business_id: 'business-1',
    type: 'normal',
    slug: 'menu',
    delivery_date_type: 'date',
    delivery_min_hours: 0,
    delivery_price: 5000,
    wholesale_min_total_quantity: null,
    show_payment_proof: false,
    default_view_mode: 'grid',
    custom_card_template: null,
    business: { slug: 'negocio-demo' },
    delivery_time_by_day: {},
    ...overrides,
  } as any
}

const defaultFields = [
  {
    id: 'locked-1',
    is_locked: true,
    field_name: 'contact_nombre',
    section_name: 'Informacion de Contacto',
  },
] as any

describe('PublicOrderForm critical order creation flow', () => {
  afterEach(() => {
    cleanup()
  })

  beforeEach(() => {
    vi.restoreAllMocks()
    pushMock.mockReset()
    toastErrorMock.mockReset()
    toastSuccessMock.mockReset()
    toastWarningMock.mockReset()
    insertedOrder = null
    insertedItems = null
    supabaseScenario = { monthOrderCount: 0, maxOrdersPerMonth: 500, additionalOrders: 0 }

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/orders/check-form-status')) {
        return {
          json: async () => ({ status: 'open' }),
        } as Response
      }
      if (url.includes('/api/notifications/send')) {
        return {
          json: async () => ({ orderNumber: 'P-123' }),
        } as Response
      }
      if (url.includes('/api/orders/send-confirmation-email')) {
        return {
          json: async () => ({ sent: true }),
        } as Response
      }
      return {
        json: async () => ({}),
      } as Response
    })

    vi.stubGlobal('crypto', { randomUUID: vi.fn(() => 'order-uuid-1') })
  })

  it('creates a valid delivery order and includes delivery cost', async () => {
    const user = userEvent.setup()
    render(<PublicOrderForm form={createForm()} fields={defaultFields} effectiveStatus="open" />)

    await user.click(screen.getAllByRole('button', { name: 'seleccionar-normal' })[0])
    await user.click(screen.getAllByRole('button', { name: 'Continuar' })[0])
    await user.click(screen.getAllByRole('button', { name: 'contacto-delivery-submit-date' })[0])

    await waitFor(() => expect(insertedOrder).not.toBeNull())
    expect(insertedOrder?.fulfillment_type).toBe('delivery')
    expect(insertedOrder?.total_amount).toBe(25000)
    expect((insertedOrder?.form_data as any).costs.delivery_cost).toBe(5000)
    expect(insertedItems?.[0]?.subtotal).toBe(20000)
    expect(pushMock).toHaveBeenCalledWith('/f/negocio-demo/menu/success?order=P-123')
  })

  it('creates takeaway order without delivery surcharge', async () => {
    const user = userEvent.setup()
    render(<PublicOrderForm form={createForm()} fields={defaultFields} effectiveStatus="open" />)

    await user.click(screen.getAllByRole('button', { name: 'seleccionar-normal' })[0])
    await user.click(screen.getAllByRole('button', { name: 'Continuar' })[0])
    await user.click(screen.getAllByRole('button', { name: 'contacto-takeaway-submit-date' })[0])

    await waitFor(() => expect(insertedOrder).not.toBeNull())
    expect(insertedOrder?.fulfillment_type).toBe('takeaway')
    expect(insertedOrder?.total_amount).toBe(20000)
    expect((insertedOrder?.form_data as any).costs.delivery_cost).toBe(0)
  })

  it('rejects order when server says the form is closed', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/orders/check-form-status')) {
        return { json: async () => ({ status: 'closed' }) } as Response
      }
      return { json: async () => ({}) } as Response
    })

    const user = userEvent.setup()
    render(<PublicOrderForm form={createForm()} fields={defaultFields} effectiveStatus="open" />)

    await user.click(screen.getAllByRole('button', { name: 'seleccionar-normal' })[0])
    await user.click(screen.getAllByRole('button', { name: 'Continuar' })[0])
    await user.click(screen.getAllByRole('button', { name: 'contacto-delivery-submit-date' })[0])

    await waitFor(() => {
      expect(toastErrorMock).toHaveBeenCalledWith(
        'El formulario ha cerrado mientras completabas el pedido. Por favor actualiza la página e intenta más tarde.'
      )
    })
    expect(insertedOrder).toBeNull()
  })

  it('enforces wholesale minimum quantity before continuing', async () => {
    const user = userEvent.setup()
    render(
      <PublicOrderForm
        form={createForm({ type: 'wholesale', wholesale_min_total_quantity: 3 })}
        fields={defaultFields}
        effectiveStatus="open"
      />
    )

    await user.click(screen.getAllByRole('button', { name: 'seleccionar-wholesale-1' })[0])
    await user.click(screen.getAllByRole('button', { name: 'Continuar' })[0])

    expect(toastErrorMock).toHaveBeenCalledWith('Pedido mínimo: 3 productos')
  })

  it('requires variant selection when product has active variants', async () => {
    const user = userEvent.setup()
    render(<PublicOrderForm form={createForm()} fields={defaultFields} effectiveStatus="open" />)

    await user.click(screen.getAllByRole('button', { name: 'seleccionar-sin-variante' })[0])
    await user.click(screen.getAllByRole('button', { name: 'Continuar' })[0])

    expect(toastErrorMock).toHaveBeenCalledWith('Debes seleccionar una variante para: Pizza')
  })

  it('rejects date-only orders with past delivery date', async () => {
    const user = userEvent.setup()
    render(
      <PublicOrderForm
        form={createForm({ delivery_date_type: 'date' })}
        fields={defaultFields}
        effectiveStatus="open"
      />
    )

    await user.click(screen.getAllByRole('button', { name: 'seleccionar-normal' })[0])
    await user.click(screen.getAllByRole('button', { name: 'Continuar' })[0])
    await user.click(screen.getAllByRole('button', { name: 'contacto-past-date-submit' })[0])

    await waitFor(() => expect(toastErrorMock).toHaveBeenCalledWith('La fecha de entrega debe ser hoy o en el futuro'))
    expect(insertedOrder).toBeNull()
  })

  it('rejects datetime orders outside configured delivery slots', async () => {
    const user = userEvent.setup()
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
    const selectedDay = dayNames[tomorrow.getDay()]

    render(
      <PublicOrderForm
        form={createForm({
          delivery_date_type: 'datetime',
          delivery_min_hours: 0,
          delivery_time_by_day: {
            [selectedDay]: [{ start: '10:00', end: '11:00' }],
          },
        })}
        fields={defaultFields}
        effectiveStatus="open"
      />
    )

    await user.click(screen.getAllByRole('button', { name: 'seleccionar-normal' })[0])
    await user.click(screen.getAllByRole('button', { name: 'Continuar' })[0])
    await user.click(screen.getAllByRole('button', { name: 'contacto-invalid-slot-submit' })[0])

    await waitFor(() => {
      expect(toastErrorMock).toHaveBeenCalledWith(
        'La hora seleccionada no está dentro de los horarios de entrega disponibles'
      )
    })
    expect(insertedOrder).toBeNull()
  })

  it('propagates custom customer fields into created order', async () => {
    const user = userEvent.setup()
    const customFields = [
      ...defaultFields,
      {
        id: 'custom-nit',
        is_locked: false,
        field_name: 'custom_nit',
        field_type: 'text',
        field_label: 'NIT',
        section_name: 'Facturacion',
        is_required: false,
      },
    ] as any

    const { container } = render(<PublicOrderForm form={createForm()} fields={customFields} effectiveStatus="open" />)

    await user.click(screen.getAllByRole('button', { name: 'seleccionar-normal' })[0])
    await user.click(screen.getAllByRole('button', { name: 'Continuar' })[0])
    await user.click(screen.getAllByRole('button', { name: 'contacto-solo-completar' })[0])
    await user.click(screen.getByRole('button', { name: 'set-custom-field' }))
    const formElement = container.querySelector('form')
    expect(formElement).not.toBeNull()
    fireEvent.submit(formElement as HTMLFormElement)

    await waitFor(() => expect(insertedOrder).not.toBeNull())
    expect((insertedOrder?.form_data as any).custom_nit).toBe('123456789')
  })
})
