import type { RasterSourceSpec } from '../core/specs'
import type { BBox } from '../core/types'
import { isPrivateRasterId, type PrivateRaster } from './private-rasters'

/** A raster background of the app itself, for maps that are not in ELI. */
export type RasterBackground = {
  id: string
  name: string
  tiles: string[]
  /** Default 256. */
  tileSize?: number
  scheme?: 'xyz' | 'tms'
  minzoom?: number
  maxzoom?: number
  /** Extent with tiles, `[west, south, east, north]`; MapLibre asks for no tile outside it. */
  bounds?: BBox
  attributionHtml?: string
}

/** What a background id stands for, see {@link resolveBackground}. */
export type BackgroundChoice<Raster extends RasterBackground = RasterBackground> =
  | { kind: 'basemap'; id: string }
  | { kind: 'raster'; id: string; raster: Raster }
  | { kind: 'private'; id: string; raster: PrivateRaster }
  | { kind: 'eli'; id: string }

export type ResolveBackgroundOptions<Raster extends RasterBackground = RasterBackground> = {
  /** The id that stands for "only the basemap". Default `none`. */
  basemapId?: string
  /** The app's own rasters. */
  rasters?: readonly Raster[]
  /** The private rasters of this browser. */
  privateRasters?: readonly PrivateRaster[]
}

/**
 * Resolve a background id, e.g. from the page URL. No id, and a private id this browser does not
 * have (a link shared by someone else, a removed raster), mean the basemap. Every id that is not
 * known otherwise is taken for an ELI id, without checking that ELI has it.
 */
export function resolveBackground<Raster extends RasterBackground = RasterBackground>(
  id: string | null | undefined,
  options: ResolveBackgroundOptions<Raster> = {},
): BackgroundChoice<Raster> {
  const { basemapId = 'none', rasters = [], privateRasters = [] } = options
  if (!id || id === basemapId) return { kind: 'basemap', id: basemapId }

  const raster = rasters.find((item) => item.id === id)
  if (raster) return { kind: 'raster', id, raster }

  if (isPrivateRasterId(id)) {
    const privateRaster = privateRasters.find((item) => item.id === id)
    return privateRaster
      ? { kind: 'private', id, raster: privateRaster }
      : { kind: 'basemap', id: basemapId }
  }

  return { kind: 'eli', id }
}

/** Build a MapLibre `RasterSourceSpecification` for an app-own or private raster. */
export function getBackgroundSourceSpec(
  raster: RasterBackground | PrivateRaster,
): RasterSourceSpec {
  if (!('tiles' in raster)) return { type: 'raster', tiles: [raster.url], tileSize: 256 }
  return {
    type: 'raster',
    tiles: raster.tiles,
    tileSize: raster.tileSize ?? 256,
    ...(raster.scheme ? { scheme: raster.scheme } : {}),
    ...(raster.minzoom !== undefined ? { minzoom: raster.minzoom } : {}),
    ...(raster.maxzoom !== undefined ? { maxzoom: raster.maxzoom } : {}),
    ...(raster.bounds ? { bounds: raster.bounds } : {}),
    ...(raster.attributionHtml ? { attribution: raster.attributionHtml } : {}),
  }
}

/**
 * Label for a small button, e.g. of a favourite: the last year in the name, else the name cut to
 * `maxLength` characters (default 10, including the `…`).
 */
export function shortBackgroundLabel(name: string, maxLength = 10): string {
  const year = name.match(/\b(?:19|20)\d{2}\b/g)?.at(-1)
  if (year) return year
  const trimmed = name.trim()
  return trimmed.length > maxLength ? `${trimmed.slice(0, maxLength - 1).trimEnd()}…` : trimmed
}
