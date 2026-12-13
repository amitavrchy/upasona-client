'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import type { Map as MlMap, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { OSM_STYLE } from '@/lib/temples';
import { useT } from '../locale-provider';

export type MapPoint = { id: string; lat: number; lng: number; label: string; href?: string };
type Bounds = { south: number; west: number; north: number; east: number };

const STYLE = process.env.NEXT_PUBLIC_MAP_STYLE_URL || OSM_STYLE;

/** MapLibre map (loaded on demand). Markers link to their page; reports the visible area and clicks. */
export function MapView({
  center,
  zoom = 11,
  points,
  onBounds,
  onPick,
  picked,
  height = 360,
  label,
}: {
  center: [number, number];
  zoom?: number;
  points: MapPoint[];
  onBounds?: (b: Bounds) => void;
  onPick?: (lat: number, lng: number) => void;
  picked?: { lat: number; lng: number } | null;
  height?: number;
  label: string;
}) {
  const t = useT();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const pickMarker = useRef<Marker | null>(null);
  const lib = useRef<typeof import('maplibre-gl') | null>(null);
  const cb = useRef({ onBounds, onPick });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    cb.current = { onBounds, onPick };
  });

  useEffect(() => {
    let cancelled = false;
    import('maplibre-gl')
      .then((ml) => {
        if (cancelled || !el.current) return;
        lib.current = ml;
        const m = new ml.Map({ container: el.current, style: STYLE as never, center: [center[1], center[0]], zoom, attributionControl: { compact: true } });
        m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
        const report = () => {
          const b = m.getBounds();
          cb.current.onBounds?.({ south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() });
        };
        m.on('load', () => {
          setReady(true);
          report();
        });
        m.on('moveend', report);
        m.on('click', (e) => cb.current.onPick?.(e.lngLat.lat, e.lngLat.lng));
        map.current = m;
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- created once; center changes use flyTo below
  }, []);

  useEffect(() => {
    map.current?.flyTo({ center: [center[1], center[0]], zoom: Math.max(map.current.getZoom(), zoom) });
  }, [center, zoom]);

  useEffect(() => {
    const ml = lib.current;
    if (!ready || !ml || !map.current) return;
    markers.current.forEach((m) => m.remove());
    markers.current = points.map((p) => {
      const a = document.createElement(p.href ? 'a' : 'span');
      a.className = 'map-pin';
      a.textContent = '🛕';
      a.setAttribute('aria-label', p.label);
      a.title = p.label;
      if (p.href && a instanceof HTMLAnchorElement) a.href = p.href;
      a.addEventListener('click', (e) => e.stopPropagation());
      return new ml.Marker({ element: a }).setLngLat([p.lng, p.lat]).addTo(map.current!);
    });
  }, [points, ready]);

  useEffect(() => {
    const ml = lib.current;
    if (!ready || !ml || !map.current) return;
    pickMarker.current?.remove();
    pickMarker.current = picked ? new ml.Marker({ color: '#a3480b' }).setLngLat([picked.lng, picked.lat]).addTo(map.current) : null;
  }, [picked, ready]);

  if (failed) return <p className="notice notice-warn small">{t('temples.mapFailed')}</p>;
  return <div ref={el} className="map-view" style={{ height }} role="region" aria-label={label} />;
}
