# [@osm-editor-kit/maplibre-editor-layer-index](https://npmx.dev/package/@osm-editor-kit/maplibre-editor-layer-index)

Background imagery for your map, straight from the OSM
[Editor Layer Index](https://github.com/osmlab/editor-layer-index) (ELI): aerial photos, cadastral
maps, historic maps and more, for **react-map-gl** and **maplibre-gl**. The package tells you
**which layers cover the current view** and hands you ready-made MapLibre source and layer specs;
rendering and styling stay with you.

> [!NOTE]
> Claude Opus 5.5 wrote and reviewed the code of this package. [@tordans](https://github.com/tordans) specified what it should do and tested and verified its user-facing behavior.

## Install

```bash
npm i @osm-editor-kit/maplibre-editor-layer-index
```

The package is ESM; `require()` works on Node 22+.

## What it does

- Refreshed weekly from ELI and released automatically.
- Small at runtime: a ~550 KB index (~75 KB gzipped) loads up front, tile URLs and coverage polygons
  load on demand, per continent.
- No runtime dependencies beyond GeoJSON types.

**[Try the live preview](https://osm-editor-kit.github.io/maplibre-editor-layer-index/)**

## Usage

| Entry point                          | What it is for                                                                   |
| ------------------------------------ | -------------------------------------------------------------------------------- |
| root                                 | ELI: find layers, load them, build MapLibre specs. Framework-agnostic.           |
| `/react`                             | The same, plus hooks for react-map-gl.                                           |
| `/maplibre`                          | Add and remove an ELI layer in maplibre-gl.                                      |
| `/oam`                               | [OpenAerialMap, live](#openaerialmap-live). Independent of ELI.                  |
| `/backgrounds`, `/backgrounds/react` | [Background picker](#background-picker): mix ELI with your own and private maps. |

### react-map-gl

`useEditorLayerIndex` returns the layers covering the current viewport and updates them when the
map stops moving.

With `maplibre-gl` 6, use `react-map-gl` 8.1.2 or newer: 8.1.1 reads a camera property that
maplibre 6 no longer has, so the map throws on every move and jumps around when zooming.

```tsx
import {
  eliSourceId,
  getRasterLayerSpec,
  getRasterSourceSpec,
  useEditorLayerIndex,
} from '@osm-editor-kit/maplibre-editor-layer-index/react'
import { Fragment } from 'react'
import { Layer, Map, Source } from 'react-map-gl/maplibre'

function ImageryLayers() {
  const { layers } = useEditorLayerIndex({ filter: { categories: ['photo'] } })

  return layers.map((layer) => (
    <Fragment key={layer.id}>
      <Source id={eliSourceId(layer)} {...getRasterSourceSpec(layer)} />
      <Layer {...getRasterLayerSpec(layer, { paint: { 'raster-opacity': 0.8 } })} />
    </Fragment>
  ))
}

function App() {
  return (
    <Map initialViewState={{ longitude: 13.4, latitude: 52.5, zoom: 10 }}>
      <ImageryLayers />
    </Map>
  )
}
```

This draws every match on top of each other to keep the example short. A real app shows `layers`
as a list and renders the one the user picks.

Keep `<Source>` and `<Layer>` as siblings, as react-map-gl recommends, rather than nesting the layer
inside the source.

To render one stored layer, `useEliLayer(id)` returns it with its tile URLs, or `null` while it
loads and when ELI does not have the id. When its data cannot be loaded, it stays `null`: the
hook makes three attempts within a few seconds, then tries again when the browser is back online.

`useEditorLayerIndex` also returns `status`: `'loading'` while data is fetched, `'ready'`, or
`'error'` when a data chunk failed to load. It retries on the next map move, and `layers` keeps its
last value in the meantime.

| Option           | Default     | Purpose                                                                      |
| ---------------- | ----------- | ---------------------------------------------------------------------------- |
| `filter`         | none        | Narrow the list, see [Filter options](#filter-options).                      |
| `mapId`          | current map | `id` of a `<Map>` when you call the hook outside it, inside a `MapProvider`. |
| `map`            | current map | Pass a map instance directly instead.                                        |
| `debounceMs`     | `150`       | Wait after `moveend` before recomputing.                                     |
| `viewportFilter` | `true`      | Set to `false` to get all layers regardless of the view.                     |

### maplibre-gl

```ts
import { loadLayersInViewport } from '@osm-editor-kit/maplibre-editor-layer-index'
import {
  addEditorLayer,
  removeEditorLayer,
} from '@osm-editor-kit/maplibre-editor-layer-index/maplibre'

const [layer] = await loadLayersInViewport(map.getBounds())
if (layer) {
  const id = addEditorLayer(map, layer, { paint: { 'raster-opacity': 0.8 } })
  // later
  removeEditorLayer(map, id)
}
```

`addEditorLayer` adds the source and the layer, and replaces them if they already exist. Pass
`beforeId` to insert the imagery below one of your own layers.

If you only need names and categories for a list, `layersInViewport(bounds)` answers synchronously
from the index, without loading any tile URLs.

## Filter options

Every function that returns layers, and the hook's `filter`, accepts these:

| Option             | Effect                                                                                                      |
| ------------------ | ----------------------------------------------------------------------------------------------------------- |
| `categories`       | Keep only these: `photo`, `map`, `historicmap`, `osmbasedmap`, `historicphoto`, `qa`, `elevation`, `other`. |
| `types`            | Keep only these source types: `tms`, `wms`, `wmts`.                                                         |
| `bestOnly`         | Keep only layers ELI marks as the best for their region.                                                    |
| `excludeOverlays`  | Drop transparent overlays, keep full base imagery.                                                          |
| `countryCodes`     | Keep only layers that cover one of these countries, see [below](#filtering-by-country).                     |
| `includeWorldwide` | Set to `false` to drop layers that cover the whole world.                                                   |
| `apiKeys`          | Include layers that need a key, see [API keys](#api-keys).                                                  |

## Filtering by country

The viewport filter compares bounding boxes. That is fast and needs no geometry, but a box is
larger than the coverage inside it. Near a border that shows layers of the neighbour: the box of
Baden-Württemberg reaches into France, so its imagery matches a view of Strasbourg.

Each layer therefore carries `countryCodes`, computed at build time from its real coverage polygon.
Pass the country of the view to drop the false matches:

```ts
import { iso1A2Code } from '@rapideditor/country-coder' // your dependency, not ours

const country = iso1A2Code(map.getCenter().toArray()) // e.g. 'FR'
const layers = layersInViewport(map.getBounds(), {
  countryCodes: country ? [country] : undefined,
})
// Baden-Württemberg (DE) is gone in Strasbourg. Worldwide layers always pass.
```

To list the layers of a country without a map, use `await layersForCountry('DE')`.

## Time series

ELI lists every capture date as its own layer: Berlin has eleven `Berlin/Geoportal DOP20RGB (…)`
entries. `groupLayers()` collapses such a series into one entry with its dates as variants:

```ts
import { groupLayers } from '@osm-editor-kit/maplibre-editor-layer-index'

for (const entry of groupLayers(layers)) {
  entry.name // 'Berlin/Geoportal DOP20RGB', or the plain name of a standalone layer
  entry.grouped // true for a series
  entry.variants // layers, newest first; exactly one for a standalone layer
  entry.defaultVariant // ELI's `best`, else the newest
  entry.variants.map((v) => v.group?.label) // ['2026', '2025 Sommer', '2025', …]
}
```

Group after viewport filtering, so a series only offers the dates that cover the view. In the UI,
show the dates as always-visible buttons rather than a dropdown, so switching year is one click
(the [live preview](https://osm-editor-kit.github.io/maplibre-editor-layer-index/) does this).

ELI has no grouping field, so the series are derived at build time. Layers belong together when
their names match once the date is removed, their coverage is nearly identical (bounding boxes
overlap by at least 80 %), and they are the same kind of layer. A series whose coverage changes
between dates stays split, e.g. ACTmapi (whole territory vs. urban Canberra).

## API keys

A few layers need an API key, for example Mapbox Satellite and the Thunderforest maps. They are
**left out by default**, so your list never contains layers that would render broken tiles. Provide
the key to include them, and pass the same key when building the source:

```ts
const apiKeys = { apikey: 'pk.your-token' }

const layers = layersInViewport(bounds, { apiKeys })
const source = getRasterSourceSpec(layer, { apiKeys })

// react-map-gl
useEditorLayerIndex({ filter: { apiKeys } })
```

`layer.requiresKeys` lists what a layer needs, and `eliApiKeyNames` lists every key name in the
data.

## Sharp WMS tiles on retina screens

ELI's WMS URLs request 256 px images, which look soft on high-density screens. `getRasterSourceSpec`
and `addEditorLayer` therefore request larger images, scaled by the device pixel ratio (up to 2×),
so cadastral layers like ALKIS stay sharp. Pass `{ pixelRatio: 1 }` to turn this off.

TMS and WMTS layers are unchanged. They are only sharper when the server offers `{ratio}` or `@2x`
tiles.

## Zooming past a layer's maximum zoom

By default the imagery stays visible when you zoom in further than a layer's `maxzoom`: MapLibre
stretches the most detailed tiles it has. Pass `{ clampMaxzoom: true }` to `getRasterLayerSpec` or
`addEditorLayer` to hide the layer beyond its `maxzoom` instead.

## Attribution

`getRasterSourceSpec` sets `attribution` from `layer.attributionHtml`, so MapLibre's attribution
control shows it without extra work.

This HTML comes from ELI unchanged. MapLibre sanitizes it, but use `maplibre-gl` 6.4.1 or newer:
older versions have a sanitizer bypass
([GHSA-jrc7-96c5-q579](https://github.com/advisories/GHSA-jrc7-96c5-q579)). If you render it
yourself, sanitize it first and never pass it to `dangerouslySetInnerHTML` unchecked.

## Other renderers (iD, Rapid, Leaflet)

Use the root entry only, not `/maplibre` or `/react`, and read the original ELI `urlTemplate`
instead of the MapLibre-flavoured `tiles`:

```ts
import {
  getLayerHydrated,
  getLayers,
  loadGeometries,
} from '@osm-editor-kit/maplibre-editor-layer-index'

const [first] = getLayers()
const layer = first && (await getLayerHydrated(first.id))
layer?.urlTemplate // substitute {zoom}, {x}, {y} yourself

const geometries = await loadGeometries() // optional, keyed by layer.geometryId
```

The
[iD integration guide](https://github.com/osm-editor-kit/maplibre-editor-layer-index/blob/main/docs/iD-integration.md)
has a full adapter sketch with field mapping, polygons and known gaps.

## OpenAerialMap (live)

ELI has one OpenAerialMap layer, the worldwide mosaic by Kontur.io. The single images of
[OpenAerialMap](https://openaerialmap.org/) (drones, planes, 360° orthos, uploaded every day) are
in HOT's [STAC API](https://api.imagery.hotosm.org/stac/) instead. `/oam` asks that API at run
time, so new uploads show up at once and nothing is added to the bundled data. An app that never
imports `/oam` sends no request.

```ts
import {
  getOamImageryUsedValue,
  getOamRasterLayerSpec,
  getOamRasterSourceSpec,
  oamSourceId,
  searchOam,
} from '@osm-editor-kit/maplibre-editor-layer-index/oam'

const controller = new AbortController()
const { layers } = await searchOam(map.getBounds(), { limit: 50, signal: controller.signal })
const [image] = layers // newest first
if (image) {
  map.addSource(oamSourceId(image), getOamRasterSourceSpec(image))
  map.addLayer(getOamRasterLayerSpec(image))
  getOamImageryUsedValue(image) // 'OpenAerialMap (<title>)'
}
```

- An `OamLayer` is shaped like an `EliLayer` where the fields mean the same (`id` is
  `oam:<item id>`, `name`, `category: 'photo'`, `bbox`, `maxzoom`, `tiles`, `attributionHtml`,
  `startDate`), plus `oam`: provider, platform, sensor, `gsd` (m/px), footprint, thumbnail, license.
- `getOamItem(id)` reads one image, for a shared link. `undefined` when the API does not know it.
- Tiles come from HOT's TiTiler:
  `…/raster/collections/openaerialmap/items/<id>/tiles/WebMercatorQuad/{z}/{x}/{y}?assets=visual`.
  The asset is `visual` on new uploads and `data` on some old ones; the item's `renders.browse`
  becomes TiTiler parameters, and items without one get `nodata=0` (as HOT's browser does).
- The source is bounded to the image (`bounds`) and its `maxzoom` is the zoom where a tile pixel
  matches an image pixel, from `gsd`. MapLibre overzooms past it. An image across the antimeridian
  has no `bounds` (MapLibre draws nothing for a box with west > east); its `bboxes` are two boxes.
- `pixelRatio: 2` on `getOamRasterSourceSpec` asks for 512 px tiles (`@2x`). It is off by default:
  every tile is rendered on HOT's server.
- Search options: `limit` (default 50, at most 250), `datetime` (a STAC interval), `collections`
  (default `openaerialmap`), `signal`, `fetch`, and `stacUrl` / `rasterUrl` for a mock server. A
  view across the antimeridian is two requests.
- Attribution is `© <provider>, OpenAerialMap, <license>` (the images are CC-BY-4.0 unless the
  item says otherwise). Show it, as with ELI layers.
- Browser use needs CORS. HOT's deployment turns it on for `api.imagery.hotosm.org`
  ([ingress config](https://github.com/hotosm/k8s-infra/blob/main/apps/oam/eoapi/helm/values.yaml)).
  `bun run oam:probe` checks it live: it asks the search and one tile with an `Origin` header and
  exits non-zero when a header is missing.
- There is no documented rate limit. Search when the map stops moving, not on every frame, and
  abort the previous request.

## Background picker

ELI is one source of backgrounds. A picker often offers more: the plain basemap, maps of your app,
and tile URLs people add themselves. `/backgrounds` has the logic for that mix; the list, the form
and the buttons stay with you. It is separate from the ELI entries: `/backgrounds` never loads the
ELI index, so you can use it early, e.g. to read the page URL. `/backgrounds/react` adds the
component that renders any of them, ELI layers included.

```tsx
import {
  readPrivateRasters,
  resolveBackground,
  type RasterBackground,
} from '@osm-editor-kit/maplibre-editor-layer-index/backgrounds'
import { BackgroundLayer } from '@osm-editor-kit/maplibre-editor-layer-index/backgrounds/react'

const rasters: RasterBackground[] = [
  { id: 'survey-2014', name: 'Survey 2014', tiles: ['https://…/{z}/{x}/{y}.png'], maxzoom: 21 },
]

// `id` is what you store or put into the page URL, e.g. ?background=Berlin-2024
const background = resolveBackground(id, {
  basemapId: 'none', // the default
  rasters,
  privateRasters: readPrivateRasters('my-app-private-rasters'),
})

// inside <Map>
<BackgroundLayer background={background} beforeId="first-label-layer" />
```

`background.kind` is `basemap`, `raster`, `private` or `eli`. No id means the basemap, and so does a
private id this browser does not have, e.g. from a link someone else shared. Any other id is taken
for an ELI id, also `oam:…`: images from `/oam` are not part of this picker.

`<BackgroundLayer>` renders nothing for the basemap, while an ELI layer loads or when its data cannot be
loaded, when ELI does not have the id, and when the layer needs an [API key](#api-keys) you did not
pass, so the basemap stays visible. It also takes `paint`,
`apiKeys`, `pixelRatio` and `id` (of source and layer, default `eli-background`). To render the
layer yourself, use `useEliLayer(id)` from `/react` for ELI layers and
`getBackgroundSourceSpec(background.raster)` for the others.

> [!WARNING]
> Never use `background` as the id of your own layer, here or in any `<Layer>`. Most basemap styles
> already have a layer of that id. react-map-gl then updates the layer of the style instead of
> adding yours, and removes it on unmount.

Without `beforeId` the imagery goes on top of everything the map shows at that moment, your data
layers included. With it, the layer must exist in the current style: MapLibre does not add a layer
when its `beforeId` is missing.

### Private rasters

A private raster is `{ id, title, url }`. Its URL often holds an API key, so keep it in the browser
and share only the id.

```ts
const problem = checkPrivateRasterUrl(url)
// null, { reason: 'not-https' } or { reason: 'missing-placeholders', missing: ['{y}'] }

const existing = readPrivateRasters('my-app-private-rasters')
const raster = {
  id: newPrivateRasterId(existing), // 'private-k3x9ab'
  title: title || defaultPrivateRasterTitle(url), // host and path, without the query
  url: url.trim(),
}
writePrivateRasters('my-app-private-rasters', [...existing, raster])
```

You word the messages, in the language of your app. The store helpers are optional: they read and
write a plain list in `localStorage` and do not fail when the browser blocks it. Keep the list in
your state as well, since nothing rerenders after a write. With server rendering, read it in an
effect, as the server has no list.

A key inside the path of the URL stays in the default title, so let people edit the title.

`shortBackgroundLabel(name)` makes a label for a small button, such as a favourite: the last year in
the name (`2024`), else the shortened name (`Bing aeri…`).

| Export                                                       | Purpose                                                   |
| ------------------------------------------------------------ | --------------------------------------------------------- |
| `resolveBackground(id, options?)`                            | Basemap, app-own raster, private raster or ELI layer.     |
| `getBackgroundSourceSpec(raster)`                            | MapLibre source spec of an app-own or private raster.     |
| `shortBackgroundLabel(name, maxLength?)`                     | A short label for a small button.                         |
| `newPrivateRasterId(existing)` / `isPrivateRasterId(id)`     | Create and recognise `private-…` ids.                     |
| `checkPrivateRasterUrl(url)`                                 | What is wrong with a tile URL template, or `null`.        |
| `defaultPrivateRasterTitle(url)`                             | Title without the parts of the URL that often hold a key. |
| `readPrivateRasters(key)` / `writePrivateRasters(key, list)` | The list in `localStorage`.                               |

## API overview

All of these are exported from the root entry. `/react` re-exports them next to its hooks,
`useEditorLayerIndex` and `useEliLayer`. `/oam` and `/backgrounds` have their own sections.

| Export                                                     | Purpose                                                                   |
| ---------------------------------------------------------- | ------------------------------------------------------------------------- |
| `layersInViewport(bounds, options?)`                       | Layers overlapping a view. Synchronous, no tile URLs.                     |
| `loadLayersInViewport(bounds, options?)`                   | The same, with tile URLs and attribution loaded.                          |
| `ensureDetailsForViewport(bounds)`                         | Load the detail shards a view needs. Then `hydrateLayer` merges the rows. |
| `filterLayers(options?)`                                   | Apply the filter options without a view.                                  |
| `layersForCountry(code)`                                   | Layers covering a country, from a precomputed lookup.                     |
| `getLayers()` / `getLayer(id)`                             | All layers, or one by its ELI id. No tile URLs.                           |
| `getLayerHydrated(id)`                                     | One layer with tile URLs and attribution loaded.                          |
| `getRasterSourceSpec(layer)` / `getRasterLayerSpec(layer)` | MapLibre source and layer specs.                                          |
| `eliSourceId(layer)`                                       | The id the specs use, `eli-<id>`.                                         |
| `groupLayers(layers)`                                      | Collapse time series into one entry each.                                 |
| `loadCoverageFeatures(layers)`                             | Coverage polygons as a GeoJSON `FeatureCollection`, ready for a source.   |
| `getGeometry(layer)` / `loadGeometries()`                  | The coverage polygon of one layer, or all of them.                        |
| `getImageryUsedValue(layer)`                               | The value for the `imagery_used` changeset tag, as iD writes it.          |
| `getManifest()`                                            | Where the data came from: source, commit, date and counts.                |

`bounds` can be `map.getBounds()`, a `[west, south, east, north]` array or a
`{ west, south, east, north }` object.

Layers come in two shapes. `EliLocatorLayer` has what filtering needs: name, category, bounding
box, countries, zoom range. `EliLayer` adds what rendering needs: `tiles`, `urlTemplate`,
attribution, icon, dates and `group`. The spec helpers and `groupLayers` need an `EliLayer`.

## How the data is loaded and built

| Data                                | Loaded                                         | Size                       |
| ----------------------------------- | ---------------------------------------------- | -------------------------- |
| Index of all layers (filter fields) | Always, with the package                       | ~550 KB, ~75 KB gzipped    |
| Tile URLs and attribution           | On demand, per continent of the layers in view | Up to ~750 KB (Europe)     |
| Coverage polygons                   | On demand, only when you ask for geometry      | ~3.5 MB for all continents |

The parts are separate chunks behind dynamic `import()`, so your bundler splits them automatically.
A map of Berlin loads the index plus the worldwide and European tile URLs, and no polygons. The npm
package itself contains everything, so its install size is the same wherever you are.

Filtering is pure-arithmetic box overlap, with zero runtime geo dependencies. Each layer has one
coverage box, or one per area when its parts lie far apart or on both sides of the antimeridian
(Alaska, France with its overseas regions, New Zealand), so no box spans the globe by accident.
World copies and views across ±180° work too. `@rapideditor/country-coder` and `zod` are build
time only.

A weekly job fetches ELI's `imagery.geojson`, validates it and refuses to publish if the schema
changed, and converts the tile URLs to MapLibre's raster format. It then deduplicates identical
coverage polygons and precomputes each layer's bounding box, countries and continents. Source types
MapLibre cannot render as plain raster tiles (`bing`, `scanex`, `wms_endpoint`, `pmtiles`) are
dropped.

## Versioning

The package follows [semantic versioning](https://semver.org/) for its code: the exports of all
entry points and their types. A breaking change there is a major release.

The data is not part of that promise. The weekly patch releases add, change and remove layers as
ELI does, so a layer id can disappear: `getLayer(id)` then returns `undefined`. Handle that when
you store an id. `/oam` reads HOT's live API, which can change independently of this package.

## License

MIT. ELI imagery metadata is © its respective providers; see each layer's `attributionHtml` and
`licenseUrl`.
