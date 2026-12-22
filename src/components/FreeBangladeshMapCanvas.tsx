'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Loader2 } from 'lucide-react';
import type { DeliveryHubPoint } from '@/lib/bangladesh';
import type { Lang } from '@/types/fashion';

interface FreeBangladeshMapCanvasProps {
  lang: Lang;
  hubs?: DeliveryHubPoint[];
  flagshipLat?: number;
  flagshipLng?: number;
  flagshipLabel?: string;
  flagshipAddress?: string;
  focusLat: number;
  focusLng: number;
  destinationLabel?: string;
  userLat?: number;
  userLng?: number;
  userLabel?: string;
  isApproximate?: boolean;
  detecting?: boolean;
  isLiveGps?: boolean;
  selectedHubId?: string;
  onSelectHub?: (hub: DeliveryHubPoint) => void;
  onPickCoordinates?: (lat: number, lng: number) => void;
  onLocateMe?: () => void;
  recenterKey?: number;
  heightClassName?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function makePinIcon(labelText: string) {
  const safeLabel = escapeHtml(labelText);
  return L.divIcon({
    className: 'styleora-leaflet-pin',
    iconSize: [40, 50],
    iconAnchor: [20, 44],
    popupAnchor: [0, -40],
    html: `<div style="position:relative;display:flex;flex-direction:column;align-items:center;pointer-events:auto;">
      <span style="position:absolute;top:0;width:36px;height:36px;border-radius:9999px;background:#D70F64;opacity:0.22;animation:ping 1.9s cubic-bezier(0,0,0.2,1) infinite;"></span>
      <svg width="36" height="44" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 6px 12px rgba(215,15,100,0.32));position:relative;z-index:2;">
        <path d="M16 1C7.71573 1 1 7.71573 1 16C1 26.8 16 39 16 39C16 39 31 26.8 31 16C31 7.71573 24.2843 1 16 1Z" fill="#D70F64" stroke="#FFFFFF" stroke-width="2.2"/>
        <circle cx="16" cy="15.5" r="5.5" fill="#FFFFFF"/>
      </svg>
      <span style="margin-top:4px;max-width:220px;overflow:hidden;text-overflow:ellipsis;background:#FFFFFF;color:#111827;font-size:11px;font-weight:700;padding:3px 10px;border-radius:999px;white-space:nowrap;box-shadow:0 4px 12px rgba(17,24,39,0.16);border:1px solid rgba(215,15,100,0.2);">${safeLabel}</span>
    </div>`,
  });
}

export default function FreeBangladeshMapCanvas({
  lang,
  focusLat,
  focusLng,
  destinationLabel,
  userLat,
  userLng,
  userLabel,
  isApproximate = false,
  detecting = false,
  isLiveGps = false,
  onPickCoordinates,
  onLocateMe,
  recenterKey = 0,
  heightClassName = 'h-[320px] sm:h-[380px]',
}: FreeBangladeshMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onPickRef = useRef(onPickCoordinates);
  onPickRef.current = onPickCoordinates;

  // Tracks whether the latest coordinate change came from user tap/drag on the map itself
  const manualPickActiveRef = useRef(false);
  const prevRecenterKeyRef = useRef(recenterKey);
  const prevTargetRef = useRef<{ lat: number; lng: number } | null>(null);

  const hasUserCoords = typeof userLat === 'number' && typeof userLng === 'number';
  const targetLat = hasUserCoords ? userLat : focusLat;
  const targetLng = hasUserCoords ? userLng : focusLng;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [targetLat, targetLng],
      zoom: 15,
      zoomControl: true,
      scrollWheelZoom: false,
      zoomAnimation: false,
      fadeAnimation: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([targetLat, targetLng], {
      draggable: Boolean(onPickRef.current),
      icon: makePinIcon(
        (hasUserCoords ? userLabel : destinationLabel) ||
          destinationLabel ||
          userLabel ||
          (lang === 'bn' ? 'আপনার অবস্থান' : 'Your Location')
      ),
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      manualPickActiveRef.current = true;
      prevTargetRef.current = { lat: pos.lat, lng: pos.lng };
      onPickRef.current?.(pos.lat, pos.lng);
    });

    map.on('click', (evt: L.LeafletMouseEvent) => {
      manualPickActiveRef.current = true;
      prevTargetRef.current = { lat: evt.latlng.lat, lng: evt.latlng.lng };
      // Immediately move the pin to the exact tapped spot for instant feedback
      marker.setLatLng(evt.latlng);
      onPickRef.current?.(evt.latlng.lat, evt.latlng.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 120);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        map.invalidateSize({ animate: false });
      });
      observer.observe(el);
    }

