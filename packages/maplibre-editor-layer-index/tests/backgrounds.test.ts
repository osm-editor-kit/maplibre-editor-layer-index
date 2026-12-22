import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  checkPrivateRasterUrl,
  defaultPrivateRasterTitle,
  getBackgroundSourceSpec,
  isPrivateRasterId,
  newPrivateRasterId,
  readPrivateRasters,
  resolveBackground,
  shortBackgroundLabel,
  writePrivateRasters,
  type PrivateRaster,
  type RasterBackground,
} from '../src/backgrounds/index'
import { getLayers } from '../src/index'

const own: RasterBackground = { id: 'survey', name: 'Survey', tiles: ['https://t/{z}/{x}/{y}'] }
const flight: PrivateRaster = {
  id: 'private-abc123',
  title: 'Flight 2025',
  url: 'https://x/{z}/{x}/{y}.png',
}

describe('resolveBackground', () => {
  const options = { rasters: [own], privateRasters: [flight] }

  it('resolves the basemap, app-own, private and ELI ids', () => {
    expect(resolveBackground('none', options)).toEqual({ kind: 'basemap', id: 'none' })
    expect(resolveBackground('survey', options)).toEqual({
      kind: 'raster',
      id: 'survey',
      raster: own,
    })
    expect(resolveBackground('private-abc123', options)).toEqual({
      kind: 'private',
      id: 'private-abc123',
      raster: flight,
    })
    expect(resolveBackground('Berlin-2024', options)).toEqual({ kind: 'eli', id: 'Berlin-2024' })
  })

  it('means the basemap without an id', () => {
    for (const id of [undefined, null, '']) {
      expect(resolveBackground(id, { basemapId: 'positron' })).toEqual({
        kind: 'basemap',
        id: 'positron',
      })
    }
  })

  it('falls back to the basemap for a private id this browser does not have', () => {
    expect(resolveBackground('private-other', options).kind).toBe('basemap')
    expect(resolveBackground('private', options).kind).toBe('basemap')
  })
})

describe('private raster ids', () => {
  it('skips ids that are taken', () => {
    const values = [0.111111, 0.111111, 0.222222]
    const random = () => values.shift() ?? 0.5
    const first = newPrivateRasterId([], random)
    const second = newPrivateRasterId([{ id: first }], random)
    expect(first).toMatch(/^private-[a-z0-9]{6}$/)
    expect(second).toMatch(/^private-[a-z0-9]{6}$/)
    expect(second).not.toBe(first)
  })

  it('always has a suffix', () => {
    expect(newPrivateRasterId([], () => 0)).toBe('private-000000')
  })

  it('never claims an ELI id', () => {
    expect(getLayers().filter((layer) => isPrivateRasterId(layer.id))).toEqual([])
  })
})

describe('checkPrivateRasterUrl', () => {
  it('accepts an https template', () => {
    expect(checkPrivateRasterUrl(' https://x/{z}/{x}/{y}.png?key=1 ')).toBeNull()
  })

  it('names what is wrong', () => {
    expect(checkPrivateRasterUrl('http://x/{z}/{x}/{y}')).toEqual({ reason: 'not-https' })
    expect(checkPrivateRasterUrl('https://')).toEqual({ reason: 'not-https' })
    expect(checkPrivateRasterUrl('https://x/{z}/tile.png')).toEqual({
      reason: 'missing-placeholders',
      missing: ['{x}', '{y}'],
    })
  })
})

describe('defaultPrivateRasterTitle', () => {
  it('keeps host and path, without the parts that may hold a secret', () => {
    expect(defaultPrivateRasterTitle(' https://www.x.org/t/{z}/{x}/{y}.png?key=secret ')).toBe(
      'x.org/t/{z}/{x}/{y}.png',
    )
    expect(defaultPrivateRasterTitle('https://me:secret@x.org/{z}/{x}/{y}#secret')).toBe(
      'x.org/{z}/{x}/{y}',
    )
    expect(defaultPrivateRasterTitle('https://me:sec?ret@x.org/{z}/{x}/{y}&key=secret')).toBe(
      'x.org/{z}/{x}/{y}',
    )
    expect(defaultPrivateRasterTitle('https://x.org/{z}/{x}/{y}@2x.png')).toBe(
      'x.org/{z}/{x}/{y}@2x.png',
    )
  })
})

describe('readPrivateRasters / writePrivateRasters', () => {
  afterEach(() => vi.unstubAllGlobals())

  function stubStorage(entries: Record<string, string> = {}) {
    const stored = new Map(Object.entries(entries))
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
    })
  }

  it('reads back what was written, per key', () => {
    stubStorage()
    expect(readPrivateRasters('a')).toEqual([])
    expect(writePrivateRasters('a', [flight])).toBe(true)
    expect(readPrivateRasters('a')).toEqual([flight])
    expect(readPrivateRasters('b')).toEqual([])
  })

  it('drops unreadable entries', () => {
    stubStorage({ broken: '{', object: '{}', mixed: JSON.stringify([flight, null, { id: 1 }]) })
    expect(readPrivateRasters('broken')).toEqual([])
    expect(readPrivateRasters('object')).toEqual([])
    expect(readPrivateRasters('mixed')).toEqual([flight])
  })

  it('survives blocked or missing storage', () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
    expect(readPrivateRasters('a')).toEqual([])
    expect(writePrivateRasters('a', [flight])).toBe(false)
    vi.stubGlobal('localStorage', undefined)
    expect(readPrivateRasters('a')).toEqual([])
  })
})

describe('getBackgroundSourceSpec', () => {
  it('builds a source from an app-own or private raster', () => {
    expect(
      getBackgroundSourceSpec({
        ...own,
        minzoom: 0,
        maxzoom: 20,
        bounds: [13, 52, 14, 53],
        attributionHtml: '© Survey',
      }),
    ).toEqual({
      type: 'raster',
      tiles: own.tiles,
      tileSize: 256,
      minzoom: 0,
      maxzoom: 20,
      bounds: [13, 52, 14, 53],
      attribution: '© Survey',
    })
    expect(getBackgroundSourceSpec(flight)).toEqual({
      type: 'raster',
      tiles: [flight.url],
      tileSize: 256,
    })
  })
})

describe('getBackgroundSourceSpec with extra fields', () => {
  it('keeps the tiles of an app-own raster that has a url of its own', () => {
    const withHomepage = { ...own, url: 'https://homepage' }
    expect(getBackgroundSourceSpec(withHomepage).tiles).toEqual(own.tiles)
  })
})

describe('shortBackgroundLabel', () => {
  it('uses the last year of the name', () => {
    expect(shortBackgroundLabel('Berlin/Geoportal DOP20RGB (2024)')).toBe('2024')
    expect(shortBackgroundLabel('Ontario Mosaic 2018-2022')).toBe('2022')
  })

  it('shortens a name without a year', () => {
    expect(shortBackgroundLabel('Esri')).toBe('Esri')
    expect(shortBackgroundLabel('Bing aerial imagery')).toBe('Bing aeri…')
    expect(shortBackgroundLabel('Esri World Imagery', 6)).toBe('Esri…')
  })
})
