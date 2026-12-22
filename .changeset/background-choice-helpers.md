---
'@osm-editor-kit/maplibre-editor-layer-index': minor
---

Two new entry points for a background picker that mixes ELI with other maps, without any styling. `/backgrounds` does not load the ELI index: `resolveBackground` turns an id, e.g. from the page URL, into the basemap, a raster of your app, a private raster or an ELI layer. Private rasters are tile URLs people add in their own browser: `newPrivateRasterId`, `isPrivateRasterId`, `checkPrivateRasterUrl`, `defaultPrivateRasterTitle`, `readPrivateRasters` and `writePrivateRasters`. `shortBackgroundLabel` shortens a name for a small button, and `getBackgroundSourceSpec` builds the MapLibre source of an app-own or private raster. `/backgrounds/react` has the `<BackgroundLayer>` component, which renders the chosen background in react-map-gl.

`/react` has a new hook `useEliLayer(id)`, which loads one ELI layer with its tile URLs.
