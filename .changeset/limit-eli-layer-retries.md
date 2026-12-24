---
'@osm-editor-kit/maplibre-editor-layer-index': patch
---

`useEliLayer` and `<BackgroundLayer>` no longer retry for ever when the data of an ELI layer cannot
be loaded. They make three attempts within a few seconds, then try again when the browser is back
online.
