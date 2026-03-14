// PASO 6 — Carga robusta de productos con variantes
// Depende de: app/api/products/route.ts
// Es importado por: components/public-forms/ProductSelection.tsx

import { useState, useRef, useCallback } from 'react'
import type { Product } from '@/types/database'

interface UseInfiniteProductsResult {
  products: Product[]
  page: number
  hasMore: boolean
  loading: boolean
  total: number
  categoryTotals: Record<string, number> | null
  init: () => void
  loadMore: () => void
  search: (term: string) => void
}

export function useInfiniteProducts(options: {
  businessId: string
  formTemplateId: string
  categoryId?: string | null
  initialLimit?: number
}) {
  const { businessId, formTemplateId, categoryId = null, initialLimit = 100 } = options

  const [products, setProducts] = useState<Product[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [loading, setLoading] = useState(false)
  const [total, setTotal] = useState(0)
  // track whether we've captured the initial total (global count)
  const initialTotalRef = useRef<number | null>(null)
  // track category totals (count of products per category for this form)
  const categoryTotalsRef = useRef<Record<string, number> | null>(null)
  // refs for loadMore to avoid recreating callback
  const pageRef = useRef(0)
  const hasMoreRef = useRef(true)
  const loadingRef = useRef(false)

  // hold the active search term in a ref
  const searchRef = useRef('')

  // track whether a fetch is currently in-flight to avoid duplicates
  const fetchingRef = useRef(false)
  // used to cancel previous request when search/page resets
  const abortRef = useRef<AbortController | null>(null)

  // CACHÉ ACUMULATIVO: nunca se elimina, solo crece
  // Una vez que un producto entra al caché, se mantiene ahí
  const productCacheRef = useRef<Map<string, Product>>(new Map())

  const fetchPage = useCallback(
    async (pageToFetch: number, replace = false) => {
      // avoid starting another fetch while one is pending (use ref to avoid re-creating callback)
      if (fetchingRef.current) return
      fetchingRef.current = true
      setLoading(true)
      loadingRef.current = true
      // cancel any previous request
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      try {
        const params = new URLSearchParams()
        params.set('page', String(pageToFetch))
        params.set('limit', String(initialLimit))
        if (searchRef.current) params.set('search', searchRef.current)
        params.set('business_id', businessId)
        params.set('form_template_id', formTemplateId)
        if (categoryId) params.set('category_id', categoryId)
        
        const res = await fetch(`/api/products?${params.toString()}`, { signal: controller.signal })
        if (!res.ok) throw new Error('Error fetching products')
        const json = await res.json()
        const { products: fetched = [], hasMore: h, positions = [], total: count = 0, categoryTotals } = json

        // capture the initial total (global product count) once when
        // not performing a search. Do not overwrite this value on
        // subsequent search requests so callers keep the initial count.
        if (!searchRef.current && initialTotalRef.current === null) {
          initialTotalRef.current = count
          setTotal(count)
        }

        // capture category totals if provided (only comes on initial load)
        if (categoryTotals && categoryTotalsRef.current === null) {
          categoryTotalsRef.current = categoryTotals
        }

        // build positions map
        const posMap: Record<string, number> = {}
        if (Array.isArray(positions)) {
          positions.forEach((p: any) => {
            if (p && p.product_id && p.order_index !== null && p.order_index !== undefined) {
              posMap[p.product_id] = p.order_index
            }
          })
        }

        const sortByPos = (a: Product, b: Product) => {
          const pa = posMap[a.id]
          const pb = posMap[b.id]
          if (pa !== undefined && pb !== undefined) return pa - pb
          if (pa !== undefined) return -1
          if (pb !== undefined) return 1
          const oa = (a as any).order_index ?? 0
          const ob = (b as any).order_index ?? 0
          if (oa !== ob) return oa - ob
          return a.name.localeCompare(b.name)
        }

        const fetchedProducts: Product[] = fetched as Product[]
        
        // ALIMENTAR EL CACHÉ: fusionar datos para mantener metadata fresca (ej. variants)
        fetchedProducts.forEach(product => {
          const existing = productCacheRef.current.get(product.id)
          productCacheRef.current.set(product.id, existing ? { ...existing, ...product } : product)
        })
        
        if (replace) {
          const deduped = Array.from(new Map(fetchedProducts.map((p: Product) => [p.id, p])).values())
          deduped.sort(sortByPos)
          setProducts(deduped)
        } else {
          setProducts((prev) => {
            const map = new Map<string, Product>()
            prev.forEach(p => map.set(p.id, p))
            fetchedProducts.forEach(p => map.set(p.id, p))
            const merged = Array.from(map.values())
            merged.sort(sortByPos)
            return merged
          })
        }
        setPage(pageToFetch)
        setHasMore(!!h)        
        // Update refs
        pageRef.current = pageToFetch
        hasMoreRef.current = !!h      } catch (_err) {
        if (_err instanceof DOMException && _err.name === 'AbortError') {
          // ignore cancellations
        } else {
          console.error('useInfiniteProducts fetchPage error', _err)
        }
      } finally {
        fetchingRef.current = false
        setLoading(false)
        loadingRef.current = false
      }
    },
    [businessId, formTemplateId, categoryId, initialLimit]
  )

  const init = useCallback(() => {
    // En lugar de resetear a vacío, mostrar inmediatamente el caché completo
    // Esto evita que productos ya cargados desaparezcan al quitar filtros
    const cachedProducts = Array.from(productCacheRef.current.values())
    
    if (cachedProducts.length > 0) {
      // Ordenar productos del caché por order_index
      cachedProducts.sort((a, b) => {
        const oa = (a as any).order_index ?? 0
        const ob = (b as any).order_index ?? 0
        if (oa !== ob) return oa - ob
        return a.name.localeCompare(b.name)
      })
      setProducts(cachedProducts)
    } else {
      setProducts([])
    }
    
    setPage(0)
    setHasMore(true)
    pageRef.current = 0
    hasMoreRef.current = true
    // Usar replace=false para fusionar con el caché en lugar de reemplazar
    fetchPage(0, cachedProducts.length > 0 ? false : true)
  }, [fetchPage])

  const loadMore = useCallback(() => {
    if (loadingRef.current || fetchingRef.current || !hasMoreRef.current) return
    // only load next page if result length suggests there may be more
    fetchPage(pageRef.current + 1, false)
  }, [fetchPage])

  const search = useCallback((term: string) => {
    searchRef.current = term
    
    // Si el término está vacío (se quitó la búsqueda), mostrar el caché completo
    if (term === '') {
      const cachedProducts = Array.from(productCacheRef.current.values())
      
      if (cachedProducts.length > 0) {
        // Ordenar productos del caché por order_index
        cachedProducts.sort((a, b) => {
          const oa = (a as any).order_index ?? 0
          const ob = (b as any).order_index ?? 0
          if (oa !== ob) return oa - ob
          return a.name.localeCompare(b.name)
        })
        setProducts(cachedProducts)
      } else {
        setProducts([])
      }
      
      setPage(0)
      setHasMore(true)
      pageRef.current = 0
      hasMoreRef.current = true
      // Usar replace=false para fusionar con el caché
      fetchPage(0, cachedProducts.length > 0 ? false : true)
    } else {
      // Búsqueda activa: resetear y buscar en el servidor
      // Los resultados también alimentarán el caché
      setProducts([])
      setPage(0)
      setHasMore(true)
      pageRef.current = 0
      hasMoreRef.current = true
      fetchPage(0, true)
    }
  }, [fetchPage])

  return {
    products,
    page,
    hasMore,
    loading,
    total,
    categoryTotals: categoryTotalsRef.current,
    init,
    loadMore,
    search,
  } as UseInfiniteProductsResult
}
