// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { getLayerHydrated } from '../src/core/data'
import type { EliLayer } from '../src/core/types'
import { useEliLayer } from '../src/react/use-eli-layer'

vi.mock('../src/core/data', () => ({ getLayerHydrated: vi.fn() }))

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function Probe({ id }: { id: string }) {
  return useEliLayer(id)?.id ?? 'none'
}

const load = vi.mocked(getLayerHydrated)

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers()
  load.mockReset()
  load.mockRejectedValue(new Error('offline'))
})

it('tries again when the data cannot be loaded, until it unmounts', async () => {
  const container = document.createElement('div')
  const root = createRoot(container)
  await act(async () => root.render(<Probe id="a" />))
  await act(async () => vi.advanceTimersByTimeAsync(1000))
  expect(load).toHaveBeenCalledTimes(2)
  expect(container.textContent).toBe('none')

  load.mockResolvedValue({ id: 'a' } as EliLayer)
  await act(async () => vi.advanceTimersByTimeAsync(2000))
  expect(container.textContent).toBe('a')

  load.mockRejectedValue(new Error('offline'))
  await act(async () => root.render(<Probe id="b" />))
  expect(container.textContent).toBe('none')
  await act(async () => root.unmount())
  load.mockClear()
  await vi.advanceTimersByTimeAsync(60_000)
  expect(load).not.toHaveBeenCalled()
})

it('gives up after three attempts and starts again when the browser is back online', async () => {
  const container = document.createElement('div')
  const root = createRoot(container)
  await act(async () => root.render(<Probe id="a" />))
  await act(async () => vi.advanceTimersByTimeAsync(600_000))
  expect(load).toHaveBeenCalledTimes(3)

  load.mockResolvedValue({ id: 'a' } as EliLayer)
  await act(async () => void window.dispatchEvent(new Event('online')))
  expect(load).toHaveBeenCalledTimes(4)
  expect(container.textContent).toBe('a')

  await act(async () => void window.dispatchEvent(new Event('online')))
  expect(load).toHaveBeenCalledTimes(4)
  await act(async () => root.unmount())
})

it('does not give up when the browser comes back online during the last attempt', async () => {
  const container = document.createElement('div')
  const root = createRoot(container)
  await act(async () => root.render(<Probe id="a" />))
  await act(async () => vi.advanceTimersByTimeAsync(1000))
  let failLastAttempt = () => {}
  load.mockImplementationOnce(
    () => new Promise((_, reject) => (failLastAttempt = () => reject(new Error('offline')))),
  )
  await act(async () => vi.advanceTimersByTimeAsync(2000))
  expect(load).toHaveBeenCalledTimes(3)

  await act(async () => void window.dispatchEvent(new Event('online')))
  expect(load).toHaveBeenCalledTimes(3)
  load.mockResolvedValue({ id: 'a' } as EliLayer)
  await act(async () => failLastAttempt())
  await act(async () => vi.advanceTimersByTimeAsync(1000))
  expect(container.textContent).toBe('a')
  await act(async () => root.unmount())
})

it('ignores the online event after it gave up and unmounted', async () => {
  const root = createRoot(document.createElement('div'))
  await act(async () => root.render(<Probe id="a" />))
  await act(async () => vi.advanceTimersByTimeAsync(10_000))
  expect(load).toHaveBeenCalledTimes(3)
  await act(async () => root.unmount())
  window.dispatchEvent(new Event('online'))
  expect(load).toHaveBeenCalledTimes(3)
})
