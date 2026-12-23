import { Capacitor } from '@capacitor/core';
import { canLoadRemoteMapTiles } from '../workout/remoteMapPolicy';
import { useId, useMemo, useState } from 'react';

type RoutePoint = { lat: number; lon: number; segment: number };
type MappedPoint = { x: number; y: number; segment: number };
type RouteProps = { points: readonly RoutePoint[]; locale?: string };

const width = 640;
const height = 360;
const maxLatitude = 85.05112878;
const tileSize = 256;
const tileTemplate = import.meta.env?.VITE_ADIM_OSM_TILES || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

function projectRoute(points: readonly RoutePoint[]): MappedPoint[] {
  const result: MappedPoint[] = [];
  let priorX: number | undefined;
  for (const point of points) {
    if (!Number.isFinite(point.lat) || !Number.isFinite(point.lon) ||
        Math.abs(point.lat) > 90 || Math.abs(point.lon) > 180 || !Number.isFinite(point.segment)) continue;
    let x = (point.lon + 180) / 360;
    if (priorX !== undefined) x += Math.round(priorX - x);
    priorX = x;
    // Web Mercator matching the optional online map. The tile map stops at ±85°.
    const lat = Math.max(-maxLatitude, Math.min(maxLatitude, point.lat)) * Math.PI / 180;
    const y = Math.max(0, Math.min(1, (1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2));
    result.push({ x, y, segment: point.segment });
  }
  return result;
}

function createView(points: readonly MappedPoint[]) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  if (!points.length) minX = maxX = minY = maxY = 0.5;
  const fit = Math.min((width - 100) / Math.max(maxX - minX, 1e-8), (height - 100) / Math.max(maxY - minY, 1e-8));
  const zoom = Math.max(0, Math.min(17, Math.floor(Math.log2(fit / tileSize))));
  const world = tileSize * 2 ** zoom;
  const originX = (minX + maxX) / 2 * world - width / 2;
  const originY = (minY + maxY) / 2 * world - height / 2;
  return { zoom, world, originX, originY };
}

export function RunRouteMap({ points, locale = 'tr-TR' }: RouteProps) {
  const tr = locale.toLowerCase().startsWith('tr');
  const gridId = useId().replace(/[^\w-]/g, '');
  const route = useMemo(() => projectRoute(points), [points]);
  const routeStart = route[0];
  const routeKey = routeStart ? `${routeStart.x},${routeStart.y},${routeStart.segment}` : '';
  // Only an explicit click enables tiles, and not for the next newly started route.
  const [enabledKey, setEnabledKey] = useState<string | null>(null);
  const canLoadMap = canLoadRemoteMapTiles({
    enabled: import.meta.env.VITE_STEPSTAMP_ONLINE_MAP === '1',
    native: Capacitor.isNativePlatform(),
    protocol: typeof window !== 'undefined' ? window.location.protocol : undefined,
  });
  const mapEnabled = !!routeKey && enabledKey === routeKey && canLoadMap;
  const view = useMemo(() => createView(route), [route]);
  const plot = (p: MappedPoint) => [p.x * view.world - view.originX, p.y * view.world - view.originY];
  const path = route.map((p, i) => {
    const [x, y] = plot(p);
    return `${i === 0 || p.segment !== route[i - 1].segment ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(' ');
  const tiles: { id: string; url: string; x: number; y: number }[] = [];
  if (mapEnabled) {
    const n = 2 ** view.zoom;
    const fromX = Math.floor(view.originX / tileSize);
    const toX = Math.ceil((view.originX + width) / tileSize);
    const fromY = Math.max(0, Math.floor(view.originY / tileSize));
    const toY = Math.min(n, Math.ceil((view.originY + height) / tileSize));
    for (let tx = fromX; tx < toX; tx += 1) {
      for (let ty = fromY; ty < toY; ty += 1) {
        const wrappedX = ((tx % n) + n) % n;
        tiles.push({
          id: `${view.zoom}/${tx}/${ty}`,
          url: tileTemplate.replace('{z}', String(view.zoom)).replace('{x}', String(wrappedX)).replace('{y}', String(ty)),
          x: tx * tileSize - view.originX,
          y: ty * tileSize - view.originY,
        });
      }
    }
  }
  const markerPoints = routeStart ? [
    { point: routeStart, color: '#0F8D77', title: tr ? 'Başlangıç' : 'Start' },
    ...(route.length > 1 ? [{ point: route[route.length - 1], color: '#EF6957', title: tr ? 'Son konum' : 'Latest position' }] : []),
  ] : [];

  return (
    <figure className="space-y-2" aria-label={tr ? 'GPS rota haritası' : 'GPS route map'}>
      <div className="relative overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={tr ? 'GPS noktalarından çizilen rota' : 'Route drawn from GPS points'} className="block w-full">
          <defs>
            <pattern id={gridId} width="32" height="32" patternUnits="userSpaceOnUse">
              <circle cx="1.5" cy="1.5" r="1.4" fill="var(--text-muted)" opacity=".3" />
            </pattern>
          </defs>
          <rect width={width} height={height} fill={`url(#${gridId})`} />
          {tiles.map((tile) => <image key={tile.id} href={tile.url} x={tile.x} y={tile.y} width={tileSize} height={tileSize} />)}
          <path d={path} fill="none" stroke="#fff" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" />
          <path d={path} fill="none" stroke="#087E6D" strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round" />
          {markerPoints.map(({ point, color, title }, i) => {
            const [cx, cy] = plot(point);
            return <circle key={i} cx={cx} cy={cy} r="8" fill={color} stroke="#fff" strokeWidth="3"><title>{title}</title></circle>;
          })}
        </svg>
        {!route.length && <div className="absolute inset-0 flex items-center justify-center p-4">
          <span className="rounded-xl bg-[var(--bg-surface-solid)] px-4 py-2 text-center text-xs font-semibold text-[var(--text-muted)]">
            {tr ? 'Güvenilir GPS konumu bekleniyor' : 'Waiting for a reliable GPS position'}
          </span>
        </div>}
        {mapEnabled && <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="absolute bottom-1 right-1 rounded bg-white px-1.5 text-[10px] leading-4 text-slate-900 underline">© OpenStreetMap contributors</a>}
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
        <span>{tr ? 'Başlangıç: yeşil · Son konum: mercan' : 'Start: green · Latest position: coral'}</span>
        {routeKey && canLoadMap && <button type="button" className="min-h-10 rounded-xl border border-[var(--border-hairline)] px-3 font-semibold text-[var(--text-primary)]" aria-pressed={mapEnabled}
          onClick={() => setEnabledKey(mapEnabled ? null : routeKey)}>
          {mapEnabled ? (tr ? 'Harita zeminini kapat' : 'Hide map background') : (tr ? 'Sokak haritasını yükle' : 'Load street map')}
        </button>}
        {routeKey && canLoadMap && <span className="w-full">{tr
          ? 'Rota bu cihazda kalır. Sokak haritasını açarsan OpenStreetMap görüntülenen alanın harita karelerini ve bağlantı bilgilerini alır.'
          : 'Your route stays on this device. If you load the street map, OpenStreetMap receives requests for the visible map tiles and connection data.'}</span>}
      </figcaption>
    </figure>
  );
}
