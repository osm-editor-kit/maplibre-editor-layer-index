import { Fragment } from 'react'
import { Layer, Source } from 'react-map-gl/maplibre'
import { hasRequiredKeys } from '../core/apiKeys'
import {
  getRasterLayerSpec,
  getRasterSourceSpec,
  type RasterLayerSpec,
  type RasterSourceOptions,
  type RasterSourceSpec,
} from '../core/specs'
import { useEliLayer } from '../react/use-eli-layer'
import { getBackgroundSourceSpec, type BackgroundChoice } from './resolve'

export type BackgroundLayerProps = RasterSourceOptions & {
  /** The background to show, see `resolveBackground`. A `basemap` renders nothing. */
  background: BackgroundChoice
  /**
   * Id of the source and the layer, default `eli-background`. Never use `background`: most
   * basemap styles have a layer of that id, and react-map-gl would change and later remove that
   * one instead of adding yours.
   */
  id?: string
  /**
   * Style layer to insert the imagery below, e.g. the first road label of the basemap. It must
   * exist: MapLibre does not add a layer whose `beforeId` is missing. Default: on top of
   * every layer the map has at that moment, your data layers included.
   */
  beforeId?: string
  /** Raster paint properties, e.g. `{ 'raster-opacity': 0.8 }`. */
  paint?: RasterLayerSpec['paint']
}

/** Renders one background as react-map-gl `<Source>` and `<Layer>`. Use it inside a `<Map>`. */
export function BackgroundLayer({
  background,
  id = 'eli-background',
  beforeId,
  paint,
  apiKeys,
  pixelRatio,
}: BackgroundLayerProps) {
  const eliLayer = useEliLayer(background.kind === 'eli' ? background.id : null)

  let source: RasterSourceSpec
  let layer: RasterLayerSpec
  if (background.kind === 'raster' || background.kind === 'private') {
    source = getBackgroundSourceSpec(background.raster)
    layer = { id, type: 'raster', source: id, ...(paint ? { paint } : {}) }
  } else if (eliLayer && hasRequiredKeys(eliLayer.requiresKeys, apiKeys)) {
    source = getRasterSourceSpec(eliLayer, { apiKeys, pixelRatio })
    layer = getRasterLayerSpec(eliLayer, { id, source: id, paint })
  } else {
    return null
  }

  // A new key per source: react-map-gl can update the tiles of a raster source, but not its zoom
  // range or attribution, and it does not allow another id. So remount both instead.
  return (
    <Fragment key={JSON.stringify([id, source])}>
      <Source id={id} {...source} />
      <Layer {...layer} beforeId={beforeId} />
    </Fragment>
  )
}
