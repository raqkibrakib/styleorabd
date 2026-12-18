'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Check,
  Copy,
  Crosshair,
  ExternalLink,
  Layers,
  Loader2,
  MapPin,
  Navigation,
  QrCode,
  Radio,
  Satellite,
  Search,
  Truck,
  Wifi,
  X,
} from 'lucide-react';
import { QrCodeCard } from '@/components/QrCodeCard';
import { useStore } from '@/components/StoreProvider';
import {
  BANGLADESH_DELIVERY_HUBS,
  BANGLADESH_DISTRICTS,
  DHAKA_AREAS,
  findNearestBangladeshLocation,
  resolveBangladeshCoordinates,
  searchBangladeshPlaces,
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
    <div className="w-full h-[220px] rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] flex items-center justify-center text-xs font-semibold text-[#D70F64]">
      Loading interactive GPS map...
    </div>
  ),
});

const QUICK_POPULAR_AREAS = [
  { district: 'Dhaka', area: 'Banani', lat: 23.7937, lng: 90.4066 },
  { district: 'Dhaka', area: 'Gulshan 2', lat: 23.7925, lng: 90.4175 },
  { district: 'Dhaka', area: 'Dhanmondi', lat: 23.7461, lng: 90.3742 },
  { district: 'Dhaka', area: 'Uttara', lat: 23.8679, lng: 90.4002 },
  { district: 'Dhaka', area: 'Mirpur 10', lat: 23.8042, lng: 90.3667 },
  { district: 'Dhaka', area: 'Mohammadpur', lat: 23.7662, lng: 90.3589 },
  { district: 'Dhaka', area: 'Bashundhara R/A', lat: 23.8191, lng: 90.4526 },
  { district: 'Savar', area: 'Sadar', label: 'Savar', lat: 23.8583, lng: 90.2667 },
  { district: 'Gazipur', area: 'Sadar', label: 'Gazipur', lat: 24.0023, lng: 90.4264 },
  { district: 'Narayanganj', area: 'Chashara', lat: 23.6238, lng: 90.5 },
  { district: 'Chattogram', area: 'GEC Circle', label: 'Chattogram', lat: 22.3569, lng: 91.7832 },
  { district: 'Sylhet', area: 'Zindabazar', label: 'Sylhet', lat: 24.8949, lng: 91.8687 },
];

