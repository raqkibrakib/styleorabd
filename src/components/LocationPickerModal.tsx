'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Check,
  ChevronDown,
  Crosshair,
  ExternalLink,
  Loader2,
  MapPin,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import {
  BANGLADESH_DISTRICTS,
  DHAKA_AREAS,
  findNearestBangladeshLocation,
  resolveBangladeshCoordinates,
  searchBangladeshPlaces,
} from '@/lib/bangladesh';
import {
  buildGoogleMapsEmbedUrl,
  formatDeliveryDisplayLabel,
  parseGoogleMapsInput,
} from '@/lib/gps-location';

const FreeBangladeshMapCanvas = dynamic(() => import('@/components/FreeBangladeshMapCanvas'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[280px] sm:h-[320px] rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] flex items-center justify-center text-xs font-semibold text-[#D70F64]">
      Loading map...
    </div>
  ),
});

export function LocationPickerModal() {
  const {
    lang,
    locationPickerOpen,
    closeLocationPicker,
    deliveryLocation,
    setDeliveryLocation,
    detectingLocation,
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

  const [draftDistrict, setDraftDistrict] = useState(deliveryLocation.district || 'Dhaka');
  const [draftArea, setDraftArea] = useState(deliveryLocation.area || 'Banani');
  const [searchInput, setSearchInput] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [modalRecenterSeq, setModalRecenterSeq] = useState(0);
  const [pinAdjustMode, setPinAdjustMode] = useState(false);
  const [syncUrl, setSyncUrl] = useState('');

  useEffect(() => {
    if (locationPickerOpen) {
      setSearchInput('');
      setPinAdjustMode(false);
    }
  }, [locationPickerOpen]);

  useEffect(() => {
    if (locationPickerOpen) {
      setDraftDistrict(deliveryLocation.district || 'Dhaka');
      setDraftArea(deliveryLocation.area || 'Banani');
      const base = getWifiSyncUrl();
      if (typeof window !== 'undefined') {
        const ret = `${window.location.pathname}${window.location.search}`;
        const sep = base.includes('?') ? '&' : '?';
        setSyncUrl(`${base}${sep}returnTo=${encodeURIComponent(ret)}`);
      } else {
        setSyncUrl(base);
      }
    }
  }, [
    locationPickerOpen,
    deliveryLocation.district,
    deliveryLocation.area,
    getWifiSyncUrl,
  ]);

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

  const hasLiveUserCoords =
    typeof deliveryLocation.lat === 'number' &&
    typeof deliveryLocation.lng === 'number' &&
    draftDistrict === deliveryLocation.district &&
    draftArea === deliveryLocation.area;

  const activeCoords = useMemo(() => {
    if (
      hasLiveUserCoords &&
      typeof deliveryLocation.lat === 'number' &&
      typeof deliveryLocation.lng === 'number'
    ) {
      return { lat: deliveryLocation.lat, lng: deliveryLocation.lng };
    }
    return resolveBangladeshCoordinates(draftDistrict, draftArea);
  }, [deliveryLocation.lat, deliveryLocation.lng, draftArea, draftDistrict, hasLiveUserCoords]);

  const displayLabel = hasLiveUserCoords
    ? formatDeliveryDisplayLabel(deliveryLocation)
    : `${draftArea}, ${draftDistrict}`;

  const isExactLiveGps =
    gpsTracking || (deliveryLocation.source === 'gps' && !deliveryLocation.isApproximate);

  const modalGoogleEmbedSrc = useMemo(
    () =>
      buildGoogleMapsEmbedUrl({
        lat: activeCoords.lat,
        lng: activeCoords.lng,
        targetDistrict: draftDistrict,
        targetArea: draftArea,
        useExactCoords: hasLiveUserCoords || !draftArea,
        lang,
        hasLiveUserCoords,
        explicitHubPick: false,
        isApproximate: deliveryLocation.isApproximate,
        mapLayer: 'm',
      }),
    [
      activeCoords.lat,
      activeCoords.lng,
      deliveryLocation.isApproximate,
      draftArea,
      draftDistrict,
      hasLiveUserCoords,
      lang,
    ]
  );

  if (!locationPickerOpen) return null;

  const handleConfirm = (e: React.FormEvent) => {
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
    const matchesCurrent =
      cleanDist === deliveryLocation.district && cleanArea === deliveryLocation.area;
    const keepSource =
      matchesCurrent &&
      (deliveryLocation.source === 'gps' || deliveryLocation.source === 'map-pin');
    setDeliveryLocation({
      district: cleanDist,
      area: cleanArea,
      lat: coords.lat,
      lng: coords.lng,
      detectedAddress: matchesCurrent
        ? deliveryLocation.detectedAddress || `${cleanArea}, ${cleanDist}`
        : `${cleanArea}, ${cleanDist}`,
      nearestHub: info.nearestHub?.area,
      distanceKm: info.distanceToHubKm,
      source: keepSource ? deliveryLocation.source : 'manual',
      positioningMethod: keepSource ? deliveryLocation.positioningMethod : 'map-pin',
      accuracyMeters: keepSource ? deliveryLocation.accuracyMeters : undefined,
      isApproximate: false,
      insideBangladesh: matchesCurrent ? deliveryLocation.insideBangladesh ?? true : true,
    });
    closeLocationPicker();
    showToast(
      lang === 'bn'
        ? `ঠিকানা সেভ হয়েছে: ${displayLabel}`
        : `Address saved: ${displayLabel}`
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
      aria-label={lang === 'bn' ? 'ডেলিভারি ঠিকানা বাছাই করুন' : 'Select Delivery Address'}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeLocationPicker();
      }}
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 text-[#111827] overflow-y-auto"
    >
      <div className="bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F1F5F9] rounded-3xl max-w-[680px] w-full p-5 sm:p-6 shadow-2xl space-y-4 relative my-auto max-h-[94vh] overflow-y-auto border border-transparent dark:border-[#283449]">
        {/* Clean Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#FFF0F6] dark:bg-[#D70F64]/20 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5 text-[#D70F64] dark:text-[#F472B6]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-lg sm:text-xl font-extrabold text-[#0F172A] dark:text-white leading-tight">
                {lang === 'bn' ? 'ডেলিভারি ঠিকানা' : 'Delivery Location'}
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                {lang === 'bn'
                  ? 'এক ক্লিকে লাইভ GPS নিন অথবা এলাকার নাম লিখুন'
                  : 'Get live GPS in one tap or search your area'}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="location-modal-close-btn"
            onClick={closeLocationPicker}
            aria-label="Close delivery location picker"
            className="w-9 h-9 rounded-full bg-[#F8FAFC] hover:bg-[#FFF5F9] text-[#475569] hover:text-[#D70F64] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Single Clear Action Row: Live GPS + Search */}
        <div className="relative">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <a
              href={syncUrl || getWifiSyncUrl()}
              target="_blank"
              rel="opener"
              data-testid="modal-live-gps-btn"
              onClick={() => startWifiSyncSession()}
              className="h-12 px-5 rounded-full bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 transition-colors shadow-xs"
            >
              {wifiSyncWaiting || detectingLocation ? (
                <Loader2 className="w-4 h-4 text-[#FACC15] animate-spin shrink-0" />
              ) : (
                <Crosshair className="w-4 h-4 text-[#FACC15] shrink-0" />
              )}
              <span>
                {wifiSyncWaiting
                  ? lang === 'bn'
                    ? 'লাইভ লোকেশন সিঙ্ক হচ্ছে...'
                    : 'Waiting for GPS...'
                  : lang === 'bn'
                  ? 'লাইভ GPS নিন'
                  : 'Get Live GPS'}
              </span>
            </a>

            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="relative flex-1 flex items-center min-w-0">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 pointer-events-none" />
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
                    lang === 'bn' ? 'এলাকা বা রাস্তার নাম লিখুন...' : 'Search area or street...'
                  }
                  className="w-full h-12 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white pl-10 pr-4 text-sm outline-none focus:border-[#D70F64] transition-colors"
                />
              </div>
              <button
                type="button"
                data-testid="modal-location-search-btn"
                disabled={detectingLocation}
                onClick={() => void handleSearchSubmit()}
                className="h-12 px-5 rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white text-xs sm:text-sm font-bold cursor-pointer shrink-0 transition-colors"
              >
                {lang === 'bn' ? 'খুঁজুন' : 'Find'}
              </button>
            </div>
          </div>

          {searchFocused && suggestions.length > 0 ? (
            <div
              data-testid="modal-location-suggestions"
              className="absolute left-0 right-0 top-[54px] z-[500] rounded-2xl border border-[#E2E8F0] bg-white shadow-xl p-1.5 divide-y divide-[#F1F5F9]"
            >
              {suggestions.map((item) => (
                <button
                  key={`${item.district}-${item.area}`}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setSearchInput(item.area);
                    setSearchFocused(false);
                    setDraftDistrict(item.district);
                    setDraftArea(item.area);
                    selectPlaceLocation(item);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#FFF5F9] flex items-center justify-between gap-2 text-xs cursor-pointer"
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

        {/* Clean Google Maps View (Default) */}
        <div className="space-y-1.5">
          {pinAdjustMode ? (
            <FreeBangladeshMapCanvas
              lang={lang}
              focusLat={activeCoords.lat}
              focusLng={activeCoords.lng}
              destinationLabel={displayLabel}
              userLat={hasLiveUserCoords ? activeCoords.lat : undefined}
              userLng={hasLiveUserCoords ? activeCoords.lng : undefined}
              userLabel={displayLabel}
              isApproximate={Boolean(
                deliveryLocation.isApproximate && draftArea === deliveryLocation.area
              )}
              detecting={detectingLocation}
              isLiveGps={isExactLiveGps}
              onPickCoordinates={async (lat, lng) => {
                const pinned = await pinMapLocation(lat, lng);
                if (pinned) {
                  setDraftDistrict(pinned.district);
                  setDraftArea(pinned.area);
                }
              }}
              onLocateMe={async () => {
                setModalRecenterSeq((prev) => prev + 1);
                const detected = await detectMyLocation(false);
                if (detected) {
                  setDraftDistrict(detected.district);
                  setDraftArea(detected.area);
                }
              }}
              recenterKey={(lastGpsUpdatedAt || 0) + modalRecenterSeq}
              heightClassName="h-[280px] sm:h-[320px]"
            />
          ) : (
            <div
              data-testid="modal-free-google-map"
              className="relative isolate z-0 w-full h-[280px] sm:h-[320px] rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC]"
            >
              <iframe
                key={`${modalGoogleEmbedSrc}#${lastGpsUpdatedAt || 0}-${modalRecenterSeq}`}
                title={
                  lang === 'bn'
                    ? 'STYLEORA Google Maps প্রিভিউ'
                    : 'STYLEORA Google Maps Preview'
                }
                src={modalGoogleEmbedSrc}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="relative z-10 w-full h-full border-0"
                allowFullScreen
              />
            </div>
          )}

          <div className="flex items-center justify-between px-1 text-[11px] font-semibold text-[#64748B]">
            <button
              type="button"
              data-testid="modal-toggle-pin-btn"
              onClick={() => setPinAdjustMode((v) => !v)}
              className="hover:text-[#D70F64] cursor-pointer transition-colors"
            >
              {pinAdjustMode
                ? lang === 'bn'
                  ? '← Google Maps ভিউ'
                  : '← Google Maps view'
                : lang === 'bn'
                ? 'পিন সরিয়ে ঠিক করুন'
                : 'Adjust pin manually'}
            </button>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${activeCoords.lat},${activeCoords.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#D70F64]"
            >
              <span>{lang === 'bn' ? 'Google Maps-এ দেখুন' : 'Open Maps'}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* Optional District Dropdown + Confirm Bar */}
        <form onSubmit={handleConfirm} className="space-y-3">
          <details className="group rounded-2xl border border-[#F1F5F9] bg-[#F8FAFC] px-3.5 py-2.5">
            <summary className="flex items-center justify-between text-xs font-semibold text-[#475569] cursor-pointer list-none">
              <span>
                {lang === 'bn'
                  ? 'তালিকা থেকে জেলা ও এলাকা বাছুন'
                  : 'Choose district & area from list'}
              </span>
              <ChevronDown className="w-4 h-4 text-[#64748B] transition-transform group-open:rotate-180" />
            </summary>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3">
              <select
                data-testid="modal-district-select"
                value={draftDistrict}
                onChange={(e) => {
                  const nextD = e.target.value;
                  setDraftDistrict(nextD);
                  setDraftArea(nextD === 'Dhaka' ? 'Banani' : 'Sadar');
                }}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs sm:text-sm outline-none focus:border-[#D70F64]"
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

              {draftDistrict === 'Dhaka' ? (
                <select
                  data-testid="modal-area-select"
                  value={draftArea}
                  onChange={(e) => setDraftArea(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs sm:text-sm outline-none focus:border-[#D70F64]"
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
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs sm:text-sm outline-none focus:border-[#D70F64]"
                />
              )}
            </div>
          </details>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] px-4 py-3">
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-extrabold text-[#111827] flex items-center gap-1.5 truncate">
                <MapPin className="w-3.5 h-3.5 text-[#D70F64] shrink-0" />
                <span className="truncate">{displayLabel}</span>
              </p>
              {hasLiveUserCoords &&
              deliveryLocation.detectedAddress &&
              deliveryLocation.detectedAddress.trim().toLowerCase() !==
                displayLabel.trim().toLowerCase() ? (
                <p
                  data-testid="modal-exact-street-address"
                  className="text-[11px] text-[#475569] truncate"
                >
                  {deliveryLocation.detectedAddress}
                </p>
              ) : null}
              <p className="text-xs text-[#64748B] flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-[#D70F64] shrink-0" />
                <span>
                  {draftDistrict === 'Dhaka'
                    ? lang === 'bn'
                      ? '৳৭০ · ২৪–৪৮ ঘণ্টায় ডেলিভারি'
                      : '৳70 · 24–48H delivery'
                    : lang === 'bn'
                    ? '৳১৩০ · ২–৪ দিনে ডেলিভারি'
                    : '৳130 · 2–4 day delivery'}
                </span>
              </p>
            </div>
            <button
              type="submit"
              data-testid="confirm-location-modal-btn"
              className="h-11 rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-6 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-xs transition-colors"
            >
              <Check className="w-4 h-4" />
              <span>{lang === 'bn' ? 'কনফার্ম করুন' : 'Confirm'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
