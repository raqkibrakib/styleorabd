'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';
import { QrCodeCard } from '@/components/QrCodeCard';
import { useStore } from '@/components/StoreProvider';
import { searchBangladeshPlaces, type BangladeshPlaceSuggestion } from '@/lib/bangladesh';

interface LockedCoords {
  lat: number;
  lng: number;
  accuracyMeters?: number;
  address: string;
  area: string;
  district: string;
  synced: boolean;
  isManual?: boolean;
}

export default function LiveGpsPage() {
  const { lang, setDeliveryLocation } = useStore();
  const [token, setToken] = useState('');
  const [returnTo, setReturnTo] = useState('/#delivery-map-section');
  const [returning, setReturning] = useState(false);
  const [status, setStatus] = useState<'idle' | 'locating' | 'locked' | 'coarse' | 'denied' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [coarseAccuracyMeters, setCoarseAccuracyMeters] = useState<number | undefined>();
  const [locked, setLocked] = useState<LockedCoords | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const watchRef = useRef<number | null>(null);
  const bestAccRef = useRef<number>(Number.POSITIVE_INFINITY);

  const suggestions = useMemo(
    () => searchBangladeshPlaces(searchQuery, 6),
    [searchQuery]
  );

  const stopWatch = useCallback(() => {
    if (
      watchRef.current !== null &&
      typeof navigator !== 'undefined' &&
      'geolocation' in navigator
    ) {
      try {
        navigator.geolocation.clearWatch(watchRef.current);
      } catch {
        // ignore
      }
      watchRef.current = null;
    }
  }, []);

  const formatRadius = (meters?: number) => {
    if (typeof meters !== 'number' || !Number.isFinite(meters)) return '';
    return meters >= 1000 ? `${Math.round(meters / 1000)} km` : `${Math.round(meters)}m`;
  };

  const broadcastAndSync = useCallback(
    async (
      activeToken: string,
      payload: {
        lat: number;
        lng: number;
        accuracyMeters?: number;
        area?: string;
        district?: string;
        formattedAddress?: string;
        source?: 'gps' | 'search' | 'map-pin';
        method: string;
        confirmed?: boolean;
      }
    ): Promise<boolean> => {
      let synced = false;
      if (activeToken && /^[a-zA-Z0-9_-]{8,48}$/.test(activeToken)) {
        try {
          const res = await fetch('/api/location/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              token: activeToken,
              ...payload,
            }),
          });
          synced = res.ok;
        } catch {
          synced = false;
        }
      }

      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        try {
          const ch = new BroadcastChannel('styleora-location-sync');
          ch.postMessage({
            type: 'live-gps-coords',
            token: activeToken || undefined,
            ...payload,
          });
          ch.close();
          synced = true;
        } catch {
          // ignore
        }
      }
      return synced;
    },
    []
  );

  const returnToPreviousTab = useCallback(() => {
    if (typeof window === 'undefined') return;
    setReturning(true);
    try {
      if (window.opener && !window.opener.closed) {
        try {
          window.opener.focus();
        } catch {
          // ignore cross-context focus restrictions
        }
      }
      window.close();
    } catch {
      // ignore close errors
    }

    window.setTimeout(() => {
      if (!window.closed) {
        if (window.history.length > 1 && document.referrer.startsWith(window.location.origin)) {
          window.history.back();
        } else {
          window.location.assign(returnTo || '/#delivery-map-section');
        }
      }
    }, 220);
  }, [returnTo]);

  const handleConfirmAndReturn = useCallback(async () => {
    if (!locked) return;
    stopWatch();
    setReturning(true);
    const source: 'gps' | 'search' = locked.isManual ? 'search' : 'gps';
    await broadcastAndSync(token, {
      lat: locked.lat,
      lng: locked.lng,
      accuracyMeters: locked.accuracyMeters,
      area: locked.area,
      district: locked.district,
      formattedAddress: locked.address,
      source,
      method: locked.isManual ? 'live-gps-search-confirm' : 'live-gps-confirm',
      confirmed: true,
    });
    setDeliveryLocation({
      district: locked.district,
      area: locked.area,
      lat: locked.lat,
      lng: locked.lng,
      accuracyMeters: locked.accuracyMeters,
      detectedAddress: locked.address,
      autoDetected: false,
      source,
      positioningMethod: locked.isManual
        ? 'google-maps'
        : locked.accuracyMeters !== undefined && locked.accuracyMeters > 80
        ? 'wifi'
        : 'gnss',
      isApproximate: false,
      insideBangladesh: true,
    });
    returnToPreviousTab();
  }, [broadcastAndSync, locked, returnToPreviousTab, setDeliveryLocation, stopWatch, token]);

  const syncConfirmedPlace = useCallback(
    async (place: {
      lat: number;
      lng: number;
      area: string;
      district: string;
      formattedAddress: string;
      source?: 'search' | 'map-pin';
    }) => {
      stopWatch();
      const source = place.source || 'search';
      const synced = await broadcastAndSync(token, {
        lat: place.lat,
        lng: place.lng,
        area: place.area,
        district: place.district,
        formattedAddress: place.formattedAddress,
        source,
        method: source === 'map-pin' ? 'live-gps-pin' : 'live-gps-search',
        confirmed: true,
      });

      setDeliveryLocation({
        district: place.district,
        area: place.area,
        lat: place.lat,
        lng: place.lng,
        detectedAddress: place.formattedAddress,
        autoDetected: false,
        source,
        positioningMethod: source === 'map-pin' ? 'map-pin' : 'google-maps',
        isApproximate: false,
        insideBangladesh: true,
      });

      setLocked({
        lat: place.lat,
        lng: place.lng,
        address: place.formattedAddress,
        area: place.area,
        district: place.district,
        synced,
        isManual: true,
      });
      setStatus('locked');
      window.setTimeout(() => returnToPreviousTab(), 250);
    },
    [broadcastAndSync, returnToPreviousTab, setDeliveryLocation, stopWatch, token]
  );

  const handleSelectSuggestion = async (item: BangladeshPlaceSuggestion) => {
    setSearchQuery(item.area);
    await syncConfirmedPlace({
      lat: item.lat,
      lng: item.lng,
      area: item.area,
      district: item.district,
      formattedAddress: `${item.area}, ${item.district}`,
      source: 'search',
    });
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchQuery.trim();
    if (cleaned.length < 2) return;
    setSearching(true);
    try {
      const res = await fetch('/api/location/detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ searchQuery: cleaned }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.location) {
        const loc = data.location;
        await syncConfirmedPlace({
          lat: loc.lat,
          lng: loc.lng,
          area: loc.area || cleaned,
          district: loc.district || 'Dhaka',
          formattedAddress: loc.formattedAddress || `${loc.area || cleaned}, ${loc.district || 'Dhaka'}`,
          source: 'search',
        });
      }
    } finally {
      setSearching(false);
    }
  };

  const syncCoords = useCallback(
    async (
      activeToken: string,
      lat: number,
      lng: number,
      accuracyMeters?: number
    ) => {
      const safeAcc =
        typeof accuracyMeters === 'number' && Number.isFinite(accuracyMeters)
          ? Math.round(accuracyMeters)
          : undefined;

      // Ignore worse readings after a better fix
      if (
        safeAcc !== undefined &&
        bestAccRef.current !== Number.POSITIVE_INFINITY &&
        safeAcc >= bestAccRef.current
      ) {
        return;
      }
      if (safeAcc !== undefined) {
        bestAccRef.current = safeAcc;
      }

      const effectiveToken =
        activeToken ||
        (() => {
          try {
            return localStorage.getItem('styleora_active_sync_token') || '';
          } catch {
            return '';
          }
        })();

      // Use reverse-geocoding ('coarse' for >100m, 'gps' for <=100m) so browser coordinates
      // like 23.82, 90.42 resolve to the real neighborhood (e.g. Kuril, Dhaka) instead of generic "Dhaka City".
      const precision = safeAcc !== undefined && safeAcc > 100 ? 'coarse' : 'gps';

      if (safeAcc !== undefined && safeAcc <= 100) {
        try {
          localStorage.setItem(
            'styleora_exact_gps_cache',
            JSON.stringify({ lat, lng, accuracyMeters: safeAcc, ts: Date.now() })
          );
        } catch {
          // ignore
        }
      }

      let area = '';
      let district = 'Dhaka';
      let address = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      let nearestHub: string | undefined;
      let distanceKm: number | undefined;
      let insideBangladesh = true;

      try {
        const res = await fetch('/api/location/detect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat, lng, precision }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.location) {
          area = data.location.area || '';
          district = data.location.district || 'Dhaka';
          address =
            data.location.formattedAddress ||
            [area, district].filter(Boolean).join(', ');
          nearestHub = data.location.nearestHub?.area;
          distanceKm =
            typeof data.location.distanceToHubKm === 'number'
              ? data.location.distanceToHubKm
              : undefined;
          insideBangladesh = data.location.insideBangladesh !== false;
        }
      } catch {
        // Keep raw coordinates if reverse lookup fails
      }

      const resolvedArea = area || district;
      const isGenericCity = resolvedArea.trim().toLowerCase() === 'dhaka city';

      const synced = await broadcastAndSync(effectiveToken, {
        lat,
        lng,
        accuracyMeters: safeAcc,
        area: resolvedArea,
        district,
        formattedAddress: address,
        source: 'gps',
        method: 'live-gps-tab',
      });

      // Mark autoDetected: false because the user explicitly clicked "লাইভ GPS নিন".
      // This ensures the captured location is permanently saved and never overwritten by IP fallback on reload.
      setDeliveryLocation({
        district,
        area: resolvedArea,
        lat,
        lng,
        accuracyMeters: safeAcc,
        detectedAddress: address,
        nearestHub,
        distanceKm,
        autoDetected: false,
        source: 'gps',
        positioningMethod:
          safeAcc !== undefined && safeAcc > 80 ? 'wifi' : 'gnss',
        isApproximate: isGenericCity,
        insideBangladesh,
      });

      setLocked({
        lat,
        lng,
        accuracyMeters: safeAcc,
        address,
        area: area || district,
        district,
        synced,
      });
      setStatus('locked');

      if (safeAcc !== undefined && safeAcc <= 45) {
        stopWatch();
      }
    },
    [broadcastAndSync, setDeliveryLocation, stopWatch]
  );

  const startCapture = useCallback(
    (activeToken: string) => {
      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        setStatus('error');
        setErrorMsg(
          lang === 'bn'
            ? 'এই ব্রাউজারে GPS সাপোর্ট নেই। নিচে এলাকার নাম লিখে খুঁজুন বা ফোনের QR স্ক্যান করুন।'
            : 'Geolocation is not supported in this browser. Search your area or scan Phone QR below.'
        );
        return;
      }

      stopWatch();
      bestAccRef.current = Number.POSITIVE_INFINITY;
      setCoarseAccuracyMeters(undefined);
      setStatus('locating');
      setErrorMsg('');

      const handleSuccess = (pos: GeolocationPosition) => {
        void syncCoords(
          activeToken,
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.accuracy
        );
      };

      const handleError = (err: GeolocationPositionError) => {
        if (err.code === 1) {
          stopWatch();
          setStatus('denied');
          setErrorMsg(
            lang === 'bn'
              ? 'ব্রাউজারে লোকেশন পারমিশন ব্লক করা আছে। Allow দিন অথবা নিচে এলাকার নাম লিখে সেট করুন।'
              : 'Location permission is blocked. Enable Location or search your area below.'
          );
          return;
        }
        if (err.code === 3 && bestAccRef.current === Number.POSITIVE_INFINITY) {
          navigator.geolocation.getCurrentPosition(
            handleSuccess,
            () => {
              setStatus('error');
              setErrorMsg(
                lang === 'bn'
                  ? 'GPS সিগন্যাল পাওয়া যায়নি। নিচে এলাকার নাম লিখে সেট করুন বা ফোনে QR স্ক্যান করুন।'
                  : 'Could not get a GPS signal. Search your area or scan Phone QR below.'
              );
            },
            { enableHighAccuracy: false, timeout: 7000, maximumAge: 0 }
          );
          return;
        }
        if (bestAccRef.current === Number.POSITIVE_INFINITY) {
          setStatus('error');
          setErrorMsg(
            lang === 'bn'
              ? 'লোকেশন পাওয়া যায়নি — নিচে এলাকার নাম লিখুন বা আবার চেষ্টা করুন।'
              : 'Unable to determine your location right now — search your area or retry.'
          );
        }
      };

      try {
        watchRef.current = navigator.geolocation.watchPosition(
          handleSuccess,
          handleError,
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
        window.setTimeout(() => stopWatch(), 15000);
      } catch {
        navigator.geolocation.getCurrentPosition(handleSuccess, handleError, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        });
      }
    },
    [lang, stopWatch, syncCoords]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const t = (params.get('token') || params.get('wifiSync') || '').trim();
    const rawReturn = (params.get('returnTo') || '').trim();
    if (rawReturn && rawReturn.startsWith('/') && !rawReturn.startsWith('//') && !rawReturn.startsWith('/live-gps')) {
      setReturnTo(rawReturn);
    }
    setToken(t);
    startCapture(t);
    return () => stopWatch();
  }, [startCapture, stopWatch]);

  const phoneQrUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/live-gps${token ? `?token=${encodeURIComponent(token)}` : ''}`
      : `/live-gps${token ? `?token=${encodeURIComponent(token)}` : ''}`;

  const mapEmbedUrl = locked
    ? `https://maps.google.com/maps?q=${locked.lat.toFixed(5)},${locked.lng.toFixed(5)}&hl=${lang === 'bn' ? 'bn' : 'en'}&z=16&output=embed`
    : '';

  const showQuickPicker = status === 'coarse' || status === 'denied' || status === 'error';

  return (
    <section className="min-h-[75vh] bg-[#FFF8FB] dark:bg-[#0B0F19] px-4 py-10 flex items-center justify-center transition-colors duration-200">
      <div className="w-full max-w-xl rounded-3xl border border-[#F1DCE6] dark:border-[#283449] bg-white dark:bg-[#131A2A] shadow-xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-[#D70F64] dark:text-[#F472B6] font-extrabold text-xs uppercase tracking-wider">
            <Crosshair className="w-4 h-4" />
            <span>{lang === 'bn' ? 'STYLEORA লাইভ GPS' : 'STYLEORA Live GPS'}</span>
          </div>
          <button
            type="button"
            onClick={returnToPreviousTab}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#475569] dark:text-[#CBD5E1] hover:text-[#D70F64] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'আগের ট্যাবে ফিরুন' : 'Back to previous tab'}</span>
          </button>
        </div>

        <div className="space-y-1">
          <h1 className="font-editorial text-2xl text-[#111827] dark:text-white leading-tight">
            {status === 'locked'
              ? locked?.isManual
                ? lang === 'bn'
                  ? 'আপনার সঠিক এলাকা সেট হয়েছে'
                  : 'Your Exact Area Is Set'
                : lang === 'bn'
                ? 'আপনার লাইভ লোকেশন পাওয়া গেছে'
                : 'Your Live Location Is Locked'
              : status === 'coarse'
              ? lang === 'bn'
                ? `এই ডিভাইসে আসল GPS নেই (±${formatRadius(coarseAccuracyMeters)})`
                : `No Hardware GPS on This Device (±${formatRadius(coarseAccuracyMeters)})`
              : status === 'denied' || status === 'error'
              ? lang === 'bn'
                ? 'লোকেশন অ্যাক্সেস প্রয়োজন'
                : 'Location Access Needed'
              : lang === 'bn'
              ? 'আপনার আসল GPS লোকেশন নেওয়া হচ্ছে...'
              : 'Getting Your Live GPS Location...'}
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
            {status === 'locating'
              ? lang === 'bn'
                ? 'অনুগ্রহ করে ব্রাউজারের লোকেশন পপআপে "Allow" ক্লিক করুন।'
                : 'Please tap "Allow" on the browser location prompt.'
              : status === 'locked'
              ? locked?.synced
                ? lang === 'bn'
                  ? 'আপনার ঠিকানা অটো-সেভ হয়েছে এবং আগের ট্যাবের ম্যাপেও আপডেট হয়েছে।'
                  : 'Auto-saved and synced back to your previous tab.'
                : lang === 'bn'
                ? 'আপনার ডেলিভারি ঠিকানা অটো-সেভ হয়েছে।'
                : 'Your delivery location has been auto-saved.'
              : status === 'coarse'
              ? lang === 'bn'
                ? 'কম্পিউটার বা Wi-Fi নেটওয়ার্কে GPS চিপ না থাকায় ব্রাউজার শুধু বিশাল আনুমানিক এরিয়া দেয় — তাই ভুল জায়গা দেখানো হয়নি। নিচে এলাকার নাম লিখে দিন অথবা স্মার্টফোনে QR স্ক্যান করুন।'
                : 'Desktop browsers without a GPS chip only return a wide network radius, so we avoided jumping to a wrong place. Search your area below or scan the QR on your phone.'
              : errorMsg}
          </p>
        </div>

        {status === 'locating' ? (
          <div className="rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] py-10 flex flex-col items-center justify-center gap-3 text-[#D70F64]">
            <Loader2 className="w-8 h-8 animate-spin" />
            <span className="text-xs font-bold">
              {lang === 'bn' ? 'GPS সিগন্যাল লক হচ্ছে...' : 'Locking onto GPS signal...'}
            </span>
          </div>
        ) : null}

        {status === 'locked' && locked ? (
          <div className="space-y-3">
            <div className="rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[#15803D] text-xs font-bold">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {locked.synced
                      ? lang === 'bn'
                        ? 'অটো-সেভ ও সিঙ্ক সম্পন্ন'
                        : 'Auto-saved & synced'
                      : lang === 'bn'
                      ? 'লোকেশন অটো-সেভ হয়েছে'
                      : 'Location auto-saved'}
                  </span>
                </span>
                {typeof locked.accuracyMeters === 'number' && locked.accuracyMeters <= 500 ? (
                  <span className="font-mono text-[11px]">±{locked.accuracyMeters}m</span>
                ) : null}
              </div>
              <p className="text-base font-extrabold text-[#111827] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#D70F64] shrink-0" />
                <span>{locked.address}</span>
              </p>
            </div>

            <div className="rounded-2xl overflow-hidden border border-[#E2E8F0] h-[220px] bg-[#F8FAFC]">
              <iframe
                title="Live GPS Map"
                src={mapEmbedUrl}
                className="w-full h-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                data-testid="live-gps-confirm-return-btn"
                disabled={returning}
                onClick={() => void handleConfirmAndReturn()}
                className="w-full h-12 rounded-xl bg-[#D70F64] hover:bg-[#B80B54] disabled:opacity-75 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-colors"
              >
                {returning ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>
                  {returning
                    ? lang === 'bn'
                      ? 'সেট হচ্ছে, আগের ট্যাবে ফিরে যাচ্ছে...'
                      : 'Setting location & returning...'
                    : lang === 'bn'
                    ? 'এই লোকেশন সেট করুন ও ফিরে যান'
                    : 'Set This Location & Return'}
                </span>
              </button>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => startCapture(token)}
                  className="flex-1 h-10 rounded-xl border border-[#E2E8F0] bg-white hover:border-[#D70F64] text-[#111827] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'আবার রিফ্রেশ করুন' : 'Refresh GPS'}</span>
                </button>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${locked.lat},${locked.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 h-10 rounded-xl border border-[#F1DCE6] bg-[#FFF5F9] hover:bg-[#FFE4EF] text-[#D70F64] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <span>{lang === 'bn' ? 'Google Maps-এ দেখুন' : 'Open in Google Maps'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        ) : null}

        {showQuickPicker ? (
          <div className="space-y-4">
            {status === 'coarse' ? (
              <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] px-4 py-3 flex items-start gap-2.5 text-xs text-[#92400E]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
                <span>
                  {lang === 'bn'
                    ? `ব্রাউজার আনুমানিক ±${formatRadius(coarseAccuracyMeters)} ব্যাসার্ধ দিয়েছে (শুধু শহর/ISP)। ফোনে GPS চালু থাকলে নিচের QR স্ক্যান করলে ১০–২৫ মিটার সঠিক পিন পাবেন।`
                    : `Browser reported ±${formatRadius(coarseAccuracyMeters)} (ISP radius only). Scan the QR below on your phone for true 10–25m GPS accuracy.`}
                </span>
              </div>
            ) : null}

            {/* 1. Instant Area Search synced straight back to preview */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#111827] block">
                {lang === 'bn' ? '১. সরাসরি আপনার এলাকার নাম লিখে সেট করুন' : '1. Set your exact area instantly'}
              </label>
              <form onSubmit={handleSearchSubmit} className="flex gap-2">
                <div className="relative flex-1 flex items-center">
                  <Search className="w-4 h-4 text-[#64748B] absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    data-testid="live-gps-search-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      lang === 'bn'
                        ? 'যেমন: কুড়িল, বনানী, মিরপুর ১০, উত্তরা...'
                        : 'e.g. Kuril, Banani, Mirpur 10, Uttara...'
                    }
                    className="w-full h-11 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#D70F64] pl-9 pr-3 text-sm outline-none"
                  />
                </div>
                <button
                  type="submit"
                  data-testid="live-gps-search-submit"
                  disabled={searching || searchQuery.trim().length < 2}
                  className="h-11 px-4 rounded-xl bg-[#D70F64] hover:bg-[#B80B54] disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer shrink-0"
                >
                  {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : lang === 'bn' ? 'সেট করুন' : 'Set'}
                </button>
              </form>

              {suggestions.length > 0 ? (
                <div className="rounded-2xl border border-[#E2E8F0] bg-white divide-y divide-[#F1F5F9] overflow-hidden">
                  {suggestions.map((item) => (
                    <button
                      key={`${item.district}-${item.area}`}
                      type="button"
                      onClick={() => void handleSelectSuggestion(item)}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-[#FFF5F9] flex items-center justify-between gap-2 text-xs cursor-pointer"
                    >
                      <span className="font-bold text-[#111827] inline-flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#D70F64] shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      <span className="text-[11px] text-[#64748B]">{item.bnHint || item.district}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* 2. Phone GPS QR */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#111827]">
                {lang === 'bn' ? '২. ফোনে আসল GPS নিতে QR স্ক্যান করুন' : '2. Scan on your phone for real hardware GPS'}
              </p>
              <QrCodeCard
                compact
                value={phoneQrUrl}
                title="Scan on Phone for Exact GPS"
                titleBn="ফোনের ক্যামেরায় স্ক্যান করুন"
                subtitle="Open on your smartphone and tap Allow Location to sync exact street GPS here."
                subtitleBn="স্মার্টফোনে খুলে Location Allow দিলেই উভয় ট্যাবে আসল GPS বসে যাবে।"
              />
            </div>

            <button
              type="button"
              onClick={() => startCapture(token)}
              className="w-full h-11 rounded-xl bg-[#111827] hover:bg-[#D70F64] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Crosshair className="w-4 h-4 text-[#F9C823]" />
              <span>{lang === 'bn' ? 'আবার GPS চেষ্টা করুন' : 'Retry GPS Lock'}</span>
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