export function LocationPickerModal() {
  const {
    lang,
    settings,
    locationPickerOpen,
    closeLocationPicker,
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

  const [draftDistrict, setDraftDistrict] = useState(deliveryLocation.district || 'Dhaka');
  const [draftArea, setDraftArea] = useState(deliveryLocation.area || 'Banani');
  const [searchInput, setSearchInput] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [modalMapMode, setModalMapMode] = useState<'google' | 'leaflet'>('google');
  const [modalMapLayer, setModalMapLayer] = useState<'m' | 'k'>('m');
  const [inIframe, setInIframe] = useState(false);
  const [showModalQr, setShowModalQr] = useState(false);

  useEffect(() => {
    setInIframe(typeof window !== 'undefined' && window.self !== window.top);
  }, []);

  useEffect(() => {
    if (locationPickerOpen) {
      setSearchInput('');
      setShowModalQr(false);
    }
  }, [locationPickerOpen]);

  useEffect(() => {
    if (locationPickerOpen) {
      setDraftDistrict(deliveryLocation.district || 'Dhaka');
      setDraftArea(deliveryLocation.area || 'Banani');
    }
  }, [locationPickerOpen, deliveryLocation.district, deliveryLocation.area]);

  useEffect(() => {
    if (!locationPickerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeLocationPicker();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [locationPickerOpen, closeLocationPicker]);

  const suggestions = useMemo(() => searchBangladeshPlaces(searchInput, 6), [searchInput]);

  const activeCoords = useMemo(() => {
    if (
      typeof deliveryLocation.lat === 'number' &&
      typeof deliveryLocation.lng === 'number' &&
      draftDistrict === deliveryLocation.district &&
      draftArea === deliveryLocation.area
    ) {
      return { lat: deliveryLocation.lat, lng: deliveryLocation.lng };
    }
    return resolveBangladeshCoordinates(draftDistrict, draftArea);
  }, [
    deliveryLocation.lat,
    deliveryLocation.lng,
    deliveryLocation.district,
    deliveryLocation.area,
    draftDistrict,
    draftArea,
  ]);

  const hasLiveUserCoords =
    typeof deliveryLocation.lat === 'number' &&
    typeof deliveryLocation.lng === 'number' &&
    draftDistrict === deliveryLocation.district &&
    draftArea === deliveryLocation.area;

  const useExactModalCoords =
    !(
      (deliveryLocation.source === 'ip' || deliveryLocation.isApproximate) &&
      draftArea === deliveryLocation.area &&
      deliveryLocation.insideBangladesh !== false
    );

  const modalGoogleEmbedSrc = useMemo(
    () =>
      buildGoogleMapsEmbedUrl({
        lat: activeCoords.lat,
        lng: activeCoords.lng,
        targetDistrict: draftDistrict,
        targetArea: draftArea,
        useExactCoords: useExactModalCoords,
        lang,
        hasLiveUserCoords,
        explicitHubPick: false,
        isApproximate: deliveryLocation.isApproximate,
        mapLayer: modalMapLayer,
      }),
    [
      activeCoords.lat,
      activeCoords.lng,
      deliveryLocation.isApproximate,
      draftArea,
      draftDistrict,
      hasLiveUserCoords,
      lang,
      modalMapLayer,
      useExactModalCoords,
    ]
  );

  if (!locationPickerOpen) return null;

  const flagshipLat = settings?.storeLat || 23.7937;
  const flagshipLng = settings?.storeLng || 90.4066;

  const handleConfirmManual = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDist = draftDistrict.trim() || 'Dhaka';
    const cleanArea = draftArea.trim() || (cleanDist === 'Dhaka' ? 'Banani' : 'Sadar');
    const coords =
      cleanDist === deliveryLocation.district &&
      cleanArea === deliveryLocation.area &&
      typeof deliveryLocation.lat === 'number' &&
      typeof deliveryLocation.lng === 'number'
        ? { lat: deliveryLocation.lat, lng: deliveryLocation.lng }
        : resolveBangladeshCoordinates(cleanDist, cleanArea);
    const info = findNearestBangladeshLocation(coords.lat, coords.lng, {
      district: cleanDist,
      area: cleanArea,
    });
    setDeliveryLocation({
      district: cleanDist,
      area: cleanArea,
      lat: coords.lat,
      lng: coords.lng,
      detectedAddress:
        cleanDist === deliveryLocation.district && cleanArea === deliveryLocation.area
          ? deliveryLocation.detectedAddress || `${cleanArea}, ${cleanDist}`
          : `${cleanArea}, ${cleanDist}`,
      nearestHub: info.nearestHub?.area,
      distanceKm: info.distanceToHubKm,
      source: deliveryLocation.source === 'gps' && cleanArea === deliveryLocation.area ? 'gps' : 'manual',
      positioningMethod:
        deliveryLocation.positioningMethod && cleanArea === deliveryLocation.area
          ? deliveryLocation.positioningMethod
          : 'google-maps',
      isApproximate: false,
      insideBangladesh: true,
    });
    closeLocationPicker();
    showToast(
      lang === 'bn'
        ? `ডেলিভারি লোকেশন সেট হয়েছে: ${cleanArea}, ${cleanDist}`
        : `Delivery location set to ${cleanArea}, ${cleanDist}`
    );
  };

  const handleSearchSubmit = async () => {
    const cleaned = searchInput.trim();
    if (cleaned.length < 2) return;
    setSearchFocused(false);

    const directCoords = parseGoogleMapsInput(cleaned);
    if (directCoords) {
      const pinned = await pinMapLocation(directCoords.lat, directCoords.lng);
      if (pinned) {
        setDraftDistrict(pinned.district);
        setDraftArea(pinned.area);
      }
      return;
    }

    const res = await searchDeliveryLocation(cleaned);
    if (res) {
      setDraftDistrict(res.district);
      setDraftArea(res.area);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="location-picker-modal"
      aria-label={lang === 'bn' ? 'ডেলিভারি লোকেশন ও GPS বাছাই করুন' : 'Select Delivery Location & GPS'}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeLocationPicker();
      }}
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 text-[#111827] overflow-y-auto"
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl space-y-4 relative my-auto max-h-[94vh] overflow-y-auto">
        {/* Top Title Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#D70F64]/10 text-[#D70F64] flex items-center justify-center shrink-0">
              <Navigation className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-editorial text-lg sm:text-xl text-[#111827] truncate">
                {lang === 'bn' ? 'আপনার ডেলিভারি লোকেশন বাছাই করুন' : 'Select Your Delivery Location'}
              </h3>
              <p className="text-xs text-[#475569]">
                {lang === 'bn'
                  ? 'GPS অটো-ডিটেক্ট, সার্চ অথবা ম্যাপে ক্লিক করে সঠিক ঠিকানা দিন'
                  : 'Use live GPS, search your neighborhood, or tap anywhere on the map'}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="location-modal-close-btn"
            onClick={closeLocationPicker}
            aria-label="Close delivery location picker"
            className="p-2 rounded-full bg-[#FFF5F9] hover:bg-[#FFE4EF] text-[#111827] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Bar + 1-Tap Locate Me */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-5 flex items-center gap-2">
            <button
              type="button"
              data-testid="header-auto-detect-btn"
              disabled={detectingLocation}
              onClick={async () => {
                const detected = await detectMyLocation(false);
                if (detected) {
                  setDraftDistrict(detected.district);
                  setDraftArea(detected.area);
                } else if (inIframe) {
                  setShowModalQr(true);
                  startWifiSyncSession();
                }
              }}
              className="flex-1 h-11 rounded-xl bg-[#111827] hover:bg-[#D70F64] disabled:opacity-70 text-white px-3.5 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              {detectingLocation ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#F9C823] shrink-0" />
              ) : (
                <Crosshair className="w-4 h-4 text-[#F9C823] shrink-0" />
              )}
              <span className="truncate">
                {detectingLocation
                  ? lang === 'bn'
                    ? 'লোকেশন খুঁজছে...'
                    : 'Locating...'
                  : lang === 'bn'
                  ? 'আমার লোকেশন (Locate Me)'
                  : 'Locate Me'}
              </span>
            </button>
          </div>

          <div className="sm:col-span-7 relative">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1 flex items-center">
                <Search className="w-4 h-4 text-[#D70F64] absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  data-testid="modal-location-search-input"
                  value={searchInput}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    setSearchFocused(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleSearchSubmit();
                    }
                  }}
                  placeholder={
                    lang === 'bn'
                      ? 'বাসা বা এলাকা লিখুন (যেমন: Sad Musa, কুড়িল, মিরপুর ১০)...'
                      : 'Search home or area (e.g. Sad Musa, Kuril, Mirpur 10)...'
                  }
                  className="w-full h-11 rounded-xl border border-[#F1DCE6] bg-[#FFF5F9]/50 focus:bg-white pl-9 pr-3 text-xs sm:text-sm outline-none focus:border-[#D70F64]"
                />
              </div>
              <button
                type="button"
                data-testid="modal-location-search-btn"
                disabled={detectingLocation}
                onClick={() => void handleSearchSubmit()}
                className="h-11 px-4 rounded-xl bg-[#D70F64] hover:bg-[#B80B54] text-white text-xs font-extrabold cursor-pointer shrink-0"
              >
                {lang === 'bn' ? 'খুঁজুন' : 'Find'}
              </button>
            </div>

            {searchFocused && suggestions.length > 0 ? (
              <div
                data-testid="modal-location-suggestions"
                className="absolute left-0 right-0 top-[48px] z-[500] rounded-2xl border border-[#F1DCE6] bg-white shadow-xl p-1.5 divide-y divide-[#F8FAFC]"
              >
                {suggestions.map((item) => (
                  <button
                    key={`${item.district}-${item.area}`}
                    type="button"
                    data-testid={`modal-suggestion-${item.area.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setSearchInput(item.area);
                      setSearchFocused(false);
                      setDraftDistrict(item.district);
                      setDraftArea(item.area);
                      selectPlaceLocation(item);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#FFF5F9] flex items-center justify-between gap-2 text-xs cursor-pointer"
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
        </div>

        {(deliveryLocation.source === 'ip' ||
          deliveryLocation.isApproximate ||
          gpsStatus.state === 'denied' ||
          gpsStatus.state === 'unavailable' ||
          gpsStatus.state === 'approximate') ? (
          <div
            data-testid="modal-gps-guidance"
            className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 space-y-2.5 text-xs text-[#78350F]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] leading-snug flex-1 min-w-[200px]">
                {gpsStatus.message ||
                  (lang === 'bn'
                    ? 'ISP/নেটওয়ার্ক আনুমানিক শহর দেখায় — আপনার আসল বাসা (যেমন: Sad Musa) পেতে উপরে এলাকা লিখে খুঁজুন, Pin Map-এ পিন দিন অথবা ফোনের GPS QR স্ক্যান করুন।'
                    : 'ISP network only estimates your city — search your street above (e.g. Sad Musa), switch to Pin Map, or scan Phone GPS QR.')}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="modal-switch-pin-map-btn"
                  onClick={() => setModalMapMode('leaflet')}
                  className="rounded-lg border border-[#FCD34D] bg-white hover:bg-[#FEF3C7] text-[#92400E] px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'bn' ? 'পিন ম্যাপ' : 'Pin Map'}
                </button>
                <button
                  type="button"
                  data-testid="modal-toggle-phone-qr-btn"
                  onClick={() => {
                    const next = !showModalQr;
                    setShowModalQr(next);
                    if (next) startWifiSyncSession();
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    showModalQr
                      ? 'border-[#D70F64] bg-[#D70F64] text-white'
                      : 'border-[#E2E8F0] bg-white hover:bg-[#FFF5F9] text-[#111827]'
                  }`}
                >
                  <QrCode className="w-3 h-3" />
                  <span>{lang === 'bn' ? 'ফোনের QR' : 'Phone QR'}</span>
                </button>
                <button
                  type="button"
                  data-testid="modal-copy-mobile-gps-btn"
                  onClick={() => void copyWifiSyncUrl()}
                  className="rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#FFF5F9] text-[#111827] px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Copy className="w-3 h-3 text-[#D70F64]" />
                  <span>{lang === 'bn' ? 'লিংক কপি' : 'Copy Link'}</span>
                </button>
                {inIframe ? (
                  <a
                    href={getWifiSyncUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="modal-open-full-tab-gps"
                    onClick={() => startWifiSyncSession()}
                    className="rounded-full bg-[#111827] hover:bg-[#D70F64] text-white px-3 py-1.5 text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors shrink-0 whitespace-nowrap"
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
              </div>
            </div>
            {showModalQr ? (
              <div data-testid="modal-phone-qr-panel">
                <QrCodeCard
                  compact
                  value={getWifiSyncUrl()}
                  title="Scan on Phone for Live GPS"
                  titleBn="ফোনের ক্যামেরায় স্ক্যান করে আসল GPS নিন"
                  subtitle="Allow location on your phone browser to sync your exact house coordinates here."
                  subtitleBn="ফোনে খুলে Location Allow দিলে এখানে আপনার আসল বাসার ঠিকানা সেট হয়ে যাবে।"
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {/* 5 Integrated Positioning Modes (Quick Trigger Row) */}
        <div
          data-testid="modal-positioning-mechanisms"
          className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9]/55 p-2 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  id: 'gnss' as PositioningMechanism,
                  icon: Satellite,
                  label: lang === 'bn' ? 'GPS / GNSS' : 'GPS / GNSS',
                },
                {
                  id: 'google-maps' as PositioningMechanism,
                  icon: Navigation,
                  label: 'Google Maps',
                },
                {
                  id: 'wifi' as PositioningMechanism,
                  icon: Wifi,
                  label: 'Wi-Fi',
                },
                {
                  id: 'cell' as PositioningMechanism,
                  icon: Radio,
                  label: lang === 'bn' ? 'Cell Tower' : 'Cell Tower',
                },
                {
                  id: 'map-pin' as PositioningMechanism,
                  icon: MapPin,
                  label: lang === 'bn' ? 'ম্যাপ পিন' : 'Location Pin',
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const currentMethod: PositioningMechanism =
                deliveryLocation.positioningMethod ||
                (modalMapMode === 'leaflet' ? 'map-pin' : 'google-maps');
              const active = currentMethod === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`modal-mechanism-${item.id}`}
                  onClick={async () => {
                    if (item.id === 'google-maps') {
                      setModalMapMode('google');
                      return;
                    }
                    if (item.id === 'map-pin') {
                      setModalMapMode('leaflet');
                      return;
                    }
                    const detected = await detectMyLocation(false, item.id);
                    if (detected) {
                      setDraftDistrict(detected.district);
                      setDraftArea(detected.area);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#D70F64] text-white'
                      : 'bg-white text-[#111827] border border-[#F1DCE6] hover:border-[#D70F64]'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
          <span className="text-[11px] font-medium text-[#475569] px-1">
            {getPositioningMechanismLabel(
              deliveryLocation.positioningMethod ||
                (modalMapMode === 'leaflet' ? 'map-pin' : 'google-maps'),
              lang
            )}
          </span>
        </div>

        {/* Google Maps (Default) + Interactive Pin Map Toggle inside Modal */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#475569]">
            <span className="inline-flex items-center gap-1.5 text-[#D70F64]">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>
                {modalMapMode === 'google'
                  ? lang === 'bn'
                    ? 'গুগল ম্যাপ লাইভ লোকেশন (পিন সরাতে Pin Map-এ যান)'
                    : 'Google Maps Live Location (switch to Pin Map to tap-pin)'
                  : lang === 'bn'
                  ? 'ম্যাপে যেকোনো জায়গায় ক্লিক করে পিন সেট করুন'
                  : 'Click anywhere on the map to pin your exact area'}
              </span>
            </span>

            <div className="flex items-center gap-2 shrink-0">
              <div
                role="group"
                aria-label="Modal Map Provider Switch"
                className="inline-flex items-center rounded-full bg-[#FFF5F9] border border-[#F1DCE6] p-0.5"
              >
                <button
                  type="button"
                  data-testid="modal-map-mode-google"
                  aria-pressed={modalMapMode === 'google'}
                  onClick={() => setModalMapMode('google')}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-colors cursor-pointer ${
                    modalMapMode === 'google'
                      ? 'bg-[#D70F64] text-white shadow-xs'
                      : 'text-[#475569]'
                  }`}
                >
                  {lang === 'bn' ? 'গুগল ম্যাপ' : 'Google Maps'}
                </button>
                <button
                  type="button"
                  data-testid="modal-map-mode-leaflet"
                  aria-pressed={modalMapMode === 'leaflet'}
                  onClick={() => setModalMapMode('leaflet')}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-colors cursor-pointer ${
                    modalMapMode === 'leaflet'
                      ? 'bg-[#D70F64] text-white shadow-xs'
                      : 'text-[#475569]'
                  }`}
                >
                  {lang === 'bn' ? 'পিন ম্যাপ' : 'Pin Map'}
                </button>
              </div>
              {modalMapMode === 'google' ? (
                <button
                  type="button"
                  data-testid="modal-layer-toggle"
                  onClick={() => setModalMapLayer((prev) => (prev === 'm' ? 'k' : 'm'))}
                  className="inline-flex items-center gap-1 rounded-full border border-[#F1DCE6] bg-white hover:border-[#D70F64] px-2.5 py-0.5 text-[10px] font-bold text-[#111827] cursor-pointer whitespace-nowrap"
                >
                  <Layers className="w-3 h-3 text-[#D70F64]" />
                  <span>
                    {modalMapLayer === 'k'
                      ? lang === 'bn'
                        ? 'ম্যাপ'
                        : 'Street'
                      : lang === 'bn'
                      ? 'স্যাটেলাইট'
                      : 'Satellite'}
                  </span>
                </button>
              ) : null}
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${activeCoords.lat},${activeCoords.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[10px] font-bold text-[#D70F64] hover:underline whitespace-nowrap"
              >
                <span>{lang === 'bn' ? 'Google Maps' : 'Open Maps'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {modalMapMode === 'google' ? (
            <div
              data-testid="modal-free-google-map"
              className="w-full h-[210px] sm:h-[230px] rounded-2xl overflow-hidden border border-[#F1DCE6] bg-[#F8FAFC]"
            >
              <iframe
                key={modalGoogleEmbedSrc}
                title={
                  lang === 'bn'
                    ? 'STYLEORA ফ্রি গুগল ম্যাপ প্রিভিউ'
                    : 'STYLEORA Free Google Maps Preview'
                }
                src={modalGoogleEmbedSrc}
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
              flagshipLabel="STYLEORA"
              flagshipAddress={
                lang === 'bn'
                  ? 'অনলাইন ডিসপ্যাচ হাব: ঢাকা'
                  : 'Online Dispatch Hub: Dhaka'
              }
              focusLat={activeCoords.lat}
              focusLng={activeCoords.lng}
              destinationLabel={`${draftArea}, ${draftDistrict}`}
              userLat={
                deliveryLocation.source === 'ip' && draftArea === deliveryLocation.area
                  ? undefined
                  : deliveryLocation.isApproximate &&
                    (typeof deliveryLocation.accuracyMeters !== 'number' ||
                      deliveryLocation.accuracyMeters > 250) &&
                    draftArea === deliveryLocation.area
                  ? undefined
                  : activeCoords.lat
              }
              userLng={
                deliveryLocation.source === 'ip' && draftArea === deliveryLocation.area
                  ? undefined
                  : deliveryLocation.isApproximate &&
                    (typeof deliveryLocation.accuracyMeters !== 'number' ||
                      deliveryLocation.accuracyMeters > 250) &&
                    draftArea === deliveryLocation.area
                  ? undefined
                  : activeCoords.lng
              }
              userLabel={`${draftArea}`}
              isApproximate={Boolean(deliveryLocation.isApproximate && draftArea === deliveryLocation.area)}
              onSelectHub={(hub) => {
                setDraftDistrict(hub.district);
                setDraftArea(hub.area);
                selectPlaceLocation({
                  district: hub.district,
                  area: hub.area,
                  lat: hub.lat,
                  lng: hub.lng,
                  label: `${hub.area}, ${hub.district}`,
                });
              }}
              onPickCoordinates={async (lat, lng) => {
                const pinned = await pinMapLocation(lat, lng);
                if (pinned) {
                  setDraftDistrict(pinned.district);
                  setDraftArea(pinned.area);
                }
              }}
              onLocateMe={async () => {
                const detected = await detectMyLocation(false);
                if (detected) {
                  setDraftDistrict(detected.district);
                  setDraftArea(detected.area);
                }
              }}
              heightClassName="h-[210px] sm:h-[230px]"
            />
          )}
        </div>

        {/* Popular Quick Neighborhood Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-[#475569] mr-1">
            {lang === 'bn' ? 'জনপ্রিয় এলাকা:' : 'Quick areas:'}
          </span>
          {QUICK_POPULAR_AREAS.map((item) => {
            const chipLabel = item.label || item.area;
            const active =
              draftDistrict.toLowerCase() === item.district.toLowerCase() &&
              draftArea.toLowerCase() === item.area.toLowerCase();
            return (
              <button
                key={`${item.district}-${item.area}`}
                type="button"
                onClick={() => {
                  setDraftDistrict(item.district);
                  setDraftArea(item.area);
                  selectPlaceLocation({
                    district: item.district,
                    area: item.area,
                    lat: item.lat,
                    lng: item.lng,
                    label: item.label ? item.label : `${item.area}, ${item.district}`,
                  });
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D70F64] text-white'
                    : 'bg-[#FFF5F9] hover:bg-[#FCE7F3] text-[#111827] border border-[#F1DCE6]'
                }`}
              >
                {chipLabel}
              </button>
            );
          })}
        </div>

        {/* Manual District & Area Fine-Tuning + Delivery Preview */}
        <form onSubmit={handleConfirmManual} className="space-y-3 pt-2 border-t border-[#F1DCE6]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-1">
                {lang === 'bn' ? 'জেলা (৬৪ জেলা)' : 'District (64 Districts)'}
              </label>
              <select
                data-testid="modal-district-select"
                value={draftDistrict}
                onChange={(e) => {
                  const nextD = e.target.value;
                  setDraftDistrict(nextD);
                  setDraftArea(nextD === 'Dhaka' ? 'Banani' : 'Sadar');
                }}
                className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
              >
                {draftDistrict &&
                !BANGLADESH_DISTRICTS.includes(
                  draftDistrict as (typeof BANGLADESH_DISTRICTS)[number]
                ) ? (
                  <option value={draftDistrict}>{draftDistrict}</option>
                ) : null}
                {BANGLADESH_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-1">
                {lang === 'bn' ? 'থানা / এলাকা' : 'Thana / Neighborhood'}
              </label>
              {draftDistrict === 'Dhaka' ? (
                <select
                  data-testid="modal-area-select"
                  value={draftArea}
                  onChange={(e) => setDraftArea(e.target.value)}
                  className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
                >
                  {draftArea && !DHAKA_AREAS.includes(draftArea as (typeof DHAKA_AREAS)[number]) ? (
                    <option value={draftArea}>{draftArea}</option>
                  ) : null}
                  {DHAKA_AREAS.map((ar) => (
                    <option key={ar} value={ar}>
                      {ar}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  data-testid="modal-area-input"
                  required
                  value={draftArea}
                  onChange={(e) => setDraftArea(e.target.value)}
                  placeholder={lang === 'bn' ? 'এলাকা / সদর' : 'Area / Sadar'}
                  className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
                />
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-3.5">
            <div className="text-xs space-y-0.5">
              <p className="font-bold text-[#D70F64] flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" />
                {draftDistrict === 'Dhaka'
                  ? lang === 'bn'
                    ? 'ঢাকায় ২৪–৪৮ ঘণ্টায় এক্সপ্রেস হোম ডেলিভারি'
                    : 'Express 24–48H Dhaka Hub Dispatch'
                  : lang === 'bn'
                  ? 'সারাদেশে ২–৪ দিনে Steadfast / Pathao কুরিয়ার'
                  : 'Nationwide Steadfast / Pathao Courier (2–4 Days)'}
              </p>
              <p className="text-[#475569]">
                {draftDistrict === 'Dhaka'
                  ? lang === 'bn'
                    ? 'ডেলিভারি চার্জ ৳৭০ (৩,০০০৳+ অর্ডারে ফ্রি)'
                    : '৳70 delivery fee (Free on orders ৳3,000+)'
                  : lang === 'bn'
                  ? 'ডেলিভারি চার্জ ৳১৩০ (৪,৫০০৳+ অর্ডারে ফ্রি)'
                  : '৳130 nationwide fee (Free on orders ৳4,500+)'}
              </p>
            </div>
            <button
              type="submit"
              data-testid="confirm-location-modal-btn"
              className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-6 py-3 text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 shadow-sm"
            >
              <Check className="w-4 h-4" />
              <span>
                {lang === 'bn' ? 'লোকেশন কনফার্ম করুন' : 'Confirm Location'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
