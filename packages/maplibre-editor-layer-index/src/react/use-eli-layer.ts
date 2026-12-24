import { useEffect, useState } from 'react'
import { getLayerHydrated } from '../core/data'
import type { EliLayer } from '../core/types'

/** Waits before the second and the third attempt; after that the hook gives up. */
const RETRY_DELAYS_MS = [1000, 2000]

/**
 * The ELI layer of an id, with its tile URLs. `null` without an id, while loading, and for an id
 * ELI does not have (any more). When its data cannot be loaded, it stays `null`: the hook makes
 * three attempts within a few seconds, then waits until the browser is back online. It does not
 * retry for ever, because a chunk removed by a new deploy never comes back, and each failed import
 * fires `vite:preloadError`, on which some apps reload the page.
 */
export function useEliLayer(id: string | null | undefined): EliLayer | null {
  const [layer, setLayer] = useState<EliLayer | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    let gaveUp = false
    let retries = 0
    let timer: ReturnType<typeof setTimeout> | undefined

    const load = () => {
      getLayerHydrated(id).then(
        (hydrated) => {
          if (!cancelled) setLayer(hydrated ?? null)
        },
        () => {
          if (cancelled) return
          const delay = RETRY_DELAYS_MS[retries]
          retries += 1
          if (delay === undefined) gaveUp = true
          else timer = setTimeout(load, delay)
        },
      )
    }
    const loadWhenOnline = () => {
      // Also while an attempt is still running: if it fails, the hook must not give up.
      retries = 0
      if (!gaveUp) return
      gaveUp = false
      load()
    }
    load()
    window.addEventListener('online', loadWhenOnline)

    return () => {
      cancelled = true
      clearTimeout(timer)
      window.removeEventListener('online', loadWhenOnline)
    }
  }, [id])

  // Never hand out the layer of the previous id while the next one loads.
  return layer && layer.id === id ? layer : null
}
