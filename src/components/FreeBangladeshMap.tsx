'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Check,
  Clock,
  Crosshair,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Search,
  Store,
  Truck,
} from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import {
  BANGLADESH_DELIVERY_HUBS,
  findNearestBangladeshLocation,
  formatBdt,
  resolveBangladeshCoordinates,
  type DeliveryHubPoint,
} from '@/lib/bangladesh';

const FreeBangladeshMapCanvas = dynamic(() => import('@/components/FreeBangladeshMapCanvas'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[340px] sm:h-[380px] rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] flex items-center justify-center text-xs font-semibold text-[#D70F64]">
      Loading interactive map...
    </div>
  ),
});

interface FreeBangladeshMapProps {
  district?: string;
  area?: string;
  compact?: boolean;
  showHubSelector?: boolean;
  className?: string;
}

export function FreeBangladeshMap({
  district,
  area,
  compact = false,
  showHubSelector = true,
  className = '',
}: FreeBangladeshMapProps) {
  const {
    lang,
    settings,
    deliveryLocation,
    setDeliveryLocation,
    detectingLocation,
    gpsStatus,
    detectMyLocation,
    pinMapLocation,
    searchDeliveryLocation,
    showToast,
  } = useStore();

  const targetDistrict = district || deliveryLocation.district || 'Dhaka';
  const targetArea = area || deliveryLocation.area || '';
  const hasLiveUserCoords =
    typeof deliveryLocation.lat === 'number' && typeof deliveryLocation.lng === 'number';
  const propMatchesGlobal =
    (!district || district.toLowerCase() === deliveryLocation.district.toLowerCase()) &&
    (!area || area.toLowerCase() === deliveryLocation.area.toLowerCase());

  const resolvedNonExplicitCoords = useMemo(() => {
    if (propMatchesGlobal && hasLiveUserCoords && deliveryLocation.lat && deliveryLocation.lng) {
      return { lat: deliveryLocation.lat, lng: deliveryLocation.lng };
    }
    return resolveBangladeshCoordinates(targetDistrict, targetArea);
  }, [
    deliveryLocation.lat,
    deliveryLocation.lng,
    hasLiveUserCoords,
    propMatchesGlobal,
    targetArea,
    targetDistrict,
  ]);

  const initialHub = useMemo(() => {
    const areaLower = targetArea.toLowerCase();
    const areaMatch = areaLower
      ? BANGLADESH_DELIVERY_HUBS.find(
          (h) =>
            h.area.toLowerCase().includes(areaLower) || areaLower.includes(h.area.toLowerCase())
        )
      : undefined;
    if (areaMatch) return areaMatch;

    if (propMatchesGlobal && deliveryLocation.nearestHub) {
      const nearestLower = deliveryLocation.nearestHub.toLowerCase();
      const byNearestName = BANGLADESH_DELIVERY_HUBS.find(
        (h) => h.area.toLowerCase() === nearestLower
      );
      if (byNearestName) return byNearestName;
    }

    return findNearestBangladeshLocation(
      resolvedNonExplicitCoords.lat,
      resolvedNonExplicitCoords.lng
    ).nearestHub;
  }, [
    deliveryLocation.nearestHub,
    propMatchesGlobal,
    resolvedNonExplicitCoords.lat,
    resolvedNonExplicitCoords.lng,
    targetArea,
  ]);

  const [selectedHub, setSelectedHub] = useState<DeliveryHubPoint>(initialHub);
  const [explicitHubPick, setExplicitHubPick] = useState(false);
  const [mapMode, setMapMode] = useState<'google' | 'leaflet'>('google');
  const [mapSearchInput, setMapSearchInput] = useState('');

  // Reset manual hub override whenever address props or global deliveryLocation change
  useEffect(() => {
    setExplicitHubPick(false);
    setSelectedHub(initialHub);
  }, [
    area,
    district,
    deliveryLocation.area,
    deliveryLocation.district,
    deliveryLocation.lat,
    deliveryLocation.lng,
    initialHub,
  ]);

  const flagshipLat = settings?.storeLat || 23.7937;
  const flagshipLng = settings?.storeLng || 90.4066;
  const flagshipLabel =
    lang === 'bn'
      ? settings?.storeMapLabelBn || 'স্টাইলোরা অনলাইন শপ — ৬৪ জেলায় হোম ডেলিভারি'
      : settings?.storeMapLabel || 'STYLEORA Online Store — 64-District Bangladesh Delivery';
  const flagshipAddress =
    lang === 'bn'
      ? settings?.storeAddressBn ||
        '১০০% অনলাইন ফ্যাশন শপ · ডিসপ্যাচ হাব: ঢাকা (সারাদেশে হোম ডেলিভারি)'
      : settings?.storeAddress ||
        '100% Online Fashion Store · Dispatch Hub: Dhaka (Delivery Across 64 Districts)';
  const storeHours =
    lang === 'bn'
      ? settings?.storeHoursBn || 'অনলাইন অর্ডার ২৪/৭ · লাইভ সাপোর্ট: সকাল ৯টা – রাত ১১টা'
      : settings?.storeHours || 'Online Orders 24/7 · Live Message Support: 9:00 AM – 11:00 PM';

  const activeCoords = useMemo(() => {
    if (explicitHubPick) {
      return { lat: selectedHub.lat, lng: selectedHub.lng };
    }
    return resolvedNonExplicitCoords;
  }, [explicitHubPick, resolvedNonExplicitCoords, selectedHub.lat, selectedHub.lng]);

  const activeHubForInfo = explicitHubPick ? selectedHub : initialHub;
  const destinationLabel = explicitHubPick
    ? `${selectedHub.area}, ${selectedHub.district}`
    : propMatchesGlobal &&
      hasLiveUserCoords &&
      deliveryLocation.insideBangladesh === false &&
      deliveryLocation.detectedAddress
    ? deliveryLocation.detectedAddress
    : targetArea
    ? `${targetArea}, ${targetDistrict}`
    : `${activeHubForInfo.area}, ${activeHubForInfo.district}`;

  // Use exact coordinates whenever user picked a hub, used GPS, pinned on map, or resolved neighborhood
  const useExactCoordsInGoogle =
    explicitHubPick ||
    (propMatchesGlobal && hasLiveUserCoords) ||
    !targetArea ||
    targetArea.toLowerCase() === 'sadar';

  const googleQueryParam = useExactCoordsInGoogle
    ? `${activeCoords.lat},${activeCoords.lng}`
    : encodeURIComponent(`${targetArea}, ${targetDistrict}, Bangladesh`);

  const googleEmbedSrc = `https://maps.google.com/maps?q=${googleQueryParam}&hl=${
    lang === 'bn' ? 'bn' : 'en'
  }&z=${hasLiveUserCoords && !explicitHubPick ? 16 : 14}&output=embed`;

  const googleDirectionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${flagshipLat},${flagshipLng}&destination=${activeCoords.lat},${activeCoords.lng}`;
  const googleOpenPlaceUrl = `https://www.google.com/maps/search/?api=1&query=${activeCoords.lat},${activeCoords.lng}`;

  const handleAutoDetect = async () => {
    setExplicitHubPick(false);
    await detectMyLocation(false);
  };

  const handleMapSearch = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    const cleaned = mapSearchInput.trim();
    if (cleaned.length < 2) {
      showToast(
        lang === 'bn'
          ? 'অনুগ্রহ করে এলাকার বা রোডের নাম লিখুন'
          : 'Please enter an area or road name to search'
      );
      return;
    }
    setExplicitHubPick(false);
    await searchDeliveryLocation(cleaned);
  };

  const handleSetDeliveryArea = () => {
    setDeliveryLocation({
      district: activeHubForInfo.district,
      area: activeHubForInfo.area,
      lat: activeHubForInfo.lat,
      lng: activeHubForInfo.lng,
    });
    showToast(
      lang === 'bn'
        ? `ডেলিভারি এলাকা সেট হয়েছে: ${activeHubForInfo.area}, ${activeHubForInfo.district}`
        : `Delivery area set to ${activeHubForInfo.area}, ${activeHubForInfo.district}`
    );
  };

  return (
    <div
      className={`rounded-3xl border border-[#F1DCE6] bg-white shadow-xs overflow-hidden ${className}`}
    >
      <div className="p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#D70F64] flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn'
                  ? 'ফ্রি গুগল ম্যাপ · অটো লোকেশন ও ৬৪ জেলা ডেলিভারি'
                  : 'Free Google Maps · Auto-Location & 64-District Delivery'}
              </span>
            </p>
            <h3 className="font-editorial text-xl sm:text-2xl text-[#111827] mt-0.5">
              {flagshipLabel}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="auto-detect-location-btn"
              disabled={detectingLocation}
              onClick={() => void handleAutoDetect()}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#111827] hover:bg-[#D70F64] disabled:opacity-70 text-white px-4 py-2 text-xs font-extrabold transition-colors cursor-pointer shadow-xs"
            >
              {detectingLocation ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F9C823]" />
              ) : (
                <Crosshair className="w-3.5 h-3.5 text-[#F9C823]" />
              )}
              <span>
                {detectingLocation
                  ? lang === 'bn'
                    ? 'লোকেশন খুঁজছে...'
                    : 'Detecting GPS...'
                  : lang === 'bn'
                  ? 'আমার লোকেশন অটো-ডিটেক্ট'
                  : 'Auto-Detect My Location'}
              </span>
            </button>

            <div
              role="group"
              aria-label="Map Provider Switch"
              className="inline-flex items-center rounded-full bg-[#FFF5F9] border border-[#F1DCE6] p-0.5"
            >
              <button
                type="button"
                data-testid="map-mode-google"
                onClick={() => setMapMode('google')}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                  mapMode === 'google' ? 'bg-[#D70F64] text-white shadow-xs' : 'text-[#475569]'
                }`}
              >
                {lang === 'bn' ? 'গুগল ম্যাপ' : 'Google Maps'}
              </button>
              <button
                type="button"
                data-testid="map-mode-leaflet"
                onClick={() => setMapMode('leaflet')}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                  mapMode === 'leaflet' ? 'bg-[#D70F64] text-white shadow-xs' : 'text-[#475569]'
                }`}
              >
                {lang === 'bn' ? 'হাব পিন ম্যাপ' : 'Hub Pins'}
              </button>
            </div>

            <a
              href={googleDirectionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#F1DCE6] bg-[#FFF5F9] hover:border-[#D70F64] text-[#D70F64] px-3.5 py-2 text-xs font-bold transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'রুট দেখুন' : 'Directions'}</span>
            </a>
          </div>
        </div>

        {/* Direct Map Area Search Bar */}
        <div
          role="search"
          aria-label={lang === 'bn' ? 'ম্যাপ এলাকা খুঁজুন' : 'Search map area'}
          className="flex flex-col sm:flex-row gap-2 rounded-2xl bg-[#FFF5F9]/70 border border-[#F1DCE6] p-2"
        >
          <div className="relative flex-1 flex items-center">
            <Search className="w-4 h-4 text-[#D70F64] absolute left-3 pointer-events-none" />
            <input
              type="text"
              data-testid="map-search-input"
              value={mapSearchInput}
              onChange={(e) => setMapSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.stopPropagation();
                  void handleMapSearch();
                }
              }}
              placeholder={
                lang === 'bn'
                  ? 'যেকোনো এলাকা, রোড বা জেলা খুঁজুন (যেমন: ধানমন্ডি ২৭, আগ্রাবাদ, সিলেট)'
                  : 'Search any area, road or city (e.g. Dhanmondi 27, Agrabad, Sylhet)'
              }
              className="w-full h-10 rounded-xl bg-white border border-[#F1DCE6] pl-9 pr-3 text-xs sm:text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#D70F64] focus:outline-none"
            />
          </div>
          <button
            type="button"
            data-testid="map-search-submit"
            disabled={detectingLocation}
            onClick={() => void handleMapSearch()}
            className="h-10 rounded-xl bg-[#D70F64] hover:bg-[#B80B54] disabled:opacity-70 text-white px-5 text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            {detectingLocation ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <MapPin className="w-3.5 h-3.5" />
            )}
            <span>{lang === 'bn' ? 'ম্যাপে খুঁজুন' : 'Find on Map'}</span>
          </button>
        </div>

        {gpsStatus.state === 'denied' || gpsStatus.state === 'unavailable' ? (
          <div
            data-testid="gps-fallback-banner"
            className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2 text-[#92400E] font-semibold min-w-0">
              <Crosshair className="w-4 h-4 text-[#D97706] shrink-0" />
              <span>{gpsStatus.message}</span>
            </div>
            {mapMode !== 'leaflet' ? (
              <button
                type="button"
                data-testid="switch-to-pin-map-btn"
                onClick={() => setMapMode('leaflet')}
                className="rounded-full bg-[#111827] hover:bg-[#D70F64] text-white px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer shrink-0"
              >
                {lang === 'bn' ? 'ম্যাপে পিন করুন' : 'Drop Pin on Map'}
              </button>
            ) : null}
          </div>
        ) : hasLiveUserCoords && deliveryLocation.detectedAddress ? (
          <div
            data-testid="detected-location-banner"
            className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2 text-[#1E3A8A] font-semibold min-w-0">
              <Crosshair className="w-4 h-4 text-[#0284C7] shrink-0" />
              <span className="truncate">
                {lang === 'bn' ? 'শনাক্তকৃত ঠিকানা: ' : 'Detected Address: '}
                <strong className="font-bold">{deliveryLocation.detectedAddress}</strong>
              </span>
              {deliveryLocation.source === 'gps' && deliveryLocation.accuracyMeters ? (
                <span className="font-mono text-[10px] font-bold text-[#0369A1] bg-white/90 px-2 py-0.5 rounded border border-[#BAE6FD] shrink-0">
                  GPS ±{deliveryLocation.accuracyMeters}m
                </span>
              ) : deliveryLocation.source === 'map-pin' ? (
                <span className="font-mono text-[10px] font-bold text-[#0369A1] bg-white/90 px-2 py-0.5 rounded border border-[#BAE6FD] shrink-0">
                  {lang === 'bn' ? 'পিন করা হয়েছে' : 'Pinned'}
                </span>
              ) : null}
            </div>
            {typeof deliveryLocation.distanceKm === 'number' &&
            deliveryLocation.insideBangladesh !== false ? (
              <span className="font-mono text-[11px] font-bold text-[#0369A1] bg-white px-2.5 py-1 rounded-full border border-[#BAE6FD] shrink-0">
                {lang === 'bn'
                  ? `নিকটস্থ হাব থেকে ${deliveryLocation.distanceKm} কিমি`
                  : `${deliveryLocation.distanceKm} km from nearest hub`}
              </span>
            ) : null}
          </div>
        ) : null}

        {showHubSelector ? (
          <div className="flex flex-wrap gap-1.5">
            {BANGLADESH_DELIVERY_HUBS.map((hub) => {
              const active = activeHubForInfo.id === hub.id;
              return (
                <button
                  key={hub.id}
                  type="button"
                  onClick={() => {
                    setSelectedHub(hub);
                    setExplicitHubPick(true);
                  }}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#D70F64] text-white shadow-xs'
                      : 'bg-[#FFF5F9] text-[#475569] hover:text-[#111827] border border-[#F1DCE6]'
                  }`}
                >
                  <MapPin className="w-3 h-3" />
                  <span>{hub.area}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className={`${compact ? 'lg:col-span-12' : 'lg:col-span-8'} flex flex-col gap-2.5`}>
            {mapMode === 'google' ? (
              <div
                data-testid="free-google-map-embed"
                className={`relative w-full ${
                  compact ? 'h-[260px]' : 'h-[340px] sm:h-[380px]'
                } rounded-2xl overflow-hidden border border-[#F1DCE6] bg-[#F8FAFC]`}
              >
                <iframe
                  key={googleEmbedSrc}
                  title={
                    lang === 'bn'
                      ? 'STYLEORA ফ্রি গুগল ম্যাপ ডেলিভারি লোকেশন'
                      : 'STYLEORA Free Google Maps Delivery Location'
                  }
                  src={googleEmbedSrc}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="w-full h-full border-0"
                  allowFullScreen
                />
              </div>
            ) : (
              <FreeBangladeshMapCanvas
                lang={lang}
                hubs={BANGLADESH_DELIVERY_HUBS}
                flagshipLat={flagshipLat}
                flagshipLng={flagshipLng}
                flagshipLabel={flagshipLabel}
                flagshipAddress={flagshipAddress}
                focusLat={activeCoords.lat}
                focusLng={activeCoords.lng}
                destinationLabel={destinationLabel}
                userLat={!explicitHubPick ? deliveryLocation.lat : undefined}
                userLng={!explicitHubPick ? deliveryLocation.lng : undefined}
                userLabel={
                  lang === 'bn'
                    ? `আপনি (${deliveryLocation.area})`
                    : `You (${deliveryLocation.area})`
                }
                selectedHubId={activeHubForInfo.id}
                onSelectHub={(hub) => {
                  setSelectedHub(hub);
                  setExplicitHubPick(true);
                }}
                onPickCoordinates={(lat, lng) => {
                  setExplicitHubPick(false);
                  void pinMapLocation(lat, lng);
                }}
                heightClassName={compact ? 'h-[260px]' : 'h-[340px] sm:h-[380px]'}
              />
            )}

            {/* Unobstructed Active Map Pin Footer Bar */}
            <div
              data-testid="active-map-pin-bar"
              className="rounded-2xl bg-[#111827] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-[#F9C823] shrink-0" />
                <span className="font-bold truncate">{destinationLabel}</span>
                <span className="hidden sm:inline font-mono text-[11px] text-white/70">
                  ({activeCoords.lat.toFixed(4)}, {activeCoords.lng.toFixed(4)})
                </span>
              </div>
              <a
                href={googleOpenPlaceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F9C823] hover:underline shrink-0"
              >
                <span>{lang === 'bn' ? 'Google Maps অ্যাপে খুলুন' : 'Open in Google Maps'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {!compact ? (
            <div className="lg:col-span-4 rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-4 sm:p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="rounded-2xl bg-white p-3.5 border border-[#F1DCE6] space-y-1.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#D70F64] flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'অনলাইন ডিসপ্যাচ হাব' : 'Online Dispatch Hub'}</span>
                  </p>
                  <p className="text-xs font-bold text-[#111827]">{flagshipAddress}</p>
                  <p className="text-[11px] text-[#475569] flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#D70F64]" />
                    <span>{storeHours}</span>
                  </p>
                </div>

                <div className="rounded-2xl bg-white p-3.5 border border-[#F1DCE6] space-y-1.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#111827] flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#D70F64]" />
                    <span>
                      {lang === 'bn' ? activeHubForInfo.nameBn : activeHubForInfo.nameEn}
                    </span>
                  </p>
                  <p className="text-xs text-[#475569]">
                    {lang === 'bn' ? activeHubForInfo.addressBn : activeHubForInfo.addressEn}
                  </p>
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span className="font-bold text-[#D70F64]">
                      {lang === 'bn' ? activeHubForInfo.etaBn : activeHubForInfo.etaEn}
                    </span>
                    <span className="font-mono font-bold text-[#111827]">
                      {formatBdt(activeHubForInfo.feeBdt, lang)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleSetDeliveryArea}
                  className="w-full rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white py-2.5 px-4 text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'bn'
                      ? `${activeHubForInfo.area}-কে ডেলিভারি এলাকা সেট করুন`
                      : `Set ${activeHubForInfo.area} as My Area`}
                  </span>
                </button>
                <p className="text-[10px] text-center text-[#64748B]">
                  {lang === 'bn'
                    ? '১০০% ফ্রি গুগল ম্যাপ ও OpenStreetMap · কোনো API বিল ছাড়াই লাইভ লোকেশন'
                    : '100% Free Google Maps Embed & OpenStreetMap · Live GPS Ready'}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

