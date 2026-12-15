'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { DeliveryHubPoint } from '@/lib/bangladesh';
import type { Lang } from '@/types/fashion';

interface FreeBangladeshMapCanvasProps {
  lang: Lang;
  hubs: DeliveryHubPoint[];
  flagshipLat: number;
  flagshipLng: number;
  flagshipLabel: string;
  flagshipAddress: string;
  focusLat: number;
  focusLng: number;
  destinationLabel?: string;
  userLat?: number;
  userLng?: number;
  userLabel?: string;
  selectedHubId?: string;
  onSelectHub?: (hub: DeliveryHubPoint) => void;
  onPickCoordinates?: (lat: number, lng: number) => void;
  heightClassName?: string;
}

function makePinIcon(color: string, labelText: string, pulse = false) {
  return L.divIcon({
    className: 'styleora-leaflet-pin',
    iconSize: [34, 42],
    iconAnchor: [17, 40],
    popupAnchor: [0, -34],
    html: `<div style="position:relative;display:flex;flex-direction:column;align-items:center;">
      ${
        pulse
          ? `<span style="position:absolute;top:2px;width:28px;height:28px;border-radius:9999px;background:${color};opacity:0.28;animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>`
          : ''
      }
      <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 4px 8px rgba(17,24,39,0.28));">
        <path d="M16 1C7.71573 1 1 7.71573 1 16C1 26.8 16 39 16 39C16 39 31 26.8 31 16C31 7.71573 24.2843 1 16 1Z" fill="${color}" stroke="#FFFFFF" stroke-width="2"/>
        <circle cx="16" cy="15.5" r="5.5" fill="#FFFFFF"/>
      </svg>
      <span style="margin-top:2px;background:#111827;color:#FFFFFF;font-size:9px;font-weight:700;padding:1px 6px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 4px rgba(0,0,0,0.2);">${labelText}</span>
    </div>`,
  });
}

export default function FreeBangladeshMapCanvas({
  lang,
  hubs,
  flagshipLat,
  flagshipLng,
  flagshipLabel,
  flagshipAddress,
  focusLat,
  focusLng,
  destinationLabel,
  userLat,
  userLng,
  userLabel,
  selectedHubId,
  onSelectHub,
  onPickCoordinates,
  heightClassName = 'h-[320px] sm:h-[360px]',
}: FreeBangladeshMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onPickRef = useRef(onPickCoordinates);
  onPickRef.current = onPickCoordinates;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [focusLat, focusLng],
      zoom: 12,
      zoomControl: true,
      scrollWheelZoom: false,
      zoomAnimation: false,
      fadeAnimation: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (evt: L.LeafletMouseEvent) => {
      onPickRef.current?.(evt.latlng.lat, evt.latlng.lng);
    });

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 120);

    return () => {
      window.clearTimeout(resizeTimer);
      map.stop();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // Initialize map once; view & markers update cleanly in second effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    map.invalidateSize({ animate: false });
    group.clearLayers();

    // 1. Flagship Showroom marker
    const storeMarker = L.marker([flagshipLat, flagshipLng], {
      icon: makePinIcon('#D70F64', 'STYLEORA', true),
    });
    storeMarker.bindPopup(
      `<div style="font-family:sans-serif;min-width:170px;">
        <strong style="color:#D70F64;font-size:12px;">${flagshipLabel}</strong>
        <p style="margin:4px 0 0;font-size:11px;color:#475569;">${flagshipAddress}</p>
      </div>`
    );
    storeMarker.addTo(group);

    // 2. Bangladesh delivery hubs
    hubs.forEach((hub) => {
      const isSelected = hub.id === selectedHubId;
      const hubMarker = L.marker([hub.lat, hub.lng], {
        icon: makePinIcon(
          isSelected ? '#111827' : hub.isFlagship ? '#D70F64' : '#E21B70',
          hub.area,
          isSelected
        ),
      });
      const title = lang === 'bn' ? hub.nameBn : hub.nameEn;
      const eta = lang === 'bn' ? hub.etaBn : hub.etaEn;
      hubMarker.bindPopup(
        `<div style="font-family:sans-serif;min-width:165px;">
          <strong style="color:#111827;font-size:12px;">${title}</strong>
          <p style="margin:3px 0 0;font-size:11px;color:#D70F64;font-weight:700;">${eta}</p>
        </div>`
      );
      hubMarker.on('click', () => {
        onSelectHub?.(hub);
      });
      hubMarker.addTo(group);
    });

    // 3. Auto-detected or pinned user location marker (draggable to adjust GPS pinpoint)
    if (typeof userLat === 'number' && typeof userLng === 'number') {
      const liveUserPin = L.marker([userLat, userLng], {
        draggable: Boolean(onPickRef.current),
        icon: makePinIcon(
          '#0284C7',
          userLabel || (lang === 'bn' ? 'আপনার অবস্থান' : 'Your Location'),
          true
        ),
      });
      liveUserPin.bindPopup(
        `<div style="font-family:sans-serif;min-width:160px;">
          <strong style="color:#0284C7;font-size:12px;">${
            userLabel || (lang === 'bn' ? 'আপনার লাইভ অবস্থান' : 'Your Live Location')
          }</strong>
          <p style="margin:3px 0 0;font-size:10px;color:#475569;">${userLat.toFixed(4)}, ${userLng.toFixed(4)}</p>
        </div>`
      );
      liveUserPin.on('dragend', () => {
        const pos = liveUserPin.getLatLng();
        onPickRef.current?.(pos.lat, pos.lng);
      });
      liveUserPin.addTo(group);

      L.polyline(
        [
          [flagshipLat, flagshipLng],
          [userLat, userLng],
        ],
        {
          color: '#0284C7',
          weight: 2.5,
          dashArray: '6, 6',
          opacity: 0.75,
        }
      ).addTo(group);
    } else {
      // 4. Optional customer destination pin if distinct from flagship
      const sameAsFlagship =
        Math.abs(focusLat - flagshipLat) < 0.002 && Math.abs(focusLng - flagshipLng) < 0.002;
      if (destinationLabel && !sameAsFlagship) {
        const destMarker = L.marker([focusLat, focusLng], {
          icon: makePinIcon('#F59E0B', destinationLabel, true),
        });
        destMarker.bindPopup(
          `<div style="font-family:sans-serif;">
            <strong style="color:#111827;font-size:12px;">${destinationLabel}</strong>
          </div>`
        );
        destMarker.addTo(group);
      }
    }

    const targetLat = typeof userLat === 'number' ? userLat : focusLat;
    const targetLng = typeof userLng === 'number' ? userLng : focusLng;
    map.setView(
      [targetLat, targetLng],
      typeof userLat === 'number' ? 14 : targetLat < 23 || targetLat > 24.4 ? 11 : 12,
      { animate: false }
    );
  }, [
    destinationLabel,
    flagshipAddress,
    flagshipLabel,
    flagshipLat,
    flagshipLng,
    focusLat,
    focusLng,
    hubs,
    lang,
    onSelectHub,
    selectedHubId,
    userLabel,
    userLat,
    userLng,
  ]);

  return (
    <div className="relative">
      <div
        ref={containerRef}
        data-testid="free-bangladesh-map"
        className={`relative isolate z-0 w-full ${heightClassName} rounded-2xl overflow-hidden cursor-crosshair`}
      />
      {onPickCoordinates ? (
        <div className="pointer-events-none absolute top-2.5 right-2.5 z-[400] rounded-lg bg-[#111827]/85 text-white px-2.5 py-1 text-[10px] font-semibold shadow-sm">
          {lang === 'bn'
            ? 'ম্যাপে ক্লিক করে বা নীল পিন সরিয়ে লোকেশন ঠিক করুন'
            : 'Click map or drag blue pin to pinpoint GPS'}
        </div>
      ) : null}
    </div>
  );
}
