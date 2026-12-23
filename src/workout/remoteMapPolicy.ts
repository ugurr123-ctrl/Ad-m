/**
 * Native WKWebView must never fetch public OSM tiles until a compliant app
 * User-Agent and actual request/cache behavior have been verified on iOS.
 * Hosted web is also opt-in after its provider and Referer/cache were verified.
 */
export function canLoadRemoteMapTiles(env: {
  enabled: boolean; native: boolean; protocol?: string;
}): boolean {
  return env.enabled && !env.native && env.protocol === 'https:';
}
