// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resolveBackground } from '../src/backgrounds/index'
import { BackgroundLayer, type BackgroundLayerProps } from '../src/backgrounds/react'

type Props = Record<string, unknown>

const rendered = vi.hoisted(() => ({
  source: null as Record<string, unknown> | null,
  layer: null as Record<string, unknown> | null,
  mounts: 0,
}))

// Stand-ins that record their props; there is no WebGL map in this environment.
vi.mock('react-map-gl/maplibre', async () => {
  const { useEffect } = await import('react')
  function useRecorded(slot: 'source' | 'layer', props: Props) {
    useEffect(() => {
      rendered[slot] = props
      return () => {
        rendered[slot] = null
      }
    }, [slot, props])
  }
  return {
    useMap: () => ({}),
    Source: (props: Props) => {
      useRecorded('source', props)
      useEffect(() => {
        rendered.mounts += 1
      }, [])
      return null
    },
    Layer: (props: Props) => {
      useRecorded('layer', props)
      return null
    },
  }
})

const own = { id: 'survey', name: 'Survey', tiles: ['https://t/{z}/{x}/{y}'], maxzoom: 20 }
const flight = { id: 'private-a', title: 'Flight', url: 'https://x/{z}/{x}/{y}' }

let root: Root

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  rendered.mounts = 0
  root = createRoot(document.createElement('div'))
})
afterEach(async () => {
  await act(async () => root.unmount())
  vi.unstubAllGlobals()
})

async function show(id: string, props: Partial<BackgroundLayerProps> = {}) {
  const background = resolveBackground(id, { rasters: [own], privateRasters: [flight] })
  await act(async () => root.render(<BackgroundLayer background={background} {...props} />))
}

describe('BackgroundLayer', () => {
  it('renders nothing for the basemap', async () => {
    await show('none')
    expect(rendered.source).toBeNull()
    expect(rendered.layer).toBeNull()
  })

  it('renders app-own and private rasters', async () => {
    await show('survey', { beforeId: 'roads', paint: { 'raster-opacity': 0.5 } })
    expect(rendered.source).toMatchObject({ id: 'eli-background', tiles: own.tiles, maxzoom: 20 })
    expect(rendered.layer).toEqual({
      id: 'eli-background',
      type: 'raster',
      source: 'eli-background',
      beforeId: 'roads',
      paint: { 'raster-opacity': 0.5 },
    })

    await show('private-a', { id: 'imagery' })
    expect(rendered.source).toMatchObject({ id: 'imagery', tiles: [flight.url] })
    expect(rendered.layer).toMatchObject({ id: 'imagery', source: 'imagery' })
  })

  it('hydrates an ELI id and drops the previous background at once', async () => {
    await show('Berlin-2024', { beforeId: 'roads' })
    await vi.waitFor(() => expect(rendered.layer).not.toBeNull())
    expect(rendered.source).toMatchObject({ id: 'eli-background', type: 'raster' })
    expect(rendered.layer).toMatchObject({ source: 'eli-background', beforeId: 'roads' })
    // The source limits the tiles; a layer maxzoom would hide the imagery instead.
    expect(rendered.layer).not.toHaveProperty('maxzoom')

    await show('no-longer-in-eli')
    expect(rendered.source).toBeNull()
  })

  it('renders an ELI layer that needs a key only with the key', async () => {
    await show('tf-cycle', { apiKeys: { apikey: 'k' } })
    await vi.waitFor(() => expect(rendered.source).not.toBeNull())
    expect(JSON.stringify(rendered.source)).not.toContain('{apikey}')
    await show('tf-cycle')
    expect(rendered.source).toBeNull()
  })

  it('remounts for another source, not for another paint', async () => {
    await show('survey')
    await show('survey', { paint: { 'raster-opacity': 0.5 } })
    expect(rendered.mounts).toBe(1)
    await show('private-a')
    expect(rendered.mounts).toBe(2)
  })
})
