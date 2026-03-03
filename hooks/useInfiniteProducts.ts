import { useState, useRef, useCallback } from 'react'
import type { Product } from '@/types/database'

interface UseInfiniteProductsResult {
  products: Product[]
  page: number
  hasMore: boolean
  loading: boolean
  total: number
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
  const { businessId, formTemplateId, categoryId = null, initialLimit = 20 } = options

  const [products, setProducts] = useState<Product[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [loading, setLoading] = useState(false)
  const [total, setTotal] = useState(0)
  // track whether we've captured the initial total (global count)
  const initialTotalRef = useRef<number | null>(null)

  // hold the active search term in a ref
  const searchRef = useRef('')

  // track whether a fetch is currently in-flight to avoid duplicates
  const fetchingRef = useRef(false)
  // used to cancel previous request when search/page resets
  const abortRef = useRef<AbortController | null>(null)

  const fetchPage = useCallback(
    async (pageToFetch: number, replace = false) => {
      // avoid starting another fetch while one is pending (use ref to avoid re-creating callback)
      if (fetchingRef.current) return
      fetchingRef.current = true
      setLoading(true)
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
        const { products: fetched = [], hasMore: h, positions = [], total: count = 0 } = json

        // capture the initial total (global product count) once when
        // not performing a search. Do not overwrite this value on
        // subsequent search requests so callers keep the initial count.
        if (!searchRef.current && initialTotalRef.current === null) {
          initialTotalRef.current = count
          setTotal(count)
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
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          // ignore cancellations
        } else {
          console.error('useInfiniteProducts fetchPage error', err)
        }
      } finally {
        fetchingRef.current = false
        setLoading(false)
      }
    },
    [businessId, formTemplateId, categoryId, initialLimit]
  )

  const init = useCallback(() => {
    setProducts([])
    setPage(0)
    setHasMore(true)
    fetchPage(0, true)
  }, [fetchPage])

  const loadMore = useCallback(() => {
    if (loading || fetchingRef.current || !hasMore) return
    // only load next page if result length suggests there may be more
    fetchPage(page + 1, false)
  }, [fetchPage, hasMore, loading, page])

  const search = useCallback((term: string) => {
    searchRef.current = term
    setProducts([])
    setPage(0)
    setHasMore(true)
    fetchPage(0, true)
  }, [fetchPage])

  return {
    products,
    page,
    hasMore,
    loading,
    total,
    init,
    loadMore,
    search,
  } as UseInfiniteProductsResult
}