    return () => {
      window.clearTimeout(resizeTimer);
      observer?.disconnect();
      marker.remove();
      markerRef.current = null;
      map.stop();
      map.remove();
      mapRef.current = null;
    };
    // Initialize map once; pin & view stay synced below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    map.invalidateSize({ animate: false });

    const label =
      (hasUserCoords ? userLabel : destinationLabel) ||
      destinationLabel ||
      userLabel ||
      (lang === 'bn' ? 'আপনার অবস্থান' : 'Your Location');

    marker.setIcon(makePinIcon(label));
    marker.setLatLng([targetLat, targetLng]);

    const recenterTriggered = recenterKey !== prevRecenterKeyRef.current;
    prevRecenterKeyRef.current = recenterKey;

    const prev = prevTargetRef.current;
    const movedSignificantly =
      !prev ||
      Math.abs(prev.lat - targetLat) > 0.0001 ||
      Math.abs(prev.lng - targetLng) > 0.0001;
    prevTargetRef.current = { lat: targetLat, lng: targetLng };

    if (manualPickActiveRef.current && !recenterTriggered) {
      // User tapped or dragged directly on the map: keep their zoom level and just pan gently if near edge
      manualPickActiveRef.current = false;
      if (!map.getBounds().pad(-0.15).contains([targetLat, targetLng])) {
        map.panTo([targetLat, targetLng], { animate: false });
      }
      return;
    }

    if (recenterTriggered || movedSignificantly || !prev) {
      const hasSpecificArea = Boolean(
        destinationLabel && !/^dhaka\s*city/i.test(destinationLabel.trim())
      );
      const targetZoom = hasUserCoords
        ? isApproximate
          ? hasSpecificArea
            ? 13
            : 12
          : 16
        : hasSpecificArea
        ? 14
        : 12;

      map.setView([targetLat, targetLng], targetZoom, { animate: false });
    }
  }, [
    destinationLabel,
    hasUserCoords,
    isApproximate,
    lang,
    recenterKey,
    targetLat,
    targetLng,
    userLabel,
  ]);

  return (
    <div className="relative isolate z-0">
      <div
        ref={containerRef}
        data-testid="free-bangladesh-map"
        className={`relative z-0 w-full ${heightClassName} rounded-2xl overflow-hidden cursor-pointer bg-[#F8FAFC]`}
      />
      {onLocateMe ? (
        <button
          type="button"
          data-testid="map-locate-fab"
          disabled={detecting}
          onClick={onLocateMe}
          title={lang === 'bn' ? 'আমার বর্তমান লোকেশন' : 'My current location'}
          aria-label={lang === 'bn' ? 'আমার বর্তমান লোকেশন' : 'My current location'}
          className="absolute bottom-7 right-3 z-[400] w-11 h-11 rounded-full bg-white hover:bg-[#FFF5F9] disabled:opacity-80 text-[#111827] flex items-center justify-center shadow-lg border border-[#E2E8F0] transition-colors cursor-pointer"
        >
          {detecting ? (
            <Loader2 className="w-5 h-5 text-[#D70F64] animate-spin" />
          ) : (
            <Crosshair className={`w-5 h-5 ${isLiveGps ? 'text-[#16A34A]' : 'text-[#D70F64]'}`} />
          )}
        </button>
      ) : null}
    </div>
  );
}
