import { useEffect, useState } from 'react'
import { getLayerHydrated } from '../core/data'
import type { EliLayer } from '../core/types'

const MAX_RETRY_DELAY_MS = 30_000

/**
 * The ELI layer of an id, with its tile URLs. `null` without an id, while loading, and for an id
 * ELI does not have (any more). When its data cannot be loaded, e.g. offline, it stays `null` and
 * the hook tries again, after one second at first and at most every 30 seconds.
 */
export function useEliLayer(id: string | null | undefined): EliLayer | null {
  const [layer, setLayer] = useState<EliLayer | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const load = (retryDelay: number) => {
      getLayerHydrated(id).then(
        (hydrated) => {
          if (!cancelled) setLayer(hydrated ?? null)
        },
        () => {
          if (cancelled) return
          timer = setTimeout(load, retryDelay, Math.min(retryDelay * 2, MAX_RETRY_DELAY_MS))
        },
      )
    }
    load(1000)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [id])

  // Never hand out the layer of the previous id while the next one loads.
  return layer && layer.id === id ? layer : null
}
