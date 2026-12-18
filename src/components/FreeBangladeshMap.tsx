'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crosshair,
  ExternalLink,
  Layers,
  Loader2,
  MapPin,
  QrCode,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { QrCodeCard } from '@/components/QrCodeCard';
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
  const [showPhoneQr, setShowPhoneQr] = useState(false);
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

  // Use exact coordinates whenever user picked a hub, locked tight GNSS/GPS, pinned on map, or searched a named place (never coarse tower/IP estimates)
  const useExactCoordsInGoogle =
    explicitHubPick ||
    (propMatchesGlobal &&
      hasLiveUserCoords &&
      !deliveryLocation.isApproximate &&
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
    const result = await detectMyLocation(false);
    if (!result && inIframe) {
      setShowPhoneQr(true);
      startWifiSyncSession();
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

  const isInsideDhaka =
    (explicitHubPick ? activeHubForInfo.district : targetDistrict) === 'Dhaka';
  const estimatedFee = isInsideDhaka ? 70 : 130;
  const estimatedEta = isInsideDhaka
    ? lang === 'bn'
      ? activeHubForInfo.etaBn
      : activeHubForInfo.etaEn
    : lang === 'bn'
    ? '২–৪ কর্মদিবস'
    : '2–4 business days';

  const handleSetDeliveryArea = () => {
    setDeliveryLocation({
      district: explicitHubPick ? activeHubForInfo.district : targetDistrict,
      area: explicitHubPick ? activeHubForInfo.area : targetArea || activeHubForInfo.area,
      lat: activeCoords.lat,
      lng: activeCoords.lng,
      autoDetected: false,
      source: 'manual',
      positioningMethod: 'google-maps',
      isApproximate: false,
      insideBangladesh: true,
    });
    showToast(
      lang === 'bn'
        ? `ডেলিভারি এলাকা সেট হয়েছে: ${destinationLabel}`
        : `Delivery area set to ${destinationLabel}`
    );
  };

  return (
    <div
      className={`rounded-3xl border border-[#F1DCE6] bg-white shadow-xs overflow-hidden ${className}`}
    >
      <div className={compact ? 'p-4 space-y-3.5' : 'p-5 sm:p-7 space-y-5'}>
        {/* 1. Clear Purpose-First Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#D70F64] flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'ডেলিভারি কভারেজ · সারাদেশের ৬৪ জেলা'
                  : 'Delivery Coverage · All 64 Districts'}
              </span>
            </p>
            <h3 className="font-editorial text-xl sm:text-[26px] text-[#111827] leading-tight mt-1">
              {lang === 'bn'
                ? 'আপনার এলাকায় ডেলিভারি চার্জ ও সময় জানুন'
                : 'Check Delivery Charge & Time in Your Area'}
            </h3>
            {!compact ? (
              <p className="text-sm text-[#475569] mt-1">
                {lang === 'bn'
                  ? 'এলাকার নাম লিখুন বা ম্যাপে পিন করে সরাসরি ডেলিভারি খরচ ও আনুমানিক সময় দেখুন।'
                  : 'Search your area or drop a pin to see exact shipping fees and estimated arrival time.'}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {inIframe && gpsStatus.blockedReason === 'iframe-policy' ? (
              <a
                href={getWifiSyncUrl()}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="auto-detect-location-btn"
                onClick={() => startWifiSyncSession()}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-4 py-2 text-xs font-bold transition-colors cursor-pointer shadow-xs"
              >
                {wifiSyncWaiting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F9C823]" />
                ) : (
                  <ExternalLink className="w-3.5 h-3.5 text-[#F9C823]" />
                )}
                <span>
                  {wifiSyncWaiting
                    ? lang === 'bn'
                      ? 'লাইভ GPS-এর অপেক্ষায়...'
                      : 'Waiting for Live GPS...'
                    : lang === 'bn'
                    ? 'নতুন ট্যাবে Live GPS নিন'
                    : 'Open Live GPS Tab'}
                </span>
              </a>
            ) : (
              <button
                type="button"
                data-testid="auto-detect-location-btn"
                disabled={detectingLocation}
                onClick={() => void handleAutoDetect()}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#111827] hover:bg-[#D70F64] disabled:opacity-70 text-white px-4 py-2 text-xs font-bold transition-colors cursor-pointer shadow-xs"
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
                    ? 'আমার লোকেশন নিন'
                    : 'Locate Me'}
                </span>
              </button>
            )}

            <div
              role="group"
              aria-label={lang === 'bn' ? 'ম্যাপ ধরন পরিবর্তন' : 'Map Provider Switch'}
              className="inline-flex items-center rounded-full bg-[#F8FAFC] border border-[#E2E8F0] p-0.5"
            >
              <button
                type="button"
                data-testid="map-mode-google"
                aria-pressed={mapMode === 'google'}
                onClick={() => setMapMode('google')}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                  mapMode === 'google'
                    ? 'bg-[#D70F64] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#111827]'
                }`}
              >
                {lang === 'bn' ? 'ম্যাপ ভিউ' : 'Map View'}
              </button>
              <button
                type="button"
                data-testid="map-mode-leaflet"
                aria-pressed={mapMode === 'leaflet'}
                onClick={() => setMapMode('leaflet')}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                  mapMode === 'leaflet'
                    ? 'bg-[#D70F64] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#111827]'
                }`}
              >
                {lang === 'bn' ? 'পিন বসান' : 'Drop Pin'}
              </button>
            </div>
          </div>
        </div>

        {/* 2. Clean Search Bar + Popular Areas */}
        <div className="space-y-2.5">
          <div className="relative">
            <div
              role="search"
              aria-label={lang === 'bn' ? 'ম্যাপ এলাকা খুঁজুন' : 'Search map area'}
              className="flex flex-col sm:flex-row gap-2"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 pointer-events-none" />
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
                      ? 'এলাকা বা রাস্তার নাম লিখুন (যেমন: কুড়িল, বনানী, মিরপুর ১০, উত্তরা, সিলেট)...'
                      : 'Search your area or street (e.g. Kuril, Banani, Mirpur 10, Uttara, Sylhet)...'
                  }
                  className="w-full h-11 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] pl-10 pr-4 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#D70F64] focus:bg-white focus:outline-none transition-colors"
                />
              </div>
              <button
                type="button"
                data-testid="map-search-submit"
                disabled={detectingLocation}
                onClick={() => void handleMapSearch()}
                className="h-11 rounded-xl bg-[#D70F64] hover:bg-[#B80B54] disabled:opacity-70 text-white px-6 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                {detectingLocation ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <MapPin className="w-4 h-4" />
                )}
                <span>{lang === 'bn' ? 'এলাকা খুঁজুন' : 'Search Area'}</span>
              </button>
            </div>

            {searchFocused && instantSuggestions.length > 0 ? (
              <div
                data-testid="map-search-suggestions"
                className="absolute left-0 right-0 top-[48px] z-[450] rounded-2xl border border-[#E2E8F0] bg-white shadow-xl p-1.5 divide-y divide-[#F1F5F9]"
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
                    className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#FFF5F9] flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 font-bold text-[#111827]">
                      <MapPin className="w-3.5 h-3.5 text-[#D70F64] shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    <span className="text-[11px] font-medium text-[#64748B]">
                      {item.bnHint || item.district}
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {showHubSelector ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#64748B] mr-1">
                {lang === 'bn' ? 'জনপ্রিয় এলাকা:' : 'Popular areas:'}
              </span>
              {BANGLADESH_DELIVERY_HUBS.map((hub) => {
                const active = explicitHubPick
                  ? selectedHub.id === hub.id
                  : targetArea.trim().toLowerCase() === hub.area.toLowerCase();
                return (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() => {
                      setSelectedHub(hub);
                      setExplicitHubPick(true);
                    }}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#D70F64] text-white'
                        : 'bg-[#FFF5F9] text-[#475569] hover:text-[#D70F64] hover:bg-[#FCE7F1]'
                    }`}
                  >
                    {hub.area}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* 3. Contextual Guidance Banner (Only shown when GPS needs user help) */}
        {(deliveryLocation.source === 'ip' ||
          deliveryLocation.isApproximate ||
          gpsStatus.state === 'denied' ||
          gpsStatus.state === 'unavailable' ||
          gpsStatus.state === 'approximate') ? (
          <div
            data-testid="detected-location-banner"
            className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 space-y-2.5 text-xs text-[#78350F]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5 min-w-0 flex-1">
                <p className="font-bold flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                  <span>
                    {gpsStatus.state === 'denied' || gpsStatus.state === 'unavailable'
                      ? lang === 'bn'
                        ? 'এই ভিউতে সরাসরি GPS নেওয়া যাচ্ছে না'
                        : 'Live GPS cannot be accessed in this view'
                      : hasLiveUserCoords && deliveryLocation.detectedAddress
                      ? lang === 'bn'
                        ? `আনুমানিক এলাকা পাওয়া গেছে: ${deliveryLocation.detectedAddress}`
                        : `Approximate area detected: ${deliveryLocation.detectedAddress}`
                      : lang === 'bn'
                      ? 'সঠিক লোকেশন পাওয়া যায়নি'
                      : 'Exact GPS unavailable right now'}
                  </span>
                </p>
                <p className="text-[11px] text-[#92400E] leading-snug">
                  {gpsStatus.message ||
                    (lang === 'bn'
                      ? 'সঠিক বাসার লোকেশন সেট করতে উপরে এলাকার নাম লিখুন, "পিন বসান" নির্বাচন করুন, অথবা ফোনের QR স্ক্যান করুন।'
                      : 'For exact doorstep location, search your area above, choose "Drop Pin", or scan the Phone GPS QR.')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="banner-focus-search-btn"
                  onClick={() => {
                    mapSearchInputRef.current?.focus();
                    mapSearchInputRef.current?.select();
                  }}
                  className="rounded-lg border border-[#FCD34D] bg-white hover:bg-[#FEF3C7] text-[#92400E] px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'bn' ? 'এলাকা লিখুন' : 'Search Area'}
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
                  {lang === 'bn' ? 'পিন বসান' : 'Drop Pin'}
                </button>
                <button
                  type="button"
                  data-testid="banner-toggle-phone-qr-btn"
                  onClick={() => {
                    const next = !showPhoneQr;
                    setShowPhoneQr(next);
                    if (next) startWifiSyncSession();
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    showPhoneQr
                      ? 'border-[#D70F64] bg-[#D70F64] text-white'
                      : 'border-[#E2E8F0] bg-white hover:bg-[#FFF5F9] text-[#111827]'
                  }`}
                >
                  <QrCode className="w-3 h-3" />
                  <span>{lang === 'bn' ? 'ফোনের QR' : 'Phone QR'}</span>
                </button>
                <button
                  type="button"
                  data-testid="banner-copy-mobile-gps-btn"
                  onClick={() => void copyWifiSyncUrl()}
                  className="rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#FFF5F9] text-[#111827] px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Copy className="w-3 h-3 text-[#D70F64]" />
                  <span>{lang === 'bn' ? 'লিংক কপি' : 'Copy Link'}</span>
                </button>
                {inIframe || gpsStatus.blockedReason === 'iframe-policy' ? (
                  <a
                    href={getWifiSyncUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="map-open-full-tab-gps"
                    onClick={() => startWifiSyncSession()}
                    className="rounded-full bg-[#111827] hover:bg-[#D70F64] text-white px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1 transition-colors shrink-0 whitespace-nowrap"
                  >
                    {wifiSyncWaiting ? (
                      <Loader2 className="w-3 h-3 animate-spin text-[#F9C823]" />
                    ) : (
                      <ExternalLink className="w-3 h-3 text-[#F9C823]" />
                    )}
                    <span>{lang === 'bn' ? 'নতুন ট্যাবে Live GPS' : 'Live GPS Tab'}</span>
                  </a>
                ) : null}
              </div>
            </div>
            {showPhoneQr ? (
              <div data-testid="banner-phone-qr-panel" className="pt-1">
                <QrCodeCard
                  compact
                  value={getWifiSyncUrl()}
                  title="Scan on Your Phone for Exact GPS"
                  titleBn="ফোনের ক্যামেরা দিয়ে স্ক্যান করে আসল GPS নিন"
                  subtitle="Open this link on your phone and tap Allow Location — your live GPS pin will sync here automatically."
                  subtitleBn="ফোনে লিংক খুলে Location Allow দিলে সাথে সাথে আপনার আসল বাসার ঠিকানা এখানে সেট হয়ে যাবে।"
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {/* 4. Main 2-Column Stage: Interactive Map + Clear Delivery Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className={`${compact ? 'lg:col-span-12' : 'lg:col-span-8'} flex flex-col gap-2.5`}>
            {mapMode === 'google' ? (
              <div
                data-testid="free-google-map-embed"
                className={`relative w-full ${
                  compact ? 'h-[260px]' : 'h-[330px] sm:h-[395px]'
                } rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC]`}
              >
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-medium text-[#64748B]">
                  {lang === 'bn' ? 'ম্যাপ লোড হচ্ছে...' : 'Loading map...'}
                </div>
                <iframe
                  key={googleEmbedSrc}
                  title={
                    lang === 'bn'
                      ? 'STYLEORA ডেলিভারি লোকেশন ম্যাপ'
                      : 'STYLEORA Delivery Location Map'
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
                userLat={
                  !explicitHubPick &&
                  deliveryLocation.source !== 'ip' &&
                  (!deliveryLocation.isApproximate ||
                    (typeof deliveryLocation.accuracyMeters === 'number' &&
                      deliveryLocation.accuracyMeters <= 250))
                    ? deliveryLocation.lat
                    : undefined
                }
                userLng={
                  !explicitHubPick &&
                  deliveryLocation.source !== 'ip' &&
                  (!deliveryLocation.isApproximate ||
                    (typeof deliveryLocation.accuracyMeters === 'number' &&
                      deliveryLocation.accuracyMeters <= 250))
                    ? deliveryLocation.lng
                    : undefined
                }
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
                heightClassName={compact ? 'h-[260px]' : 'h-[330px] sm:h-[395px]'}
              />
            )}

            {/* Slim Clean Footer Bar under Map */}
            <div
              data-testid="active-map-pin-bar"
              className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0 text-[#111827]">
                <MapPin className="w-3.5 h-3.5 text-[#D70F64] shrink-0" />
                <span className="font-semibold truncate">{destinationLabel}</span>
                {mapMode === 'leaflet' ? (
                  <span className="hidden sm:inline text-[11px] text-[#64748B]">
                    · {lang === 'bn' ? 'ম্যাপে ক্লিক করে পিন সরান' : 'Tap map to move pin'}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {mapMode === 'google' ? (
                  <div
                    role="group"
                    aria-label={lang === 'bn' ? 'ম্যাপ লেয়ার' : 'Map Layer'}
                    className="inline-flex items-center rounded-lg bg-white border border-[#E2E8F0] p-0.5 text-[11px] font-semibold"
                  >
                    <button
                      type="button"
                      data-testid="map-layer-street"
                      aria-pressed={mapLayer === 'm'}
                      onClick={() => setMapLayer('m')}
                      className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        mapLayer === 'm' ? 'bg-[#111827] text-white' : 'text-[#475569] hover:text-[#111827]'
                      }`}
                    >
                      {lang === 'bn' ? 'ম্যাপ' : 'Map'}
                    </button>
                    <button
                      type="button"
                      data-testid="map-layer-satellite"
                      aria-pressed={mapLayer === 'k'}
                      onClick={() => setMapLayer('k')}
                      className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                        mapLayer === 'k' ? 'bg-[#111827] text-white' : 'text-[#475569] hover:text-[#111827]'
                      }`}
                    >
                      <Layers className="w-3 h-3" />
                      <span>{lang === 'bn' ? 'স্যাটেলাইট' : 'Satellite'}</span>
                    </button>
                  </div>
                ) : null}

                <a
                  href={googleDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-[#475569] hover:text-[#D70F64] whitespace-nowrap"
                >
                  <span>{lang === 'bn' ? 'রুট দেখুন' : 'Directions'}</span>
                </a>
                <a
                  href={googleOpenPlaceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D70F64] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>{lang === 'bn' ? 'Google Maps-এ খুলুন' : 'Open in Google Maps'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>

          {!compact ? (
            <div className="lg:col-span-4 rounded-2xl bg-[#FFF5F9]/75 border border-[#F1DCE6] p-5 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                {/* Selected Area + Live Coverage Badge */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      {lang === 'bn' ? 'নির্বাচিত এলাকা' : 'Selected Area'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#15803D]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {lang === 'bn' ? 'ডেলিভারি চালু' : 'Available'}
                    </span>
                  </div>
                  <p className="text-lg font-extrabold text-[#111827] leading-snug">
                    {destinationLabel}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {lang === 'bn'
                      ? `নিকটস্থ হাব: ${activeHubForInfo.nameBn}`
                      : `Nearest hub: ${activeHubForInfo.nameEn}`}
                  </p>
                </div>

                {/* Big Clear Fee & Delivery Time Cards */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-white border border-[#F1DCE6] p-3.5">
                    <p className="text-[11px] font-semibold text-[#64748B]">
                      {lang === 'bn' ? 'ডেলিভারি চার্জ' : 'Delivery Fee'}
                    </p>
                    <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#D70F64]">
                      {formatBdt(estimatedFee, lang)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white border border-[#F1DCE6] p-3.5">
                    <p className="text-[11px] font-semibold text-[#64748B]">
                      {lang === 'bn' ? 'আনুমানিক সময়' : 'Est. Arrival'}
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-[#111827] leading-snug">
                      {estimatedEta}
                    </p>
                  </div>
                </div>

                {/* Key Helpful Facts */}
                <ul className="space-y-2.5 pt-1 text-xs text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <Truck className="w-4 h-4 text-[#D70F64] shrink-0 mt-0.5" />
                    <span>
                      {lang === 'bn'
                        ? 'ঢাকায় ৳৩,০০০+ অর্ডারে সম্পূর্ণ ফ্রি হোম ডেলিভারি।'
                        : 'Free home delivery inside Dhaka on orders over ৳3,000.'}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#D70F64] shrink-0 mt-0.5" />
                    <span>
                      {lang === 'bn'
                        ? 'ক্যাশ অন ডেলিভারি, বিকাশ, নগদ, রকেট ও উপায়ে পেমেন্ট সুবিধা।'
                        : 'Pay via Cash on Delivery, bKash, Nagad, Rocket, Upay, or Card.'}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Clock className="w-4 h-4 text-[#D70F64] shrink-0 mt-0.5" />
                    <span>{storeHours}</span>
                  </li>
                </ul>
              </div>

              {/* Primary Confirmation CTA */}
              <div className="space-y-2.5 pt-2 border-t border-[#F1DCE6]">
                <button
                  type="button"
                  data-testid="set-delivery-area-btn"
                  onClick={handleSetDeliveryArea}
                  className="w-full h-11 rounded-xl bg-[#D70F64] hover:bg-[#B80B54] text-white px-4 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {lang === 'bn'
                      ? 'এই এলাকায় ডেলিভারি সেট করুন'
                      : 'Set as My Delivery Area'}
                  </span>
                </button>
                <p className="text-[11px] text-center text-[#64748B]">
                  {lang === 'bn'
                    ? `এখনকার মাধ্যম: ${getPositioningMechanismLabel(activeMechanism, lang)}`
                    : `Source: ${getPositioningMechanismLabel(activeMechanism, lang)}`}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

