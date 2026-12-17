'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Check,
  Clock,
  Copy,
  Crosshair,
  ExternalLink,
  Layers,
  Loader2,
  MapPin,
  Navigation,
  Radio,
  Satellite,
  Search,
  Store,
  Truck,
  Wifi,
} from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import {
  BANGLADESH_DELIVERY_HUBS,
  findNearestBangladeshLocation,
  formatBdt,
  resolveBangladeshCoordinates,
  searchBangladeshPlaces,
  type DeliveryHubPoint,
} from '@/lib/bangladesh';
import {
  buildGoogleMapsEmbedUrl,
  getPositioningMechanismLabel,
  parseGoogleMapsInput,
  type PositioningMechanism,
} from '@/lib/gps-location';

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
    wifiSyncToken,
    wifiSyncWaiting,
    startWifiSyncSession,
    getWifiSyncUrl,
    copyWifiSyncUrl,
    detectMyLocation,
    pinMapLocation,
    searchDeliveryLocation,
    selectPlaceLocation,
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
  const [mapLayer, setMapLayer] = useState<'m' | 'k'>('m');
  const [mapSearchInput, setMapSearchInput] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [inIframe, setInIframe] = useState(false);
  const mapSearchInputRef = React.useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setInIframe(typeof window !== 'undefined' && window.self !== window.top);
  }, []);

  const instantSuggestions = useMemo(
    () => searchBangladeshPlaces(mapSearchInput, 7),
    [mapSearchInput]
  );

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

  // Use exact coordinates whenever user picked a hub, used real GPS, pinned on map, or resolved neighborhood (not city-level IP estimates)
  const useExactCoordsInGoogle =
    explicitHubPick ||
    (propMatchesGlobal &&
      hasLiveUserCoords &&
      (deliveryLocation.source !== 'ip' || deliveryLocation.insideBangladesh === false)) ||
    !targetArea ||
    targetArea.toLowerCase() === 'sadar';

  const googleEmbedSrc = useMemo(
    () =>
      buildGoogleMapsEmbedUrl({
        lat: activeCoords.lat,
        lng: activeCoords.lng,
        targetDistrict,
        targetArea,
        useExactCoords: useExactCoordsInGoogle,
        lang,
        hasLiveUserCoords,
        explicitHubPick,
        isApproximate: deliveryLocation.isApproximate,
        mapLayer,
      }),
    [
      activeCoords.lat,
      activeCoords.lng,
      deliveryLocation.isApproximate,
      explicitHubPick,
      hasLiveUserCoords,
      lang,
      mapLayer,
      targetArea,
      targetDistrict,
      useExactCoordsInGoogle,
    ]
  );

  const googleDirectionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${flagshipLat},${flagshipLng}&destination=${activeCoords.lat},${activeCoords.lng}`;
  const googleOpenPlaceUrl = `https://www.google.com/maps/search/?api=1&query=${activeCoords.lat},${activeCoords.lng}`;

  const activeMechanism: PositioningMechanism = useMemo(() => {
    if (explicitHubPick) return 'google-maps';
    if (propMatchesGlobal && deliveryLocation.positioningMethod) {
      return deliveryLocation.positioningMethod;
    }
    if (deliveryLocation.source === 'map-pin') return 'map-pin';
    if (deliveryLocation.source === 'gps') return 'gnss';
    if (deliveryLocation.source === 'ip') return 'wifi';
    return mapMode === 'leaflet' ? 'map-pin' : 'google-maps';
  }, [
    deliveryLocation.positioningMethod,
    deliveryLocation.source,
    explicitHubPick,
    mapMode,
    propMatchesGlobal,
  ]);

  const handleAutoDetect = async () => {
    setExplicitHubPick(false);
    await detectMyLocation(false);
  };

  const handleActivateMechanism = async (mechanism: PositioningMechanism) => {
    setExplicitHubPick(false);
    if (mechanism === 'gnss') {
      await detectMyLocation(false, 'gnss');
      return;
    }
    if (mechanism === 'wifi') {
      await detectMyLocation(false, 'wifi');
      return;
    }
    if (mechanism === 'cell') {
      await detectMyLocation(false, 'cell');
      return;
    }
    if (mechanism === 'google-maps') {
      setMapMode('google');
      window.setTimeout(() => {
        mapSearchInputRef.current?.focus();
      }, 60);
      return;
    }
    if (mechanism === 'map-pin') {
      setMapMode('leaflet');
      showToast(
        lang === 'bn'
          ? 'ম্যাপে ট্যাপ বা পিন ড্র্যাগ করে বাসার দরজায় সেট করুন'
          : 'Tap anywhere or drag the pin on the map to set your doorstep'
      );
    }
  };

  const handleMapSearch = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    const cleaned = mapSearchInput.trim();
    if (cleaned.length < 2) {
      showToast(
        lang === 'bn'
          ? 'অনুগ্রহ করে এলাকার নাম বা গুগল ম্যাপ লিংক দিন'
          : 'Enter an area name or paste a Google Maps link'
      );
      return;
    }
    setExplicitHubPick(false);
    setSearchFocused(false);

    const directCoords = parseGoogleMapsInput(cleaned);
    if (directCoords) {
      await pinMapLocation(directCoords.lat, directCoords.lng);
      return;
    }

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
                  ? 'লাইভ GPS পিন ম্যাপ · অটো লোকেশন ও ৬৪ জেলা ডেলিভারি'
                  : 'Interactive GPS Map · Auto-Location & 64-District Delivery'}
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
                    : 'Locating...'
                  : lang === 'bn'
                  ? 'আমার লোকেশন (Locate Me)'
                  : 'Locate Me'}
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
                aria-pressed={mapMode === 'google'}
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
                aria-pressed={mapMode === 'leaflet'}
                onClick={() => setMapMode('leaflet')}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                  mapMode === 'leaflet' ? 'bg-[#D70F64] text-white shadow-xs' : 'text-[#475569]'
                }`}
              >
                {lang === 'bn' ? 'পিন ম্যাপ (ক্লিক)' : 'Pin Map (Click)'}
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

        {/* Direct Map Area Search Bar + Instant Neighborhood Autocomplete */}
        <div className="relative space-y-2">
          <div
            role="search"
            aria-label={lang === 'bn' ? 'ম্যাপ এলাকা খুঁজুন' : 'Search map area'}
            className="flex flex-col sm:flex-row gap-2 rounded-2xl bg-[#FFF5F9]/70 border border-[#F1DCE6] p-2"
          >
            <div className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 text-[#D70F64] absolute left-3 pointer-events-none" />
              <input
                ref={mapSearchInputRef}
                type="text"
                data-testid="map-search-input"
                value={mapSearchInput}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => {
                  window.setTimeout(() => setSearchFocused(false), 180);
                }}
                onChange={(e) => {
                  setMapSearchInput(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    void handleMapSearch();
                  }
                }}
                placeholder={
                  lang === 'bn'
                    ? 'বাসা বা এলাকা লিখুন (যেমন: Sad Musa, কুড়িল, মিরপুর ১০) বা গুগল ম্যাপ লিংক দিন'
                    : 'Search home or area (e.g. Sad Musa, Kuril, Mirpur 10) or paste Google Maps link'
                }
                className="w-full h-10 rounded-xl bg-white border border-[#F1DCE6] pl-9 pr-3 text-xs sm:text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#D70F64] focus:outline-none"
              />
            </div>
            <button
              type="button"
              data-testid="map-search-submit"
              disabled={detectingLocation}
              onClick={() => void handleMapSearch()}
              className="h-10 rounded-xl bg-[#D70F64] hover:bg-[#B80B54] disabled:opacity-70 text-white px-5 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              {detectingLocation ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <MapPin className="w-3.5 h-3.5" />
              )}
              <span>{lang === 'bn' ? 'ম্যাপে দেখুন' : 'Find on Map'}</span>
            </button>
          </div>

          {searchFocused && instantSuggestions.length > 0 ? (
            <div
              data-testid="map-search-suggestions"
              className="absolute left-0 right-0 top-[54px] z-[450] rounded-2xl border border-[#F1DCE6] bg-white shadow-xl p-1.5 divide-y divide-[#F8FAFC]"
            >
              {instantSuggestions.map((item) => (
                <button
                  key={`${item.district}-${item.area}`}
                  type="button"
                  data-testid={`map-suggestion-${item.area.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setExplicitHubPick(false);
                    setMapSearchInput(item.area);
                    setSearchFocused(false);
                    selectPlaceLocation(item);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#FFF5F9] flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 font-bold text-[#111827]">
                    <MapPin className="w-3.5 h-3.5 text-[#D70F64] shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  <span className="text-[11px] font-semibold text-[#64748B]">
                    {item.bnHint || item.district}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {((hasLiveUserCoords && deliveryLocation.detectedAddress) ||
          gpsStatus.state === 'denied' ||
          gpsStatus.state === 'unavailable' ||
          gpsStatus.state === 'approximate' ||
          deliveryLocation.source === 'ip') ? (
          <div
            data-testid="detected-location-banner"
            className={`rounded-2xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
              deliveryLocation.source === 'ip' ||
              deliveryLocation.isApproximate ||
              gpsStatus.state === 'denied' ||
              gpsStatus.state === 'unavailable' ||
              gpsStatus.state === 'approximate'
                ? 'bg-[#FFFBEB] border-[#FDE68A]'
                : 'bg-[#EFF6FF] border-[#BFDBFE]'
            }`}
          >
            <div className="space-y-1 min-w-0 flex-1">
              <div
                className={`flex flex-wrap items-center gap-x-2 gap-y-1 font-medium min-w-0 ${
                  deliveryLocation.source === 'ip' ||
                  deliveryLocation.isApproximate ||
                  gpsStatus.state === 'denied' ||
                  gpsStatus.state === 'unavailable' ||
                  gpsStatus.state === 'approximate'
                    ? 'text-[#78350F]'
                    : 'text-[#1E3A8A]'
                }`}
              >
                <Crosshair
                  className={`w-4 h-4 shrink-0 ${
                    deliveryLocation.source === 'ip' ||
                    deliveryLocation.isApproximate ||
                    gpsStatus.state === 'denied' ||
                    gpsStatus.state === 'unavailable' ||
                    gpsStatus.state === 'approximate'
                      ? 'text-[#D97706]'
                      : 'text-[#0284C7]'
                  }`}
                />
                {hasLiveUserCoords && deliveryLocation.detectedAddress ? (
                  <>
                    <span className="truncate">
                      {deliveryLocation.source === 'ip' || deliveryLocation.isApproximate
                        ? lang === 'bn'
                          ? 'আনুমানিক এলাকা: '
                          : 'Approximate area: '
                        : lang === 'bn'
                        ? 'বর্তমান ঠিকানা: '
                        : 'Current Location: '}
                      <strong className="font-bold">{deliveryLocation.detectedAddress}</strong>
                    </span>
                    <span aria-hidden="true" className="text-[#64748B]">
                      ·
                    </span>
                    <span
                      data-testid="active-positioning-method"
                      className="font-semibold text-[#0369A1] tabular-nums whitespace-nowrap"
                    >
                      {getPositioningMechanismLabel(activeMechanism, lang)}
                      {deliveryLocation.source === 'gps' && deliveryLocation.accuracyMeters
                        ? ` ±${deliveryLocation.accuracyMeters}m`
                        : ''}
                    </span>
                  </>
                ) : (
                  <strong className="font-bold">
                    {lang === 'bn'
                      ? 'সঠিক GPS লোকেশন পাওয়া যায়নি'
                      : 'Exact GPS unavailable in this view'}
                  </strong>
                )}
                {deliveryLocation.ispOrCarrier ? (
                  <>
                    <span aria-hidden="true" className="text-[#64748B]">
                      ·
                    </span>
                    <span className="text-[#475569] truncate max-w-[180px]">
                      {deliveryLocation.ispOrCarrier}
                    </span>
                  </>
                ) : null}
              </div>
              {deliveryLocation.source === 'ip' ||
              deliveryLocation.isApproximate ||
              gpsStatus.state === 'denied' ||
              gpsStatus.state === 'unavailable' ||
              gpsStatus.state === 'approximate' ? (
                <p className="text-[11px] text-[#78350F]/90 leading-snug">
                  {gpsStatus.message ||
                    (lang === 'bn'
                      ? 'ISP/নেটওয়ার্ক শুধু শহর শনাক্ত করে — আপনার আসল বাসা (যেমন: Sad Musa / Kuril) পেতে সার্চ করুন, Pin Map-এ ক্লিক করুন, বা মোবাইল/ফুল ট্যাবে GPS নিন।'
                      : 'Network IP only estimates your city — search your street (e.g. Sad Musa), tap Pin Map, or sync GPS from full tab/phone.')}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {deliveryLocation.source === 'ip' ||
              deliveryLocation.isApproximate ||
              gpsStatus.state === 'denied' ||
              gpsStatus.state === 'unavailable' ||
              gpsStatus.state === 'approximate' ? (
                <>
                  <button
                    type="button"
                    data-testid="banner-focus-search-btn"
                    onClick={() => {
                      mapSearchInputRef.current?.focus();
                      mapSearchInputRef.current?.select();
                    }}
                    className="rounded-lg border border-[#FCD34D] bg-white hover:bg-[#FEF3C7] text-[#92400E] px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'bn' ? 'এলাকা লিখুন' : 'Search Home'}
                  </button>
                  <button
                    type="button"
                    data-testid="banner-switch-pin-map-btn"
                    onClick={() => {
                      setExplicitHubPick(false);
                      setMapMode('leaflet');
                    }}
                    className="rounded-lg border border-[#FCD34D] bg-white hover:bg-[#FEF3C7] text-[#92400E] px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'bn' ? 'পিন ম্যাপে ক্লিক' : 'Pin on Map'}
                  </button>
                  <button
                    type="button"
                    data-testid="banner-copy-mobile-gps-btn"
                    onClick={() => void copyWifiSyncUrl()}
                    className="rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#FFF5F9] text-[#111827] px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Copy className="w-3 h-3 text-[#D70F64]" />
                    <span>
                      {lang === 'bn' ? 'ফোনের GPS লিংক কপি' : 'Copy Phone GPS Link'}
                    </span>
                  </button>
                </>
              ) : null}
              {inIframe &&
              (deliveryLocation.source === 'ip' ||
                deliveryLocation.isApproximate ||
                gpsStatus.state === 'denied' ||
                gpsStatus.state === 'unavailable') ? (
                <a
                  href={getWifiSyncUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="map-open-full-tab-gps"
                  onClick={() => startWifiSyncSession()}
                  className="rounded-full bg-[#111827] hover:bg-[#D70F64] text-white px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors shrink-0 whitespace-nowrap"
                >
                  {wifiSyncWaiting ? (
                    <Loader2 className="w-3 h-3 animate-spin text-[#F9C823]" />
                  ) : (
                    <ExternalLink className="w-3 h-3 text-[#F9C823]" />
                  )}
                  <span>
                    {wifiSyncWaiting
                      ? lang === 'bn'
                        ? 'GPS সিঙ্ক হচ্ছে...'
                        : 'Syncing GPS...'
                      : lang === 'bn'
                      ? 'ফুল ট্যাবে আসল GPS নিন'
                      : 'Exact Street (GPS)'}
                  </span>
                </a>
              ) : null}
              {typeof deliveryLocation.distanceKm === 'number' &&
              deliveryLocation.insideBangladesh !== false &&
              deliveryLocation.source !== 'ip' ? (
                <span className="font-mono text-[11px] tabular-nums font-bold text-[#0369A1] whitespace-nowrap">
                  {lang === 'bn'
                    ? `নিকটস্থ হাব থেকে ${deliveryLocation.distanceKm} কিমি`
                    : `${deliveryLocation.distanceKm} km from nearest hub`}
                </span>
              ) : null}
            </div>
          </div>
        ) : null}

        {!compact ? (
          <div
            data-testid="location-mechanisms-panel"
            className="rounded-2xl border border-[#F1DCE6] bg-white overflow-hidden"
          >
            <div className="px-4 py-2.5 bg-[#FFF5F9]/70 border-b border-[#F1DCE6] flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#111827]">
                {lang === 'bn'
                  ? '৫টি ইন্টিগ্রেটেড লোকেশন পজিশনিং সিস্টেম'
                  : '5 Integrated Location Positioning Mechanisms'}
              </span>
              <span className="text-[11px] text-[#475569]">
                {lang === 'bn'
                  ? `সক্রিয় মাধ্যম: ${getPositioningMechanismLabel(activeMechanism, lang)}`
                  : `Active: ${getPositioningMechanismLabel(activeMechanism, lang)}`}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-[1px] bg-[#F1DCE6]">
              {[
                {
                  id: 'gnss' as const,
                  icon: Satellite,
                  title: lang === 'bn' ? 'GPS / GNSS (স্যাটেলাইট)' : 'GPS / GNSS (Satellite)',
                  desc:
                    lang === 'bn'
                      ? 'গ্লোবাল স্যাটেলাইট থেকে নির্ভুল ল্যাটিটিউড ও লংগিটিউড নির্ণয় করে।'
                      : 'Determines precise geographical latitude & longitude directly from global satellites.',
                },
                {
                  id: 'google-maps' as const,
                  icon: Navigation,
                  title: 'Google Maps Platform',
                  desc:
                    lang === 'bn'
                      ? 'ম্যাপ ভিউ, ড্রাইভিং রোড, প্লেস সার্চ ও রিভার্স জিওকোডিং সেবা দেয়।'
                      : 'Renders map views, driving roads, place search, and reverse geocoding services.',
                },
                {
                  id: 'wifi' as const,
                  icon: Wifi,
                  title: lang === 'bn' ? 'Wi-Fi positioning' : 'Wi-Fi positioning',
                  desc:
                    lang === 'bn'
                      ? 'কাছাকাছি Wi-Fi সিগন্যাল ও নেটওয়ার্ক থেকে ইনডোর ও শহরের অবস্থান বের করে।'
                      : 'Estimates indoor and urban location by triangulating nearby Wi-Fi network signals.',
                },
                {
                  id: 'cell' as const,
                  icon: Radio,
                  title: lang === 'bn' ? 'Cell tower (Mobile network)' : 'Cell tower (Mobile network)',
                  desc:
                    lang === 'bn'
                      ? 'মোবাইল ক্যারিয়ার টাওয়ার থেকে এলাকাভিত্তিক প্রাথমিক অবস্থান শনাক্ত করে।'
                      : 'Detects coarse geographic location from cellular carrier base-station towers.',
                },
                {
                  id: 'map-pin' as const,
                  icon: MapPin,
                  title: lang === 'bn' ? 'Location pin (ম্যাপ পিন)' : 'Location pin (Map Pin)',
                  desc:
                    lang === 'bn'
                      ? 'ম্যাপে ট্যাপ বা পিন ড্র্যাগ করে কাস্টমার নিজেই ডেলিভারি দরজা সেট করেন।'
                      : 'Customer can manually drag or tap the pin on the map to pinpoint delivery doorstep.',
                },
              ].map((mech) => {
                const Icon = mech.icon;
                const isActive = activeMechanism === mech.id;
                return (
                  <button
                    key={mech.id}
                    type="button"
                    data-testid={`mechanism-card-${mech.id}`}
                    aria-pressed={isActive}
                    disabled={detectingLocation && (mech.id === 'gnss' || mech.id === 'wifi' || mech.id === 'cell')}
                    onClick={() => void handleActivateMechanism(mech.id)}
                    className={`text-left p-3 sm:p-3.5 transition-colors cursor-pointer flex flex-col justify-between gap-1.5 focus-visible:outline-2 focus-visible:outline-[#D70F64] ${
                      isActive ? 'bg-[#FFF5F9]' : 'bg-white hover:bg-[#FFF5F9]/45'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[#D70F64]' : 'text-[#475569]'
                          }`}
                        />
                        {isActive ? (
                          <span className="text-[11px] font-bold text-[#D70F64] whitespace-nowrap">
                            {lang === 'bn' ? 'সক্রিয়' : 'Active'}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs font-bold text-[#111827] leading-snug">{mech.title}</p>
                    </div>
                    <p className="text-[11px] text-[#475569] leading-relaxed">{mech.desc}</p>
                  </button>
                );
              })}
            </div>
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
                } rounded-2xl overflow-hidden border border-[#F1DCE6] bg-[#FFF5F9]/60`}
              >
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-semibold text-[#64748B]">
                  {lang === 'bn' ? 'Google Maps লোড হচ্ছে...' : 'Loading Google Maps...'}
                </div>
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
                  className="relative z-10 w-full h-full border-0"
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
                  !explicitHubPick && deliveryLocation.insideBangladesh === false
                    ? deliveryLocation.detectedAddress?.split(',')[0]?.trim() ||
                      (lang === 'bn' ? 'আপনার পিন' : 'Your Pin')
                    : !explicitHubPick && deliveryLocation.isApproximate
                    ? lang === 'bn'
                      ? `${deliveryLocation.district} (সঠিক এলাকায় ক্লিক করুন)`
                      : `${deliveryLocation.district} (Click exact area)`
                    : lang === 'bn'
                    ? `আপনি (${deliveryLocation.area})`
                    : `You (${deliveryLocation.area})`
                }
                isApproximate={Boolean(!explicitHubPick && deliveryLocation.isApproximate)}
                selectedHubId={activeHubForInfo.id}
                onSelectHub={(hub) => {
                  setSelectedHub(hub);
                  setExplicitHubPick(true);
                }}
                onPickCoordinates={(lat, lng) => {
                  setExplicitHubPick(false);
                  void pinMapLocation(lat, lng);
                }}
                onLocateMe={() => void handleAutoDetect()}
                heightClassName={compact ? 'h-[260px]' : 'h-[340px] sm:h-[380px]'}
              />
            )}

            {/* Unobstructed Active Map Pin + Satellite/Map Layer Bar */}
            <div
              data-testid="active-map-pin-bar"
              className="rounded-2xl bg-[#111827] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-[#F9C823] shrink-0" />
                <span className="font-semibold truncate">{destinationLabel}</span>
                <span className="hidden sm:inline font-mono text-[11px] tabular-nums text-white/70">
                  ({activeCoords.lat.toFixed(4)}, {activeCoords.lng.toFixed(4)})
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {mapMode === 'google' ? (
                  <div
                    role="group"
                    aria-label={lang === 'bn' ? 'ম্যাপ লেয়ার' : 'Map Layer'}
                    className="inline-flex items-center rounded-lg bg-white/10 p-0.5 text-[11px] font-semibold"
                  >
                    <button
                      type="button"
                      data-testid="map-layer-street"
                      aria-pressed={mapLayer === 'm'}
                      onClick={() => setMapLayer('m')}
                      className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        mapLayer === 'm' ? 'bg-white text-[#111827]' : 'text-white/80 hover:text-white'
                      }`}
                    >
                      {lang === 'bn' ? 'ম্যাপ' : 'Street'}
                    </button>
                    <button
                      type="button"
                      data-testid="map-layer-satellite"
                      aria-pressed={mapLayer === 'k'}
                      onClick={() => setMapLayer('k')}
                      className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                        mapLayer === 'k' ? 'bg-white text-[#111827]' : 'text-white/80 hover:text-white'
                      }`}
                    >
                      <Layers className="w-3 h-3" />
                      <span>{lang === 'bn' ? 'স্যাটেলাইট' : 'Satellite'}</span>
                    </button>
                  </div>
                ) : null}
                <a
                  href={googleOpenPlaceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F9C823] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>{lang === 'bn' ? 'Google Maps অ্যাপে খুলুন' : 'Open in Google Maps'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>

          {!compact ? (
            <div className="lg:col-span-4 rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-5 flex flex-col justify-between">
              <div className="divide-y divide-[#F1DCE6]">
                <div className="pb-4 space-y-1.5">
                  <p className="text-xs font-bold text-[#D70F64] flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 shrink-0" />
                    <span>{lang === 'bn' ? 'অনলাইন ডিসপ্যাচ হাব' : 'Online Dispatch Hub'}</span>
                  </p>
                  <p className="text-xs font-semibold text-[#111827] leading-relaxed">{flagshipAddress}</p>
                  <p className="text-[11px] text-[#475569] flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-[#D70F64] shrink-0" />
                    <span>{storeHours}</span>
                  </p>
                </div>

                <div className="py-4 space-y-1.5">
                  <p className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#D70F64] shrink-0" />
                    <span>
                      {lang === 'bn' ? activeHubForInfo.nameBn : activeHubForInfo.nameEn}
                    </span>
                  </p>
                  <p className="text-xs text-[#475569]">
                    {lang === 'bn' ? activeHubForInfo.addressBn : activeHubForInfo.addressEn}
                  </p>
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span className="font-bold text-[#D70F64]">
                      {(explicitHubPick ? activeHubForInfo.district : targetDistrict) === 'Dhaka'
                        ? lang === 'bn'
                          ? activeHubForInfo.etaBn
                          : activeHubForInfo.etaEn
                        : lang === 'bn'
                        ? '২–৪ দিনে সারাদেশে কুরিয়ার'
                        : '2–4 Days Nationwide Courier'}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#111827]">
                      {formatBdt(
                        (explicitHubPick ? activeHubForInfo.district : targetDistrict) === 'Dhaka'
                          ? 70
                          : 130,
                        lang
                      )}
                    </span>
                  </div>
                </div>

                <div className="pt-4">
                  <button
                    type="button"
                    onClick={handleSetDeliveryArea}
                    className="w-full rounded-xl bg-[#D70F64] hover:bg-[#B80B54] text-white py-2.5 px-4 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {lang === 'bn'
                        ? `${activeHubForInfo.area}-কে ডেলিভারি এলাকা সেট করুন`
                        : `Set ${activeHubForInfo.area} as My Area`}
                    </span>
                  </button>
                </div>

                <div className="pt-4 space-y-1.5 text-xs text-[#475569]">
                  <p className="font-semibold text-[#111827]">
                    {lang === 'bn' ? 'সহজ ম্যাপ টিপস' : 'Quick Map Tips'}
                  </p>
                  <p className="leading-relaxed">
                    {lang === 'bn'
                      ? 'এলাকা লিখে খুঁজুন, গুগল ম্যাপ লিংক পেস্ট করুন, অথবা Pin Map-এ ক্লিক করে সরাসরি বাসার পিন সেট করুন।'
                      : 'Search an area, paste a Google Maps share link, or switch to Pin Map to tap your exact doorstep.'}
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

