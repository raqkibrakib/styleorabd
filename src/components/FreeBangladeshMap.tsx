'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Check,
  Crosshair,
  ExternalLink,
  Loader2,
  MapPin,
  Search,
  Truck,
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
  formatDeliveryDisplayLabel,
  parseGoogleMapsInput,
} from '@/lib/gps-location';

const FreeBangladeshMapCanvas = dynamic(() => import('@/components/FreeBangladeshMapCanvas'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[320px] sm:h-[380px] rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] flex items-center justify-center text-xs font-semibold text-[#D70F64]">
      Loading map...
    </div>
  ),
});

const POPULAR_AREAS = [
  { id: 'banani', district: 'Dhaka', area: 'Banani', bn: 'বনানী', lat: 23.7937, lng: 90.4066 },
  { id: 'gulshan', district: 'Dhaka', area: 'Gulshan 2', bn: 'গুলশান ২', lat: 23.7925, lng: 90.4175 },
  { id: 'dhanmondi', district: 'Dhaka', area: 'Dhanmondi', bn: 'ধানমন্ডি', lat: 23.7461, lng: 90.3742 },
  { id: 'uttara', district: 'Dhaka', area: 'Uttara', bn: 'উত্তরা', lat: 23.8679, lng: 90.4002 },
  { id: 'mirpur', district: 'Dhaka', area: 'Mirpur 10', bn: 'মিরপুর ১০', lat: 23.8042, lng: 90.3667 },
  { id: 'ctg', district: 'Chattogram', area: 'GEC Circle', bn: 'চট্টগ্রাম', lat: 22.3569, lng: 91.7832 },
  { id: 'sylhet', district: 'Sylhet', area: 'Zindabazar', bn: 'সিলেট', lat: 24.8949, lng: 91.8687 },
];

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
    deliveryLocation,
    setDeliveryLocation,
    detectingLocation,
    gpsStatus,
    gpsTracking,
    lastGpsUpdatedAt,
    wifiSyncWaiting,
    detectMyLocation,
    startWifiSyncSession,
    getWifiSyncUrl,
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

  const [selectedHub, setSelectedHub] = useState<DeliveryHubPoint | null>(null);
  const [mapSearchInput, setMapSearchInput] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [recenterSeq, setRecenterSeq] = useState(0);
  const [pinAdjustMode, setPinAdjustMode] = useState(false);
  const [syncUrl, setSyncUrl] = useState('/live-gps');

  useEffect(() => {
    const base = getWifiSyncUrl();
    if (typeof window !== 'undefined') {
      const ret = `${window.location.pathname}${window.location.search}`;
      const sep = base.includes('?') ? '&' : '?';
      setSyncUrl(`${base}${sep}returnTo=${encodeURIComponent(ret)}`);
    } else {
      setSyncUrl(base);
    }
  }, [getWifiSyncUrl]);

  const instantSuggestions = useMemo(
    () => searchBangladeshPlaces(mapSearchInput, 6),
    [mapSearchInput]
  );

  useEffect(() => {
    setSelectedHub(null);
  }, [
    area,
    district,
    deliveryLocation.area,
    deliveryLocation.district,
    deliveryLocation.lat,
    deliveryLocation.lng,
    lastGpsUpdatedAt,
  ]);

  const activeCoords = selectedHub
    ? { lat: selectedHub.lat, lng: selectedHub.lng }
    : resolvedNonExplicitCoords;

  const activeHubForInfo = selectedHub || initialHub;
  const destinationLabel = selectedHub
    ? `${selectedHub.area}, ${selectedHub.district}`
    : propMatchesGlobal
    ? formatDeliveryDisplayLabel(deliveryLocation)
    : targetArea
    ? `${targetArea}, ${targetDistrict}`
    : `${activeHubForInfo.area}, ${activeHubForInfo.district}`;

  const isExactLiveGps =
    !selectedHub &&
    propMatchesGlobal &&
    (gpsTracking || (deliveryLocation.source === 'gps' && !deliveryLocation.isApproximate));

  const googleEmbedSrc = useMemo(
    () =>
      buildGoogleMapsEmbedUrl({
        lat: activeCoords.lat,
        lng: activeCoords.lng,
        targetDistrict: selectedHub ? selectedHub.district : targetDistrict,
        targetArea: selectedHub ? selectedHub.area : targetArea,
        useExactCoords:
          Boolean(selectedHub) || (propMatchesGlobal && hasLiveUserCoords) || !targetArea,
        lang,
        hasLiveUserCoords: Boolean(propMatchesGlobal && hasLiveUserCoords),
        explicitHubPick: Boolean(selectedHub),
        isApproximate: !selectedHub && deliveryLocation.isApproximate,
        mapLayer: 'm',
      }),
    [
      activeCoords.lat,
      activeCoords.lng,
      deliveryLocation.isApproximate,
      hasLiveUserCoords,
      lang,
      propMatchesGlobal,
      selectedHub,
      targetArea,
      targetDistrict,
    ]
  );

  const googleOpenPlaceUrl = `https://www.google.com/maps/search/?api=1&query=${activeCoords.lat},${activeCoords.lng}`;

  const handleAutoDetect = async () => {
    setSelectedHub(null);
    setMapSearchInput('');
    setSearchFocused(false);
    setRecenterSeq((prev) => prev + 1);
    await detectMyLocation(false);
  };

  const handleMapSearch = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    const cleaned = mapSearchInput.trim();
    if (cleaned.length < 2) return;
    setSelectedHub(null);
    setSearchFocused(false);

    const directCoords = parseGoogleMapsInput(cleaned);
    if (directCoords) {
      await pinMapLocation(directCoords.lat, directCoords.lng);
      return;
    }

    await searchDeliveryLocation(cleaned);
  };

  const isInsideDhaka = (selectedHub ? selectedHub.district : targetDistrict) === 'Dhaka';
  const estimatedFee = isInsideDhaka ? 70 : 130;
  const estimatedEta = isInsideDhaka
    ? lang === 'bn'
      ? '২৪–৪৮ ঘণ্টা'
      : '24–48 hours'
    : lang === 'bn'
    ? '২–৪ দিন'
    : '2–4 days';

  const handleSetDeliveryArea = () => {
    const keepLiveSource =
      !selectedHub &&
      propMatchesGlobal &&
      (deliveryLocation.source === 'gps' || deliveryLocation.source === 'map-pin');
    setDeliveryLocation({
      district: selectedHub ? selectedHub.district : targetDistrict,
      area: selectedHub ? selectedHub.area : targetArea || activeHubForInfo.area,
      lat: activeCoords.lat,
      lng: activeCoords.lng,
      detectedAddress:
        !selectedHub && propMatchesGlobal ? deliveryLocation.detectedAddress : undefined,
      autoDetected: keepLiveSource ? deliveryLocation.autoDetected : false,
      source: keepLiveSource ? deliveryLocation.source : 'manual',
      positioningMethod: keepLiveSource ? deliveryLocation.positioningMethod : 'map-pin',
      accuracyMeters: keepLiveSource ? deliveryLocation.accuracyMeters : undefined,
      isApproximate: false,
      insideBangladesh:
        !selectedHub && propMatchesGlobal
          ? deliveryLocation.insideBangladesh ?? true
          : true,
    });
    showToast(
      lang === 'bn'
        ? `ঠিকানা সেভ হয়েছে: ${destinationLabel}`
        : `Address saved: ${destinationLabel}`
    );
  };

  return (
    <div
      className={`rounded-3xl border border-[#F1DCE6] dark:border-[#283449] bg-white dark:bg-[#131A2A] shadow-xs overflow-hidden transition-colors duration-200 ${className}`}
    >
      <div className={compact ? 'p-4 space-y-3' : 'p-5 sm:p-7 space-y-4'}>
        {/* Calm Heading + Single Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="font-editorial text-xl sm:text-[26px] text-[#111827] dark:text-white leading-tight">
              {lang === 'bn' ? 'ডেলিভারি কোথায় নিবেন?' : 'Where should we deliver?'}
            </h3>
            {!compact ? (
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                {lang === 'bn'
                  ? 'ম্যাপে ট্যাপ করে বা পিন সরিয়ে সহজেই আপনার ঠিকানা ঠিক করুন।'
                  : 'Tap the map or drag the pin to adjust your address.'}
              </p>
            ) : null}
          </div>

          <div className="relative w-full md:max-w-sm">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1 flex items-center">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  data-testid="map-search-input"
                  value={mapSearchInput}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => {
                    setMapSearchInput(e.target.value);
                    setSearchFocused(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleMapSearch();
                    }
                  }}
                  placeholder={
                    lang === 'bn' ? 'এলাকা বা রাস্তার নাম খুঁজুন...' : 'Search area or street...'
                  }
                  className="w-full h-11 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] pl-10 pr-4 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#D70F64] focus:bg-white focus:outline-none transition-colors"
                />
              </div>
              <button
                type="button"
                data-testid="map-search-submit"
                disabled={detectingLocation}
                onClick={() => void handleMapSearch()}
                className="h-11 rounded-full bg-[#D70F64] hover:bg-[#B80B54] disabled:opacity-70 text-white px-5 text-xs font-bold inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                {detectingLocation ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : lang === 'bn' ? (
                  'খুঁজুন'
                ) : (
                  'Search'
                )}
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
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setSelectedHub(null);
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
        </div>

        {/* Clean Map + Calm Summary Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className={compact ? 'lg:col-span-12' : 'lg:col-span-8'}>
            {pinAdjustMode ? (
              <FreeBangladeshMapCanvas
                lang={lang}
                focusLat={activeCoords.lat}
                focusLng={activeCoords.lng}
                destinationLabel={destinationLabel}
                userLat={
                  !selectedHub && propMatchesGlobal && hasLiveUserCoords
                    ? deliveryLocation.lat
                    : undefined
                }
                userLng={
                  !selectedHub && propMatchesGlobal && hasLiveUserCoords
                    ? deliveryLocation.lng
                    : undefined
                }
                userLabel={destinationLabel}
                isApproximate={Boolean(!selectedHub && deliveryLocation.isApproximate)}
                detecting={detectingLocation}
                isLiveGps={isExactLiveGps}
                onPickCoordinates={(lat, lng) => {
                  setSelectedHub(null);
                  void pinMapLocation(lat, lng);
                }}
                onLocateMe={() => void handleAutoDetect()}
                recenterKey={(lastGpsUpdatedAt || 0) + recenterSeq}
                heightClassName={compact ? 'h-[260px]' : 'h-[320px] sm:h-[370px]'}
              />
            ) : (
              <div
                data-testid="free-google-map-embed"
                className={`relative isolate z-0 w-full ${
                  compact ? 'h-[260px]' : 'h-[320px] sm:h-[370px]'
                } rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC]`}
              >
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-medium text-[#64748B]">
                  {lang === 'bn' ? 'ম্যাপ লোড হচ্ছে...' : 'Loading map...'}
                </div>
                <iframe
                  key={`${googleEmbedSrc}#${lastGpsUpdatedAt || 0}-${recenterSeq}`}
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
                <a
                  href={syncUrl}
                  target="_blank"
                  rel="opener"
                  data-testid="map-locate-fab"
                  onClick={() => startWifiSyncSession()}
                  title={lang === 'bn' ? 'লাইভ GPS নিন' : 'Get live GPS'}
                  aria-label={lang === 'bn' ? 'লাইভ GPS নিন' : 'Get live GPS'}
                  className="absolute top-3 right-3 z-20 w-10 h-10 rounded-full bg-white hover:bg-[#FFF5F9] text-[#111827] flex items-center justify-center shadow-md border border-[#E2E8F0] transition-colors cursor-pointer"
                >
                  {detectingLocation || wifiSyncWaiting ? (
                    <Loader2 className="w-4 h-4 text-[#D70F64] animate-spin" />
                  ) : (
                    <Crosshair
                      className={`w-4 h-4 ${isExactLiveGps ? 'text-[#16A34A]' : 'text-[#D70F64]'}`}
                    />
                  )}
                </a>
              </div>
            )}
          </div>

          {!compact ? (
            <div className="lg:col-span-4 rounded-2xl bg-[#FFF5F9]/70 border border-[#F1DCE6] p-5 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#64748B]">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isExactLiveGps ? 'bg-[#16A34A] animate-pulse' : 'bg-[#D70F64]'
                      }`}
                    />
                    <span>
                      {detectingLocation && !deliveryLocation.source
                        ? lang === 'bn'
                          ? 'এলাকা খোঁজা হচ্ছে...'
                          : 'Finding your area...'
                        : isExactLiveGps
                        ? lang === 'bn'
                          ? 'লাইভ লোকেশন'
                          : 'Live location'
                        : lang === 'bn'
                        ? 'আপনার ঠিকানা'
                        : 'Selected address'}
                    </span>
                  </div>
                  <p className="text-xl font-extrabold text-[#111827] leading-snug">
                    {destinationLabel}
                  </p>
                  {!selectedHub &&
                  propMatchesGlobal &&
                  deliveryLocation.detectedAddress &&
                  deliveryLocation.detectedAddress.trim().toLowerCase() !==
                    destinationLabel.trim().toLowerCase() ? (
                    <p
                      data-testid="map-exact-street-address"
                      className="text-xs text-[#475569] leading-snug"
                    >
                      {deliveryLocation.detectedAddress}
                    </p>
                  ) : null}
                  {gpsStatus.blockedReason === 'iframe-policy' ? (
                    <a
                      href={getWifiSyncUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => startWifiSyncSession()}
                      className="inline-block text-xs font-semibold text-[#D70F64] hover:underline pt-0.5"
                    >
                      {lang === 'bn'
                        ? 'সঠিক লোকেশন পেতে এখানে ক্লিক করুন →'
                        : 'Tap here for exact live location →'}
                    </a>
                  ) : null}
                </div>

                <div className="rounded-2xl bg-white border border-[#F1DCE6] p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-[#FFF5F9] text-[#D70F64] flex items-center justify-center shrink-0">
                      <Truck className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#111827]">
                        {lang === 'bn' ? 'হোম ডেলিভারি' : 'Home Delivery'}
                      </p>
                      <p className="text-xs text-[#64748B]">{estimatedEta}</p>
                    </div>
                  </div>
                  <p className="text-xl font-extrabold font-mono tabular-nums text-[#D70F64]">
                    {formatBdt(estimatedFee, lang)}
                  </p>
                </div>

                <p className="text-xs text-[#64748B] leading-relaxed">
                  {lang === 'bn'
                    ? 'ঢাকায় ৳৩,০০০+ অর্ডারে ফ্রি ডেলিভারি। ক্যাশ অন ডেলিভারি ও বিকাশ/নগদ সুবিধা আছে।'
                    : 'Free delivery inside Dhaka on orders over ৳3,000. Cash on Delivery & bKash/Nagad accepted.'}
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  data-testid="set-delivery-area-btn"
                  onClick={handleSetDeliveryArea}
                  className="w-full h-12 rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-5 text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'bn' ? 'এই ঠিকানায় ডেলিভারি দিন' : 'Deliver to this address'}
                  </span>
                </button>
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#64748B]">
                  <button
                    type="button"
                    data-testid="toggle-pin-adjust-btn"
                    onClick={() => setPinAdjustMode((v) => !v)}
                    className="hover:text-[#D70F64] cursor-pointer transition-colors"
                  >
                    {pinAdjustMode
                      ? lang === 'bn'
                        ? '← Google Maps ভিউ'
                        : '← Google Maps view'
                      : lang === 'bn'
                      ? 'পিন সরিয়ে ঠিক করুন'
                      : 'Adjust pin'}
                  </button>
                  <a
                    href={googleOpenPlaceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#D70F64]"
                  >
                    <span>{lang === 'bn' ? 'Google Maps-এ দেখুন' : 'Open Maps'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Clean Localized Quick Area Chips */}
        {showHubSelector ? (
          <div className="flex flex-wrap items-center gap-2">
            {POPULAR_AREAS.map((item) => {
              const active = selectedHub
                ? selectedHub.area.toLowerCase() === item.area.toLowerCase()
                : deliveryLocation.insideBangladesh !== false &&
                  targetArea.trim().toLowerCase() === item.area.toLowerCase();
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedHub(null);
                    setRecenterSeq((prev) => prev + 1);
                    selectPlaceLocation({
                      district: item.district,
                      area: item.area,
                      lat: item.lat,
                      lng: item.lng,
                      label: `${item.area}, ${item.district}`,
                    });
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D70F64] text-white'
                      : 'bg-[#FFF5F9] text-[#334155] hover:bg-[#FCE7F1] hover:text-[#D70F64]'
                  }`}
                >
                  {lang === 'bn' ? item.bn : item.area === 'GEC Circle' ? 'Chattogram' : item.area === 'Zindabazar' ? 'Sylhet' : item.area}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
