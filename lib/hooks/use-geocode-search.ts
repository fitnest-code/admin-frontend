import { useCallback, useEffect, useRef, useState } from 'react'
import { apiGet } from '@/lib/api/client'

const MIN_LENGTH = 3
const DELAY_MS = 600

/** Debounced forward-geocoding suggestions; a newer search aborts the previous request. */
export function useGeocodeSearch() {
  const [suggestions, setSuggestions] = useState<any[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const controller = useRef<AbortController | null>(null)

  const cancel = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    controller.current?.abort()
    controller.current = null
  }, [])

  useEffect(() => cancel, [cancel])

  const search = useCallback(
    (query: string) => {
      cancel()
      if (!query || query.length < MIN_LENGTH) {
        setSuggestions([])
        setIsSearching(false)
        return
      }
      timer.current = setTimeout(async () => {
        const ctrl = new AbortController()
        controller.current = ctrl
        setIsSearching(true)
        try {
          const data = await apiGet<unknown>('/api/v1/admin/gyms/geocoding/forward', {
            params: { query },
            signal: ctrl.signal,
          })
          setSuggestions(Array.isArray(data) ? data : [])
        } catch (error) {
          if (ctrl.signal.aborted) return
          console.error('Geocoding proxy error:', error)
        } finally {
          if (controller.current === ctrl) setIsSearching(false)
        }
      }, DELAY_MS)
    },
    [cancel],
  )

  return { suggestions, setSuggestions, isSearching, search }
}
