'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { useStore } from '@/components/StoreProvider';

interface LockedCoords {
  lat: number;
  lng: number;
  accuracyMeters?: number;
  address: string;
  area: string;
  district: string;
  synced: boolean;
}

export default function LiveGpsPage() {
  const { lang, setDeliveryLocation } = useStore();
  const [token, setToken] = useState('');
  const [status, setStatus] = useState<'idle' | 'locating' | 'locked' | 'denied' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [locked, setLocked] = useState<LockedCoords | null>(null);
  const watchRef = useRef<number | null>(null);
  const bestAccRef = useRef<number>(Number.POSITIVE_INFINITY);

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

      // Keep refining when a better satellite lock arrives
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

      let synced = false;
      if (activeToken && /^[a-zA-Z0-9_-]{8,48}$/.test(activeToken)) {
        try {
          const res = await fetch('/api/location/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              token: activeToken,
              lat,
              lng,
              accuracyMeters: safeAcc,
              method: 'live-gps-tab',
            }),
          });
          synced = res.ok;
        } catch {
          synced = false;
        }

        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          try {
            const ch = new BroadcastChannel('styleora-location-sync');
            ch.postMessage({
              token: activeToken,
              lat,
              lng,
              accuracyMeters: safeAcc,
            });
            ch.close();
          } catch {
            // ignore
          }
        }
      }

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

      const precision =
        safeAcc !== undefined && safeAcc > 100 ? 'coarse' : 'gps';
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

      setDeliveryLocation({
        district,
        area: area || district,
        lat,
        lng,
        accuracyMeters: safeAcc,
        detectedAddress: address,
        nearestHub,
        distanceKm,
        autoDetected: true,
        source: 'gps',
        positioningMethod: safeAcc !== undefined && safeAcc > 80 ? 'wifi' : 'gnss',
        isApproximate: safeAcc !== undefined && safeAcc > 100,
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
    [setDeliveryLocation, stopWatch]
  );

  const startCapture = useCallback(
    (activeToken: string) => {
      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        setStatus('error');
        setErrorMsg(
          lang === 'bn'
            ? 'এই ব্রাউজারে GPS সাপোর্ট নেই। অন্য ব্রাউজার বা ফোনে চেষ্টা করুন।'
            : 'Geolocation is not supported in this browser.'
        );
        return;
      }

      stopWatch();
      bestAccRef.current = Number.POSITIVE_INFINITY;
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
              ? 'ব্রাউজারে লোকেশন পারমিশন ব্লক করা আছে। ঠিকানা বারের তালা আইকনে ক্লিক করে Location → Allow দিন, তারপর নিচে "আবার চেষ্টা করুন" চাপুন।'
              : 'Location permission is blocked. Click the lock icon in the address bar, set Location to Allow, then tap Retry.'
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
                  ? 'GPS সিগন্যাল পাওয়া যায়নি। ঘরের বাইরে বা ফোনের Location চালু করে আবার চেষ্টা করুন।'
                  : 'Could not get a GPS signal. Enable device Location and try again.'
              );
            },
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 }
          );
          return;
        }
        if (bestAccRef.current === Number.POSITIVE_INFINITY) {
          setStatus('error');
          setErrorMsg(
            lang === 'bn'
              ? 'লোকেশন পাওয়া যায়নি — আবার চেষ্টা করুন।'
              : 'Unable to determine your location right now — please retry.'
          );
        }
      };

      try {
        watchRef.current = navigator.geolocation.watchPosition(
          handleSuccess,
          handleError,
          { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
        );
        window.setTimeout(() => stopWatch(), 20000);
      } catch {
        navigator.geolocation.getCurrentPosition(handleSuccess, handleError, {
          enableHighAccuracy: true,
          timeout: 12000,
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
    setToken(t);
    startCapture(t);
    return () => stopWatch();
  }, [startCapture, stopWatch]);

  const mapEmbedUrl = locked
    ? `https://maps.google.com/maps?q=${locked.lat.toFixed(5)},${locked.lng.toFixed(5)}&hl=${lang === 'bn' ? 'bn' : 'en'}&z=16&output=embed`
    : '';

  return (
    <section className="min-h-[75vh] bg-[#FFF8FB] px-4 py-10 flex items-center justify-center">
      <div className="w-full max-w-lg rounded-3xl border border-[#F1DCE6] bg-white shadow-xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-[#D70F64] font-extrabold text-xs uppercase tracking-wider">
            <Crosshair className="w-4 h-4" />
            <span>{lang === 'bn' ? 'STYLEORA লাইভ GPS' : 'STYLEORA Live GPS'}</span>
          </div>
          <Link
            href="/#delivery-map-section"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#475569] hover:text-[#D70F64]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'স্টোরে ফিরুন' : 'Back to store'}</span>
          </Link>
        </div>

        <div className="space-y-1">
          <h1 className="font-editorial text-2xl text-[#111827] leading-tight">
            {status === 'locked'
              ? lang === 'bn'
                ? 'আপনার লাইভ লোকেশন পাওয়া গেছে'
                : 'Your Live Location is Locked'
              : status === 'denied' || status === 'error'
              ? lang === 'bn'
                ? 'লোকেশন অ্যাক্সেস প্রয়োজন'
                : 'Location Access Needed'
              : lang === 'bn'
              ? 'আপনার আসল GPS লোকেশন নেওয়া হচ্ছে...'
              : 'Getting Your Live GPS Location...'}
          </h1>
          <p className="text-xs sm:text-sm text-[#475569]">
            {status === 'locating'
              ? lang === 'bn'
                ? 'অনুগ্রহ করে ব্রাউজারের লোকেশন পপআপে "Allow" ক্লিক করুন।'
                : 'Please tap "Allow" on the browser location prompt.'
              : status === 'locked'
              ? locked?.synced
                ? lang === 'bn'
                  ? 'আগের ট্যাবের ম্যাপে লোকেশনটি স্বয়ংক্রিয়ভাবে আপডেট হয়েছে।'
                  : 'Your location has been synced back to your previous tab automatically.'
                : lang === 'bn'
                ? 'আপনার ডেলিভারি ঠিকানা সেভ হয়েছে।'
                : 'Your delivery location has been saved.'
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
                  <span>{locked.synced ? (lang === 'bn' ? 'প্রিভিউ ম্যাপে সিঙ্ক সম্পন্ন' : 'Synced to preview tab') : (lang === 'bn' ? 'লোকেশন সেভ হয়েছে' : 'Location saved')}</span>
                </span>
                {typeof locked.accuracyMeters === 'number' ? (
                  <span className="font-mono text-[11px]">±{locked.accuracyMeters}m</span>
                ) : null}
              </div>
              <p className="text-base font-extrabold text-[#111827] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#D70F64] shrink-0" />
                <span>{locked.address}</span>
              </p>
              <p className="text-[11px] font-mono text-[#475569]">
                {locked.lat.toFixed(5)}, {locked.lng.toFixed(5)}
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

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => startCapture(token)}
                className="flex-1 h-11 rounded-xl border border-[#E2E8F0] bg-white hover:border-[#D70F64] text-[#111827] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'আবার রিফ্রেশ করুন' : 'Refresh GPS'}</span>
              </button>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${locked.lat},${locked.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 h-11 rounded-xl bg-[#D70F64] hover:bg-[#B80B54] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <span>{lang === 'bn' ? 'Google Maps-এ দেখুন' : 'Open in Google Maps'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        ) : null}

        {status === 'denied' || status === 'error' ? (
          <div className="space-y-3">
            <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-4 flex items-start gap-2.5 text-xs text-[#92400E]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => startCapture(token)}
              className="w-full h-11 rounded-xl bg-[#111827] hover:bg-[#D70F64] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Crosshair className="w-4 h-4 text-[#F9C823]" />
              <span>{lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry Live GPS'}</span>
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
