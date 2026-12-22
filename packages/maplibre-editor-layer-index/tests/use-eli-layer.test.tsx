// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { getLayerHydrated } from '../src/core/data'
import type { EliLayer } from '../src/core/types'
import { useEliLayer } from '../src/react/use-eli-layer'

vi.mock('../src/core/data', () => ({ getLayerHydrated: vi.fn() }))

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('tries again when the data cannot be loaded, until it unmounts', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers()
  const load = vi.mocked(getLayerHydrated)
  load.mockRejectedValue(new Error('offline'))

  let shown: EliLayer | null = null
  function Probe({ id }: { id: string }) {
    const layer = useEliLayer(id)
    return <>{((shown = layer), null)}</>
  }
  const root = createRoot(document.createElement('div'))
  await act(async () => root.render(<Probe id="a" />))
  await act(async () => vi.advanceTimersByTimeAsync(1000))
  expect(load).toHaveBeenCalledTimes(2)
  expect(shown).toBeNull()

  load.mockResolvedValue({ id: 'a' } as EliLayer)
  await act(async () => vi.advanceTimersByTimeAsync(2000))
  expect(shown).toEqual({ id: 'a' })

  load.mockRejectedValue(new Error('offline'))
  await act(async () => root.render(<Probe id="b" />))
  expect(shown).toBeNull()
  await act(async () => root.unmount())
  load.mockClear()
  await vi.advanceTimersByTimeAsync(60_000)
  expect(load).not.toHaveBeenCalled()
})
