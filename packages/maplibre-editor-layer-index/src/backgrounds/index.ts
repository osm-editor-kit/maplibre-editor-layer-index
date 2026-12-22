// Everything here is independent of the ELI data: importing it must not load the index.
export {
  getBackgroundSourceSpec,
  resolveBackground,
  shortBackgroundLabel,
  type BackgroundChoice,
  type RasterBackground,
  type ResolveBackgroundOptions,
} from './resolve'
export {
  checkPrivateRasterUrl,
  defaultPrivateRasterTitle,
  isPrivateRasterId,
  newPrivateRasterId,
  readPrivateRasters,
  writePrivateRasters,
  type PrivateRaster,
  type PrivateRasterUrlProblem,
} from './private-rasters'
