/**
 * A raster background the user added in this browser. `url` often carries an API key: keep it in
 * the browser (see {@link writePrivateRasters}) and put only the `id` into page URLs.
 */
export type PrivateRaster = { id: string; title: string; url: string }

const PRIVATE_ID = 'private'
const PRIVATE_ID_PREFIX = 'private-'
const URL_PLACEHOLDERS = ['{z}', '{x}', '{y}']

/** Whether a background id belongs to a private raster: `private-…`, or a plain `private`. */
export function isPrivateRasterId(id: string): boolean {
  return id === PRIVATE_ID || id.startsWith(PRIVATE_ID_PREFIX)
}

/** A `private-…` id that none of the `existing` rasters has. */
export function newPrivateRasterId(
  existing: readonly Pick<PrivateRaster, 'id'>[],
  random: () => number = Math.random,
): string {
  let id: string
  do {
    id = `${PRIVATE_ID_PREFIX}${random().toString(36).slice(2, 8).padEnd(6, '0')}`
  } while (existing.some((raster) => raster.id === id))
  return id
}

/** Why a URL is no usable tile template. The app words the message, in its own language. */
export type PrivateRasterUrlProblem =
  | { reason: 'not-https' }
  | { reason: 'missing-placeholders'; missing: string[] }

/** Check a tile URL template: `https://` with `{z}`, `{x}` and `{y}`. `null` when it is fine. */
export function checkPrivateRasterUrl(url: string): PrivateRasterUrlProblem | null {
  if (!/^https:\/\/[^/]/i.test(url.trim())) return { reason: 'not-https' }
  const missing = URL_PLACEHOLDERS.filter((placeholder) => !url.includes(placeholder))
  return missing.length > 0 ? { reason: 'missing-placeholders', missing } : null
}

/**
 * Title for a private raster without one: host and path of its URL. Leaves out the scheme,
 * `www.`, and the parts that often hold a secret (query, fragment, `user:password@`). A key inside
 * the path stays, as nothing tells it apart: let people edit the title.
 */
export function defaultPrivateRasterTitle(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^[^/]*@/, '')
    .replace(/[?#&].*$/, '')
    .replace(/^www\./i, '')
}

function isPrivateRaster(value: unknown): value is PrivateRaster {
  if (typeof value !== 'object' || value === null) return false
  const { id, title, url } = value as Record<string, unknown>
  return typeof id === 'string' && typeof title === 'string' && typeof url === 'string'
}

/**
 * The private rasters stored under `storageKey` in `localStorage`. Empty when there are none, when
 * the entry is unreadable, and without `localStorage` (server, blocked storage).
 */
export function readPrivateRasters(storageKey: string): PrivateRaster[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    return Array.isArray(stored) ? stored.filter(isPrivateRaster) : []
  } catch {
    return []
  }
}

/** Store the private rasters. `false` when the browser refused (blocked or full storage). */
export function writePrivateRasters(
  storageKey: string,
  rasters: readonly PrivateRaster[],
): boolean {
  try {
    localStorage.setItem(storageKey, JSON.stringify(rasters))
    return true
  } catch {
    return false
  }
}
