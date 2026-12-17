'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  Banner,
  CartItem,
  Category,
  Lang,
  NotificationItem,
  Product,
  ProductReview,
  ProductVariant,
  ProfileUser,
  ShippingZone,
  StoreSettings,
} from '@/types/fashion';
import type { GatewayCapability } from '@/lib/server/payments';
import { authFetch, clearAuthToken } from '@/lib/auth-client';
import { findNearestBangladeshLocation } from '@/lib/bangladesh';
import {
  classifyPositioningMechanism,
  normalizeIpGeoPayload,
  selectBestIpConsensus,
  shouldUpdateTrackedPosition,
  type NormalizedIpLocation,
  type PositioningMechanism,
} from '@/lib/gps-location';
import { LocationPickerModal } from '@/components/LocationPickerModal';

export interface SelectedDeliveryLocation {
  district: string;
  area: string;
  lat?: number;
  lng?: number;
  accuracyMeters?: number;
  detectedAddress?: string;
  nearestHub?: string;
  distanceKm?: number;
  autoDetected?: boolean;
  source?: 'gps' | 'ip' | 'map-pin' | 'search' | 'manual';
  positioningMethod?: PositioningMechanism;
  ispOrCarrier?: string;
  isApproximate?: boolean;
  insideBangladesh?: boolean;
}

export interface GpsStatusInfo {
  state: 'idle' | 'detecting' | 'active' | 'approximate' | 'denied' | 'unavailable';
  blockedReason?: 'iframe-policy' | 'browser-setting';
  message?: string;
}

interface StoreContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  deliveryLocation: SelectedDeliveryLocation;
  setDeliveryLocation: (loc: SelectedDeliveryLocation) => void;
  detectingLocation: boolean;
  canUseDeviceGps: boolean;
  gpsStatus: GpsStatusInfo;
  gpsTracking: boolean;
  lastGpsUpdatedAt: number | null;
  wifiSyncToken: string;
  wifiSyncWaiting: boolean;
  startWifiSyncSession: () => string;
  getWifiSyncUrl: () => string;
  copyWifiSyncUrl: () => Promise<boolean>;
  detectMyLocation: (
    silent?: boolean,
    preferredSignal?: 'gnss' | 'wifi' | 'cell'
  ) => Promise<SelectedDeliveryLocation | null>;
  detectLocationByIp: (options?: {
    blockedReason?: 'iframe-policy' | 'browser-setting';
    silent?: boolean;
    preferredSignal?: 'wifi' | 'cell';
  }) => Promise<SelectedDeliveryLocation | null>;
  toggleGpsTracking: () => Promise<boolean>;
  stopGpsTracking: () => void;
  pinMapLocation: (lat: number, lng: number) => Promise<SelectedDeliveryLocation | null>;
  searchDeliveryLocation: (
    query: string,
    districtHint?: string
  ) => Promise<SelectedDeliveryLocation | null>;
  selectPlaceLocation: (place: {
    district: string;
    area: string;
    lat: number;
    lng: number;
    label?: string;
  }) => SelectedDeliveryLocation;
  locationPickerOpen: boolean;
  openLocationPicker: () => void;
  closeLocationPicker: () => void;
  user: ProfileUser | null;
  setUser: (u: ProfileUser | null) => void;
  setAuthSession: (u: ProfileUser, token?: string | null) => void;
  refreshSession: (explicitToken?: string | null) => Promise<void>;
  signOut: () => Promise<void>;
  settings: StoreSettings | null;
  categories: Category[];
  banners: Banner[];
  shippingZones: ShippingZone[];
  paymentGateways: GatewayCapability[];
  featuredReviews: ProductReview[];
  adminBootstrapAvailable: boolean;
  sessionReady: boolean;
  storeReady: boolean;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (product: Product, variant: ProductVariant, quantity?: number) => void;
  updateCartQty: (variantId: number, quantity: number) => void;
  removeFromCart: (variantId: number) => void;
  clearCart: () => void;
  wishlistIds: number[];
  toggleWishlist: (productId: number) => Promise<void>;
  recentlyViewedIds: number[];
  markProductViewed: (productId: number) => void;
  notifications: NotificationItem[];
  toast: string | null;
  showToast: (msg: string) => void;
  refreshStoreConfig: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_STORAGE_KEY = 'styleora_bag_v1';
const WISHLIST_STORAGE_KEY = 'styleora_wishlist_v1';
const RECENT_STORAGE_KEY = 'styleora_recent_v1';
const LANG_STORAGE_KEY = 'styleora_lang_v1';
const LOCATION_STORAGE_KEY = 'styleora_location_v1';

function readPersistedLang(): Lang | null {
  if (typeof window === 'undefined') return null;
  try {
    const ls = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (ls === 'bn' || ls === 'en') return ls;
  } catch {
    // ignore storage restriction
  }
  try {
    const ss = window.sessionStorage.getItem(LANG_STORAGE_KEY);
    if (ss === 'bn' || ss === 'en') return ss;
  } catch {
    // ignore
  }
  try {
    const m = document.cookie.match(/(?:^|;\s*)styleora_lang=(bn|en)/);
    if (m && (m[1] === 'bn' || m[1] === 'en')) return m[1];
  } catch {
    // ignore
  }
  return null;
}

function writePersistedLang(next: Lang): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, next);
  } catch {
    // ignore
  }
  try {
    window.sessionStorage.setItem(LANG_STORAGE_KEY, next);
  } catch {
    // ignore
  }
  try {
    const isHttps = window.location.protocol === 'https:';
    document.cookie = isHttps
      ? `styleora_lang=${next}; Path=/; Max-Age=2592000; SameSite=None; Secure`
      : `styleora_lang=${next}; Path=/; Max-Age=2592000; SameSite=Lax`;
  } catch {
    // ignore
  }
}

function readBrowserConnectionHint(): { type?: string; effectiveType?: string } {
  if (typeof navigator === 'undefined') return {};
  const conn = (
    navigator as Navigator & {
      connection?: { type?: string; effectiveType?: string };
    }
  ).connection;
  return {
    type: typeof conn?.type === 'string' ? conn.type : undefined,
    effectiveType: typeof conn?.effectiveType === 'string' ? conn.effectiveType : undefined,
  };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('bn');
  const langExplicitlyChosenRef = React.useRef(false);
  const [deliveryLocation, setDeliveryLocationState] = useState<SelectedDeliveryLocation>({
    district: 'Dhaka',
    area: 'Banani',
  });
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [canUseDeviceGps, setCanUseDeviceGps] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<GpsStatusInfo>({ state: 'idle' });
  const [gpsTracking, setGpsTracking] = useState(false);
  const [lastGpsUpdatedAt, setLastGpsUpdatedAt] = useState<number | null>(null);
  const [wifiSyncToken, setWifiSyncToken] = useState('');
  const [wifiSyncWaiting, setWifiSyncWaiting] = useState(false);
  const watchIdRef = React.useRef<number | null>(null);
  const trackPollTimerRef = React.useRef<number | null>(null);
  const wifiSyncPollRef = React.useRef<number | null>(null);
  const trackSessionRef = React.useRef(0);
  const locationMutationSeqRef = React.useRef(0);
  const bgRefineWatchRef = React.useRef<number | null>(null);
  const bgRefineTimerRef = React.useRef<number | null>(null);
  const lastTrackedRef = React.useRef<{
    lat: number;
    lng: number;
    accuracyMeters?: number;
  } | null>(null);
  const [user, setUser] = useState<ProfileUser | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [shippingZones, setShippingZones] = useState<ShippingZone[]>([]);
  const [paymentGateways, setPaymentGateways] = useState<GatewayCapability[]>([]);
  const [featuredReviews, setFeaturedReviews] = useState<ProductReview[]>([]);
  const [adminBootstrapAvailable, setAdminBootstrapAvailable] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [storeReady, setStoreReady] = useState(false);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<number[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);

  const openLocationPicker = useCallback(() => setLocationPickerOpen(true), []);
  const closeLocationPicker = useCallback(() => setLocationPickerOpen(false), []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const setLang = useCallback(
    (next: Lang) => {
      langExplicitlyChosenRef.current = true;
      setLangState(next);
      if (typeof document !== 'undefined') {
        document.documentElement.lang = next;
      }
      writePersistedLang(next);
      showToast(next === 'en' ? 'Language switched to English' : 'ভাষা বাংলায় পরিবর্তন হয়েছে');
    },
    [showToast]
  );

  const setAuthSession = useCallback((nextUser: ProfileUser, token?: string | null) => {
    if (token) {
      import('@/lib/auth-client').then((m) => m.setAuthToken(token)).catch(() => {});
    }
    setUser(nextUser);
    setSessionReady(true);
    if (['super_admin', 'admin'].includes(nextUser.role)) {
      setAdminBootstrapAvailable(false);
    }
  }, []);

  const clearBackgroundRefine = useCallback(() => {
    if (
      bgRefineWatchRef.current !== null &&
      typeof navigator !== 'undefined' &&
      'geolocation' in navigator
    ) {
      navigator.geolocation.clearWatch(bgRefineWatchRef.current);
      bgRefineWatchRef.current = null;
    }
    if (bgRefineTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(bgRefineTimerRef.current);
      bgRefineTimerRef.current = null;
    }
  }, []);

  const setDeliveryLocation = useCallback((loc: SelectedDeliveryLocation) => {
    locationMutationSeqRef.current += 1;
    setDeliveryLocationState(loc);
    try {
      localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(loc));
    } catch {
      // ignore
    }
  }, []);

  const getBrowserCoords = useCallback(
    (highAccuracy: boolean, timeoutMs: number, maxAgeMs: number) =>
      new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: highAccuracy,
          timeout: timeoutMs,
          maximumAge: maxAgeMs,
        });
      }),
    []
  );

  /**
   * Uses watchPosition when available so devices that initially return a coarse cached/cell
   * reading (~1km off) have a short refinement window to lock onto true GNSS/GPS (<=65m).
   */
  const sampleBestBrowserCoords = useCallback(
    ({
      highAccuracy = true,
      maxWaitMs = 8000,
      desiredAccuracyMeters = 65,
      refineWindowMs = 2400,
    }: {
      highAccuracy?: boolean;
      maxWaitMs?: number;
      desiredAccuracyMeters?: number;
      refineWindowMs?: number;
    } = {}): Promise<GeolocationPosition> =>
      new Promise((resolve, reject) => {
        if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
          reject(new Error('Geolocation unsupported'));
          return;
        }
        if (typeof navigator.geolocation.watchPosition !== 'function') {
          getBrowserCoords(highAccuracy, maxWaitMs, 0).then(resolve, reject);
          return;
        }

        let settled = false;
        let bestPos: GeolocationPosition | null = null;
        let bestAcc = Number.POSITIVE_INFINITY;
        let watchId: number | null = null;
        let maxTimer: number | null = null;
        let refineTimer: number | null = null;

        const finish = (pos?: GeolocationPosition, err?: unknown) => {
          if (settled) return;
          settled = true;
          if (watchId !== null) {
            try {
              navigator.geolocation.clearWatch(watchId);
            } catch {
              // ignore
            }
          }
          if (maxTimer !== null) window.clearTimeout(maxTimer);
          if (refineTimer !== null) window.clearTimeout(refineTimer);
          if (pos) resolve(pos);
          else reject(err);
        };

        watchId = navigator.geolocation.watchPosition(
          (pos) => {
            const acc = Number.isFinite(pos.coords.accuracy)
              ? pos.coords.accuracy
              : Number.POSITIVE_INFINITY;
            if (!bestPos || acc <= bestAcc) {
              bestPos = pos;
              bestAcc = acc;
            }
            if (acc <= desiredAccuracyMeters) {
              finish(bestPos);
              return;
            }
            if (refineTimer === null) {
              refineTimer = window.setTimeout(() => {
                if (bestPos) finish(bestPos);
              }, refineWindowMs);
            }
          },
          (err) => {
            if (bestPos) {
              finish(bestPos);
              return;
            }
            finish(undefined, err);
          },
          {
            enableHighAccuracy: highAccuracy,
            maximumAge: 0,
            timeout: maxWaitMs,
          }
        );

        maxTimer = window.setTimeout(() => {
          if (bestPos) finish(bestPos);
          else finish(undefined, { code: 3, message: 'Geolocation timeout' });
        }, maxWaitMs);
      }),
    [getBrowserCoords]
  );

  const pinMapLocation = useCallback(
    async (lat: number, lng: number): Promise<SelectedDeliveryLocation | null> => {
      setDetectingLocation(true);
      try {
        const res = await fetch('/api/location/detect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat, lng }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.location) {
          throw new Error(data?.error || 'Map pin lookup failed');
        }
        const loc: SelectedDeliveryLocation = {
          district: data.location.district || 'Dhaka',
          area: data.location.area || 'Banani',
          lat: typeof data.location.lat === 'number' ? data.location.lat : lat,
          lng: typeof data.location.lng === 'number' ? data.location.lng : lng,
          detectedAddress: data.location.formattedAddress || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
          nearestHub: data.location.nearestHub?.area || undefined,
          distanceKm:
            typeof data.location.distanceToHubKm === 'number'
              ? data.location.distanceToHubKm
              : undefined,
          autoDetected: false,
          source: 'map-pin',
          positioningMethod: 'map-pin',
          insideBangladesh: data.location.insideBangladesh !== false,
        };
        setDeliveryLocation(loc);
        setGpsStatus({ state: 'active' });
        showToast(
          lang === 'bn'
            ? `ম্যাপে পিন সেট হয়েছে: ${loc.detectedAddress || `${loc.area}, ${loc.district}`}`
            : `Pinned on map: ${loc.detectedAddress || `${loc.area}, ${loc.district}`}`
        );
        return loc;
      } catch {
        showToast(
          lang === 'bn'
            ? 'ম্যাপের পিন ঠিকানা পাওয়া যায়নি, আবার চেষ্টা করুন'
            : 'Could not resolve pinned map location'
        );
        return null;
      } finally {
        setDetectingLocation(false);
      }
    },
    [lang, setDeliveryLocation, showToast]
  );

  const resolveAndApplyGpsCoords = useCallback(
    async (
      lat: number,
      lng: number,
      accuracyMeters?: number,
      silent = false,
      preferredSignal?: 'gnss' | 'wifi' | 'cell'
    ): Promise<SelectedDeliveryLocation | null> => {
      const veryCoarse = typeof accuracyMeters === 'number' && accuracyMeters > 3000;
      const isCoarseAccuracy = typeof accuracyMeters === 'number' && accuracyMeters > 250;
      const precision: 'gps' | 'coarse' | 'ip' = veryCoarse
        ? 'ip'
        : isCoarseAccuracy
        ? 'coarse'
        : 'gps';
      const conn = readBrowserConnectionHint();

      const res = await fetch('/api/location/detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat, lng, precision }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.location) {
        throw new Error(data?.error || 'Location lookup failed');
      }

      const insideBD = data.location.insideBangladesh !== false;
      const isApproximate = isCoarseAccuracy || Boolean(data.location.isApproximate);
      const positioningMethod = classifyPositioningMechanism({
        rawSource: 'gps',
        accuracyMeters,
        connectionType: conn.type,
        effectiveType: conn.effectiveType,
        preferredSignal,
      });

      const loc: SelectedDeliveryLocation = {
        district: data.location.district || 'Dhaka',
        area: data.location.area || 'Banani',
        lat: typeof data.location.lat === 'number' ? data.location.lat : lat,
        lng: typeof data.location.lng === 'number' ? data.location.lng : lng,
        accuracyMeters,
        detectedAddress: data.location.formattedAddress || undefined,
        nearestHub: data.location.nearestHub?.area || data.location.nearestHubArea || undefined,
        distanceKm:
          typeof data.location.distanceToHubKm === 'number'
            ? data.location.distanceToHubKm
            : typeof data.location.distanceKm === 'number'
            ? data.location.distanceKm
            : undefined,
        autoDetected: true,
        source: 'gps',
        positioningMethod,
        isApproximate,
        insideBangladesh: insideBD,
      };

      lastTrackedRef.current = {
        lat: typeof loc.lat === 'number' ? loc.lat : lat,
        lng: typeof loc.lng === 'number' ? loc.lng : lng,
        accuracyMeters,
      };
      setLastGpsUpdatedAt(Date.now());
      setDeliveryLocation(loc);

      if (!insideBD) {
        setGpsStatus({
          state: 'active',
          message:
            lang === 'bn'
              ? `GPS অবস্থান পাওয়া গেছে (${loc.detectedAddress}) · ডেলিভারির জন্য বাংলাদেশের এলাকা বেছে নিন`
              : `Live GPS locked (${loc.detectedAddress}) · Choose a Bangladesh area for courier delivery`,
        });
      } else if (isApproximate) {
        setGpsStatus({
          state: 'approximate',
          message:
            lang === 'bn'
              ? `ডিভাইস থেকে পাওয়া অবস্থান আনুমানিক (±${accuracyMeters ?? '300+'}m) — নিখুঁত বাসার ঠিকানার জন্য এলাকা লিখে খুঁজুন, পিন ম্যাপে ক্লিক করুন অথবা মোবাইলে GPS সিঙ্ক করুন`
              : `Device signal is approximate (±${accuracyMeters ?? '300+'}m) — search your home, tap Pin Map, or sync GPS from your phone`,
        });
      } else {
        setGpsStatus({ state: 'active' });
      }

      if (!silent) {
        if (!insideBD) {
          showToast(
            lang === 'bn'
              ? `লোকেশন পাওয়া গেছে (${loc.detectedAddress})`
              : `Location locked (${loc.detectedAddress})`
          );
        } else if (isApproximate) {
          showToast(
            lang === 'bn'
              ? `আনুমানিক এলাকা: ${loc.area}, ${loc.district} (±${accuracyMeters}m) — চাইলে সঠিক বাসা সার্চ করুন`
              : `Approximate area: ${loc.area}, ${loc.district} (±${accuracyMeters}m) — refine street if needed`
          );
        } else {
          const methodPrefix =
            positioningMethod === 'wifi'
              ? lang === 'bn'
                ? 'Wi-Fi পজিশনিং'
                : 'Wi-Fi positioning'
              : positioningMethod === 'cell'
              ? lang === 'bn'
                ? 'Cell Tower নেটওয়ার্ক'
                : 'Cell tower location'
              : lang === 'bn'
              ? 'GPS / GNSS লোকেশন'
              : 'Exact GPS / GNSS location';
          showToast(
            lang === 'bn'
              ? `${methodPrefix}: ${loc.area}, ${loc.district}`
              : `${methodPrefix}: ${loc.area}, ${loc.district}`
          );
        }
      }
      return loc;
    },
    [lang, setDeliveryLocation, showToast]
  );

  const detectLocationByIp = useCallback(
    async (options?: {
      blockedReason?: 'iframe-policy' | 'browser-setting';
      silent?: boolean;
      preferredSignal?: 'wifi' | 'cell';
    }): Promise<SelectedDeliveryLocation | null> => {
      const blockedReason = options?.blockedReason;
      const silent = Boolean(options?.silent);
      const preferredSignal = options?.preferredSignal;
      const conn = readBrowserConnectionHint();
      setDetectingLocation(true);
      setGpsStatus({ state: 'detecting' });
      try {
        const clientProviders: Array<{ url: string; name: string }> = [
          { url: 'https://ipinfo.io/json', name: 'ipinfo' },
          { url: 'https://ipwho.is/', name: 'ipwho' },
          { url: 'https://get.geojs.io/v1/ip/geo.json', name: 'geojs' },
          { url: 'https://ipapi.co/json/', name: 'ipapi' },
          { url: 'https://freeipapi.com/api/json', name: 'freeipapi' },
        ];

        // Query multi-node client IP/ISP providers AND server-side multi-node + proxy-header ensemble in parallel
        const [clientSettled, serverSettled] = await Promise.all([
          Promise.allSettled(
            clientProviders.map(async ({ url, name }) => {
              const res = await fetch(url, { signal: AbortSignal.timeout(3200) });
              if (!res.ok) return null;
              const raw = (await res.json()) as Record<string, unknown>;
              return normalizeIpGeoPayload(raw, name);
            })
          ),
          fetch('/api/location/detect', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mode: 'ip-fallback' }),
            signal: AbortSignal.timeout(4500),
          })
            .then((r) => r.json().catch(() => null))
            .catch(() => null),
        ]);

        const clientCandidates: NormalizedIpLocation[] = [];
        for (const item of clientSettled) {
          if (item.status === 'fulfilled' && item.value) {
            clientCandidates.push(item.value);
          }
        }

        const consensus = selectBestIpConsensus(clientCandidates);
        const serverLoc = serverSettled?.ok && serverSettled?.location ? serverSettled.location : null;
        const serverMeta = serverSettled?.meta as
          | { consensusCount?: number; isp?: string; postal?: string }
          | undefined;

        if (consensus) {
          const res = await fetch('/api/location/detect', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              lat: consensus.lat,
              lng: consensus.lng,
              precision: 'ip',
              cityHint: consensus.city || consensus.region,
              districtHint: consensus.district,
              postalHint: consensus.postal,
              ispHint: consensus.isp,
              countryHint: consensus.countryName,
            }),
          });
          const data = await res.json().catch(() => null);
          if (res.ok && data?.location) {
            const ispLabel = consensus.isp || serverMeta?.isp;
            const positioningMethod = classifyPositioningMechanism({
              rawSource: 'ip',
              connectionType: conn.type,
              effectiveType: conn.effectiveType,
              isp: ispLabel,
              preferredSignal,
            });
            const loc: SelectedDeliveryLocation = {
              district: data.location.district || 'Dhaka',
              area: data.location.area || 'Banani',
              lat: typeof data.location.lat === 'number' ? data.location.lat : consensus.lat,
              lng: typeof data.location.lng === 'number' ? data.location.lng : consensus.lng,
              detectedAddress:
                data.location.formattedAddress ||
                [consensus.district, consensus.city, consensus.countryName]
                  .filter(Boolean)
                  .join(', ') ||
                undefined,
              nearestHub: data.location.nearestHub?.area || undefined,
              distanceKm:
                typeof data.location.distanceToHubKm === 'number'
                  ? data.location.distanceToHubKm
                  : undefined,
              autoDetected: true,
              source: 'ip',
              positioningMethod,
              ispOrCarrier: ispLabel,
              isApproximate: true,
              insideBangladesh: data.location.insideBangladesh !== false,
            };
            const areaDisplay =
              loc.insideBangladesh === false
                ? loc.detectedAddress || `${loc.lat?.toFixed(2)}, ${loc.lng?.toFixed(2)}`
                : `${loc.area}, ${loc.district}`;
            const signalText =
              positioningMethod === 'cell'
                ? lang === 'bn'
                  ? 'Cell Tower (মোবাইল নেটওয়ার্ক)'
                  : 'Cell Tower / Carrier network'
                : clientCandidates.length > 1
                ? lang === 'bn'
                  ? `${clientCandidates.length}-নোড Wi-Fi/ISP নেটওয়ার্ক`
                  : `${clientCandidates.length}-node Wi-Fi/ISP ensemble`
                : lang === 'bn'
                ? 'Wi-Fi/ISP নেটওয়ার্ক'
                : 'Wi-Fi/ISP network';

            const approxMsg =
              blockedReason === 'iframe-policy'
                ? lang === 'bn'
                  ? `ফ্রেমে সরাসরি GPS বন্ধ থাকায় ${signalText}${ispLabel ? ` (${ispLabel})` : ''} অনুযায়ী শুধু আনুমানিক এলাকা (${areaDisplay}) দেখাচ্ছে — আপনার বাসার আসল রাস্তা পেতে নিচের "ফুল ট্যাবে আসল GPS নিন" বাটনে ক্লিক করুন অথবা এলাকার নাম লিখুন।`
                  : `Showing ISP network estimate (${areaDisplay}) because direct GPS is blocked in this embedded frame — click "Exact Street (Full Tab GPS)" or search your street (e.g. Sad Musa).`
                : lang === 'bn'
                ? `${signalText} অনুযায়ী আনুমানিক শহর (${areaDisplay}) — আপনার বাসার আসল ঠিকানার জন্য এলাকা সার্চ বা Pin Map-এ পিন দিন`
                : `Approximate ${signalText} (${areaDisplay}) — search your street or use Pin Map for exact doorstep`;

            setDeliveryLocation(loc);
            setLastGpsUpdatedAt(Date.now());
            setGpsStatus({
              state: 'approximate',
              blockedReason,
              message: approxMsg,
            });
            if (!silent) {
              showToast(
                lang === 'bn'
                  ? `নেটওয়ার্ক আনুমানিক এলাকা: ${areaDisplay} — নিখুঁত ঠিকানার জন্য GPS সিঙ্ক বা এলাকা সার্চ করুন`
                  : `Network estimate: ${areaDisplay} — search street or open full-tab GPS`
              );
            }
            return loc;
          }
        }

        if (serverLoc) {
          const d = serverLoc;
          const serverIsp = serverMeta?.isp;
          const positioningMethod = classifyPositioningMechanism({
            rawSource: 'ip',
            connectionType: conn.type,
            effectiveType: conn.effectiveType,
            isp: serverIsp,
            preferredSignal,
          });
          const loc: SelectedDeliveryLocation = {
            district: d.district || 'Dhaka',
            area: d.area || 'Dhaka City',
            lat: d.lat,
            lng: d.lng,
            detectedAddress: d.formattedAddress || undefined,
            nearestHub: d.nearestHub?.area || undefined,
            distanceKm: typeof d.distanceToHubKm === 'number' ? d.distanceToHubKm : undefined,
            autoDetected: true,
            source: 'ip',
            positioningMethod,
            ispOrCarrier: serverIsp,
            isApproximate: true,
            insideBangladesh: d.insideBangladesh !== false,
          };
          const areaDisplay =
            loc.insideBangladesh === false
              ? loc.detectedAddress || `${loc.lat?.toFixed(2)}, ${loc.lng?.toFixed(2)}`
              : `${loc.area}, ${loc.district}`;
          setDeliveryLocation(loc);
          setLastGpsUpdatedAt(Date.now());
          setGpsStatus({
            state: 'approximate',
            blockedReason,
            message:
              blockedReason === 'iframe-policy'
                ? lang === 'bn'
                  ? `সার্ভার নেটওয়ার্ক লোকেশন (${areaDisplay}) — নিখুঁত Wi-Fi/GPS পেতে "Sync Wi-Fi / GPS" ব্যবহার করুন বা এলাকা সার্চ করুন`
                  : `Located via server network (${areaDisplay}) — click "Sync Wi-Fi / GPS" or search your street`
                : lang === 'bn'
                ? `ইন্টারনেট/ISP থেকে এলাকা পাওয়া গেছে (${areaDisplay}) — সঠিক রাস্তা সার্চ বা Pin Map-এ পিন দিন`
                : `Located via network (${areaDisplay}) — search or switch to Pin Map for exact street`,
          });
          if (!silent) {
            showToast(
              lang === 'bn'
                ? `লোকেশন পাওয়া গেছে: ${areaDisplay}`
                : `Located near ${areaDisplay}`
            );
          }
          return loc;
        }

        const errMsg =
          blockedReason === 'iframe-policy'
            ? lang === 'bn'
              ? 'এম্বেড ফ্রেমে সরাসরি Wi-Fi/GPS বন্ধ — "Sync Wi-Fi / GPS" বাটনে ক্লিক করুন অথবা এলাকা সার্চ করুন'
              : 'Direct Wi-Fi/GPS is blocked inside embedded frames — click "Sync Wi-Fi / GPS" or search your area below'
            : lang === 'bn'
            ? 'লাইভ GPS/নেটওয়ার্ক লোকেশন পাওয়া যায়নি — নিচে এলাকা সার্চ করুন বা Pin Map-এ পিন করুন'
            : 'Live GPS/network location unavailable — search your area or use Pin Map below';
        setGpsStatus({
          state: blockedReason ? 'denied' : 'unavailable',
          blockedReason,
          message: errMsg,
        });
        if (!silent) showToast(errMsg);
        return null;
      } catch {
        const errMsg =
          lang === 'bn'
            ? 'লোকেশন পাওয়া যায়নি — এলাকা সার্চ করুন বা Pin Map-এ পিন করুন'
            : 'Could not detect location — search your area or use Pin Map';
        setGpsStatus({
          state: blockedReason ? 'denied' : 'unavailable',
          blockedReason,
          message: errMsg,
        });
        if (!silent) showToast(errMsg);
        return null;
      } finally {
        setDetectingLocation(false);
      }
    },
    [lang, setDeliveryLocation, showToast]
  );

  const detectMyLocation = useCallback(
    async (
      silent = false,
      preferredSignal?: 'gnss' | 'wifi' | 'cell'
    ): Promise<SelectedDeliveryLocation | null> => {
      clearBackgroundRefine();
      const attemptSeq = ++locationMutationSeqRef.current;
      setDetectingLocation(true);
      setGpsStatus({ state: 'detecting' });
      try {
        if (preferredSignal === 'cell') {
          return await detectLocationByIp({ preferredSignal: 'cell', silent });
        }

        let lat: number | null = null;
        let lng: number | null = null;
        let accuracyMeters: number | undefined;
        let blockedOrDenied = false;
        let blockedByPolicy = false;

        if (typeof window !== 'undefined' && 'geolocation' in navigator) {
          const recordDenial = (err: unknown) => {
            const errObj = err as { code?: number; message?: string } | null;
            const errMsg = (errObj?.message || '').toLowerCase();
            if (errObj?.code === 1) {
              blockedOrDenied = true;
              const inFrame = typeof window !== 'undefined' && window.self !== window.top;
              blockedByPolicy =
                inFrame &&
                (errMsg.includes('permissions policy') ||
                  errMsg.includes('disabled in this document') ||
                  inFrame);
            }
          };

          try {
            if (preferredSignal === 'wifi') {
              const pos = await sampleBestBrowserCoords({
                highAccuracy: false,
                maxWaitMs: 4500,
                desiredAccuracyMeters: 100,
                refineWindowMs: 1200,
              });
              lat = pos.coords.latitude;
              lng = pos.coords.longitude;
              accuracyMeters = Number.isFinite(pos.coords.accuracy)
                ? Math.round(pos.coords.accuracy)
                : undefined;
            } else {
              try {
                const pos = await sampleBestBrowserCoords({
                  highAccuracy: true,
                  maxWaitMs: silent ? 6000 : 9000,
                  desiredAccuracyMeters: 65,
                  refineWindowMs: 2500,
                });
                lat = pos.coords.latitude;
                lng = pos.coords.longitude;
                accuracyMeters = Number.isFinite(pos.coords.accuracy)
                  ? Math.round(pos.coords.accuracy)
                  : undefined;
              } catch (gnssErr) {
                recordDenial(gnssErr);
                if (!blockedOrDenied && preferredSignal !== 'gnss') {
                  const pos = await sampleBestBrowserCoords({
                    highAccuracy: false,
                    maxWaitMs: 4000,
                    desiredAccuracyMeters: 120,
                    refineWindowMs: 1000,
                  });
                  lat = pos.coords.latitude;
                  lng = pos.coords.longitude;
                  accuracyMeters = Number.isFinite(pos.coords.accuracy)
                    ? Math.round(pos.coords.accuracy)
                    : undefined;
                }
              }
            }
          } catch (aggErr) {
            recordDenial(aggErr);
          }
        }

        if (lat === null || lng === null) {
          if (blockedByPolicy) {
            try {
              const rawCache = localStorage.getItem('styleora_exact_gps_cache');
              if (rawCache) {
                const cached = JSON.parse(rawCache) as {
                  lat?: number;
                  lng?: number;
                  accuracyMeters?: number;
                  ts?: number;
                };
                if (
                  typeof cached.lat === 'number' &&
                  typeof cached.lng === 'number' &&
                  typeof cached.accuracyMeters === 'number' &&
                  cached.accuracyMeters <= 250 &&
                  typeof cached.ts === 'number' &&
                  Date.now() - cached.ts < 30 * 60 * 1000
                ) {
                  return await resolveAndApplyGpsCoords(
                    cached.lat,
                    cached.lng,
                    cached.accuracyMeters,
                    silent,
                    preferredSignal
                  );
                }
              }
            } catch {
              // ignore cache parse errors
            }
          }

          const blockedReason = blockedByPolicy
            ? ('iframe-policy' as const)
            : blockedOrDenied
            ? ('browser-setting' as const)
            : undefined;

          return await detectLocationByIp({
            blockedReason,
            silent,
            preferredSignal: preferredSignal === 'wifi' ? 'wifi' : undefined,
          });
        }

        const resolved = await resolveAndApplyGpsCoords(
          lat,
          lng,
          accuracyMeters,
          silent,
          preferredSignal
        );

        if (typeof accuracyMeters === 'number' && accuracyMeters <= 250) {
          try {
            localStorage.setItem(
              'styleora_exact_gps_cache',
              JSON.stringify({ lat, lng, accuracyMeters, ts: Date.now() })
            );
          } catch {
            // ignore storage quota errors
          }
        } else if (
          typeof window !== 'undefined' &&
          'geolocation' in navigator &&
          typeof navigator.geolocation.watchPosition === 'function'
        ) {
          // If the device returned an initial coarse tower/Wi-Fi fix (> 250m), keep listening
          // briefly for a real GNSS/satellite lock and snap to the doorstep once it arrives.
          const postResolveSeq = locationMutationSeqRef.current;
          const refineId = navigator.geolocation.watchPosition(
            (betterPos) => {
              if (locationMutationSeqRef.current !== postResolveSeq && locationMutationSeqRef.current !== attemptSeq) {
                clearBackgroundRefine();
                return;
              }
              const bAcc = Number.isFinite(betterPos.coords.accuracy)
                ? Math.round(betterPos.coords.accuracy)
                : undefined;
              if (bAcc !== undefined && (accuracyMeters === undefined || bAcc < accuracyMeters * 0.6) && bAcc <= 150) {
                clearBackgroundRefine();
                void resolveAndApplyGpsCoords(
                  betterPos.coords.latitude,
                  betterPos.coords.longitude,
                  bAcc,
                  false,
                  'gnss'
                );
                try {
                  localStorage.setItem(
                    'styleora_exact_gps_cache',
                    JSON.stringify({
                      lat: betterPos.coords.latitude,
                      lng: betterPos.coords.longitude,
                      accuracyMeters: bAcc,
                      ts: Date.now(),
                    })
                  );
                } catch {
                  // ignore
                }
              }
            },
            () => clearBackgroundRefine(),
            { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
          );
          bgRefineWatchRef.current = refineId;
          bgRefineTimerRef.current = window.setTimeout(() => clearBackgroundRefine(), 10000);
        }

        return resolved;
      } catch {
        return await detectLocationByIp({
          silent,
          preferredSignal: preferredSignal === 'cell' || preferredSignal === 'wifi' ? preferredSignal : undefined,
        });
      } finally {
        setDetectingLocation(false);
      }
    },
    [clearBackgroundRefine, detectLocationByIp, resolveAndApplyGpsCoords, sampleBestBrowserCoords]
  );

  const stopGpsTracking = useCallback(() => {
    trackSessionRef.current += 1;
    if (
      watchIdRef.current !== null &&
      typeof navigator !== 'undefined' &&
      'geolocation' in navigator
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (trackPollTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearInterval(trackPollTimerRef.current);
      trackPollTimerRef.current = null;
    }
    setGpsTracking(false);
  }, []);

  const toggleGpsTracking = useCallback(async (): Promise<boolean> => {
    if (watchIdRef.current !== null || trackPollTimerRef.current !== null) {
      stopGpsTracking();
      showToast(lang === 'bn' ? 'লাইভ GPS ট্র্যাকিং বন্ধ হয়েছে' : 'Live GPS tracking paused');
      return false;
    }

    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      await detectLocationByIp({ silent: false });
      return false;
    }

    trackSessionRef.current += 1;
    const sessionId = trackSessionRef.current;

    setDetectingLocation(true);
    setGpsStatus({ state: 'detecting' });
    setGpsTracking(true);

    return new Promise<boolean>((resolve) => {
      let settled = false;
      let pollInFlight = false;

      const finishInitialWait = (success: boolean) => {
        if (!settled) {
          settled = true;
          setDetectingLocation(false);
          resolve(success);
        }
      };

      const handleFix = (pos: GeolocationPosition) => {
        if (sessionId !== trackSessionRef.current) return;
        const nextLat = pos.coords.latitude;
        const nextLng = pos.coords.longitude;
        const nextAcc = Number.isFinite(pos.coords.accuracy)
          ? Math.round(pos.coords.accuracy)
          : undefined;

        finishInitialWait(true);

        if (shouldUpdateTrackedPosition(lastTrackedRef.current, nextLat, nextLng, nextAcc, 20)) {
          void resolveAndApplyGpsCoords(nextLat, nextLng, nextAcc, true);
        } else {
          setLastGpsUpdatedAt(Date.now());
          setGpsStatus((prev) =>
            prev.state === 'detecting' || prev.state === 'idle' ? { state: 'active' } : prev
          );
        }
      };

      const handleGeoError = (
        err: GeolocationPositionError | { code?: number; message?: string }
      ) => {
        if (sessionId !== trackSessionRef.current) return;
        const isDenied = err?.code === 1;
        const errMsg = (err?.message || '').toLowerCase();
        const isIframePolicy =
          isDenied &&
          (errMsg.includes('permissions policy') ||
            errMsg.includes('disabled in this document') ||
            (typeof window !== 'undefined' && window.self !== window.top));

        if (isDenied) {
          stopGpsTracking();
          setDetectingLocation(false);
          if (!settled) {
            settled = true;
            void detectLocationByIp({
              blockedReason: isIframePolicy ? 'iframe-policy' : 'browser-setting',
              silent: false,
            });
            resolve(false);
          }
          return;
        }

        // Transient POSITION_UNAVAILABLE (2) or TIMEOUT (3): keep live watch + polling active
        if (!settled) {
          getBrowserCoords(false, 4000, 5000)
            .then(handleFix)
            .catch(() => {
              if (sessionId !== trackSessionRef.current) return;
              setDetectingLocation(false);
              finishInitialWait(true);
            });
        }
      };

      const watchId = navigator.geolocation.watchPosition(handleFix, handleGeoError, {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 15000,
      });

      watchIdRef.current = watchId;

      const pollOnce = () => {
        if (sessionId !== trackSessionRef.current || pollInFlight) return;
        pollInFlight = true;
        getBrowserCoords(true, 4000, 0)
          .then(handleFix)
          .catch((err) => {
            if (sessionId !== trackSessionRef.current) return;
            if ((err as { code?: number })?.code === 1) {
              handleGeoError(err as { code?: number; message?: string });
              return;
            }
            return getBrowserCoords(false, 3500, 0)
              .then(handleFix)
              .catch(() => {});
          })
          .finally(() => {
            pollInFlight = false;
          });
      };

      // Immediate probe plus 2s interval guarantees live updates even when watchPosition events stall
      pollOnce();
      trackPollTimerRef.current = window.setInterval(pollOnce, 2000);

      showToast(
        lang === 'bn'
          ? 'লাইভ GPS ট্র্যাকিং চালু হয়েছে — আপনার মুভমেন্ট অনুযায়ী ম্যাপ আপডেট হবে'
          : 'Live GPS tracking started — Google Maps updates as you move'
      );
    });
  }, [
    detectLocationByIp,
    getBrowserCoords,
    lang,
    resolveAndApplyGpsCoords,
    showToast,
    stopGpsTracking,
  ]);

  const startWifiSyncSession = useCallback((): string => {
    const token =
      wifiSyncToken ||
      `swifi_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    if (!wifiSyncToken) {
      setWifiSyncToken(token);
    }
    if (typeof window === 'undefined') return token;

    if (wifiSyncPollRef.current !== null) {
      window.clearInterval(wifiSyncPollRef.current);
      wifiSyncPollRef.current = null;
    }

    setWifiSyncWaiting(true);
    let stopped = false;
    let channel: BroadcastChannel | null = null;
    const startedAt = Date.now();

    const cleanup = () => {
      stopped = true;
      setWifiSyncWaiting(false);
      if (wifiSyncPollRef.current !== null) {
        window.clearInterval(wifiSyncPollRef.current);
        wifiSyncPollRef.current = null;
      }
      if (channel) {
        try {
          channel.close();
        } catch {
          // ignore
        }
        channel = null;
      }
    };

    const applySyncedCoords = (lat: number, lng: number, accuracyMeters?: number) => {
      if (stopped) return;
      cleanup();
      void resolveAndApplyGpsCoords(lat, lng, accuracyMeters, false);
    };

    if ('BroadcastChannel' in window) {
      try {
        channel = new BroadcastChannel('styleora-location-sync');
        channel.onmessage = (ev) => {
          const msg = ev.data as {
            token?: string;
            lat?: number;
            lng?: number;
            accuracyMeters?: number;
          } | null;
          if (msg && msg.token === token && typeof msg.lat === 'number' && typeof msg.lng === 'number') {
            applySyncedCoords(msg.lat, msg.lng, msg.accuracyMeters);
          }
        };
      } catch {
        // Partitioned storage or unsupported
      }
    }

    wifiSyncPollRef.current = window.setInterval(async () => {
      if (stopped) return;
      if (Date.now() - startedAt > 90000) {
        cleanup();
        return;
      }
      try {
        const res = await fetch(`/api/location/sync?token=${encodeURIComponent(token)}`);
        const data = await res.json().catch(() => null);
        if (
          data?.ok &&
          data.pending === false &&
          data.sync &&
          typeof data.sync.lat === 'number' &&
          typeof data.sync.lng === 'number'
        ) {
          applySyncedCoords(data.sync.lat, data.sync.lng, data.sync.accuracyMeters);
        }
      } catch {
        // retry on next tick
      }
    }, 1500);

    return token;
  }, [resolveAndApplyGpsCoords, wifiSyncToken]);

  const getWifiSyncUrl = useCallback(() => {
    const token =
      wifiSyncToken ||
      `swifi_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    if (typeof window === 'undefined') {
      return `/?wifiSync=${encodeURIComponent(token)}#delivery-map-section`;
    }
    return `${window.location.origin}${window.location.pathname}?wifiSync=${encodeURIComponent(
      token
    )}#delivery-map-section`;
  }, [wifiSyncToken]);

  const copyWifiSyncUrl = useCallback(async (): Promise<boolean> => {
    startWifiSyncSession();
    const url = getWifiSyncUrl();
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        showToast(
          lang === 'bn'
            ? 'GPS সিঙ্ক লিংক কপি হয়েছে! ফোনের ব্রাউজারে ওপেন করে লোকেশন Allow করুন'
            : 'GPS sync link copied! Open it on your phone browser and allow Location'
        );
        return true;
      }
    } catch {
      // Clipboard API may be restricted in some embedded contexts
    }
    showToast(
      lang === 'bn'
        ? 'লিংক কপি করা যায়নি — "ফুল ট্যাবে আসল GPS নিন" বাটনে ক্লিক করুন'
        : 'Clipboard restricted — click "Exact Street (GPS)" to open a new tab'
    );
    return false;
  }, [getWifiSyncUrl, lang, showToast, startWifiSyncSession]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!wifiSyncToken) {
      setWifiSyncToken(`swifi_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`);
    }

    const params = new URLSearchParams(window.location.search);
    const incomingToken = params.get('wifiSync');
    if (incomingToken && /^[a-zA-Z0-9_-]{8,48}$/.test(incomingToken) && 'geolocation' in navigator) {
      params.delete('wifiSync');
      const cleanQuery = params.toString();
      const nextUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);

      setGpsStatus({
        state: 'detecting',
        message:
          lang === 'bn'
            ? 'আসল GPS সিগন্যাল নেওয়া হচ্ছে — অনুগ্রহ করে ব্রাউজারের লোকেশন Allow দিন...'
            : 'Acquiring live GPS signal — please click Allow on the browser location prompt...',
      });

      const pushSync = async (pos: GeolocationPosition) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const accuracyMeters = Number.isFinite(pos.coords.accuracy)
          ? Math.round(pos.coords.accuracy)
          : undefined;

        await fetch('/api/location/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: incomingToken,
            lat,
            lng,
            accuracyMeters,
            method: 'tab-wifi-gps',
          }),
        }).catch(() => {});

        if (typeof accuracyMeters === 'number' && accuracyMeters <= 250) {
          try {
            localStorage.setItem(
              'styleora_exact_gps_cache',
              JSON.stringify({ lat, lng, accuracyMeters, ts: Date.now() })
            );
          } catch {
            // ignore
          }
        }
        if ('BroadcastChannel' in window) {
          try {
            const ch = new BroadcastChannel('styleora-location-sync');
            ch.postMessage({ token: incomingToken, lat, lng, accuracyMeters });
            ch.close();
          } catch {
            // ignore
          }
        }
        await resolveAndApplyGpsCoords(lat, lng, accuracyMeters, false);
        showToast(
          lang === 'bn'
            ? 'আসল GPS লোকেশন সফলভাবে মূল প্রিভিউ ম্যাপে সিঙ্ক হয়েছে!'
            : 'Exact GPS location synced back to your main tab!'
        );
      };

      void sampleBestBrowserCoords({
        highAccuracy: true,
        maxWaitMs: 11000,
        desiredAccuracyMeters: 60,
        refineWindowMs: 3000,
      })
        .catch(() =>
          sampleBestBrowserCoords({
            highAccuracy: false,
            maxWaitMs: 5000,
            desiredAccuracyMeters: 150,
            refineWindowMs: 1200,
          })
        )
        .then(pushSync)
        .catch((err) => {
          const isDenied = (err as { code?: number })?.code === 1;
          setGpsStatus({
            state: isDenied ? 'denied' : 'unavailable',
            blockedReason: isDenied ? 'browser-setting' : undefined,
            message: isDenied
              ? lang === 'bn'
                ? 'এই ব্রাউজারে লোকেশন পারমিশন ব্লক করা আছে — উপরের তালা আইকন থেকে Location Allow দিন অথবা এলাকার নাম সার্চ করুন'
                : 'Location permission is blocked in this browser — enable Location in site settings or search your area'
              : lang === 'bn'
              ? 'এই ডিভাইসে GPS পাওয়া যায়নি — ফোনে লিংকটি খুলুন বা এলাকার নাম সার্চ করুন'
              : 'No GPS hardware detected on this device — open sync link on your phone or search your street',
          });
          showToast(
            lang === 'bn'
              ? 'GPS পাওয়া যায়নি — এলাকা লিখে খুঁজুন বা ফোনে সিঙ্ক লিংক খুলুন'
              : 'GPS unavailable on this device — search your street or use phone sync'
          );
        });
    }
  }, [lang, resolveAndApplyGpsCoords, sampleBestBrowserCoords, showToast, wifiSyncToken]);

  useEffect(() => {
    return () => {
      clearBackgroundRefine();
      if (
        watchIdRef.current !== null &&
        typeof navigator !== 'undefined' &&
        'geolocation' in navigator
      ) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      if (trackPollTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearInterval(trackPollTimerRef.current);
        trackPollTimerRef.current = null;
      }
      if (wifiSyncPollRef.current !== null && typeof window !== 'undefined') {
        window.clearInterval(wifiSyncPollRef.current);
        wifiSyncPollRef.current = null;
      }
    };
  }, [clearBackgroundRefine]);

  const selectPlaceLocation = useCallback(
    (place: {
      district: string;
      area: string;
      lat: number;
      lng: number;
      label?: string;
    }): SelectedDeliveryLocation => {
      const info = findNearestBangladeshLocation(place.lat, place.lng, {
        district: place.district,
        area: place.area,
        formattedAddress: place.label || `${place.area}, ${place.district}`,
      });
      const loc: SelectedDeliveryLocation = {
        district: place.district,
        area: place.area,
        lat: place.lat,
        lng: place.lng,
        detectedAddress: place.label || `${place.area}, ${place.district}`,
        nearestHub: info.nearestHub?.area,
        distanceKm: info.distanceToHubKm,
        autoDetected: false,
        source: 'search',
        positioningMethod: 'google-maps',
        isApproximate: false,
        insideBangladesh: true,
      };
      setDeliveryLocation(loc);
      setGpsStatus({ state: 'active' });
      showToast(
        lang === 'bn'
          ? `সঠিক লোকেশন সেট হয়েছে: ${loc.area}, ${loc.district}`
          : `Delivery area set to ${loc.area}, ${loc.district}`
      );
      return loc;
    },
    [lang, setDeliveryLocation, showToast]
  );

  const searchDeliveryLocation = useCallback(
    async (query: string, districtHint?: string): Promise<SelectedDeliveryLocation | null> => {
      const cleaned = query.trim();
      if (cleaned.length < 2) return null;
      setDetectingLocation(true);
      try {
        const res = await fetch('/api/location/detect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            searchQuery: cleaned,
            district: districtHint || undefined,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.location) {
          throw new Error(data?.error || 'Search failed');
        }
        const resolvedDist = districtHint || data.location.district || 'Dhaka';
        const strippedQuery = cleaned
          .replace(/,\s*bangladesh$/i, '')
          .replace(new RegExp(`,\\s*${resolvedDist}$`, 'i'), '')
          .trim();
        const resolvedAreaName = (data.location.area || '').trim();
        const isGenericArea =
          !resolvedAreaName ||
          resolvedAreaName.toLowerCase() === 'dhaka city' ||
          resolvedAreaName.toLowerCase() === 'sadar' ||
          resolvedAreaName.toLowerCase() === resolvedDist.toLowerCase();
        const areaValue =
          !isGenericArea
            ? resolvedAreaName
            : strippedQuery &&
              strippedQuery.toLowerCase() !== resolvedDist.toLowerCase() &&
              strippedQuery.length <= 36
            ? strippedQuery
            : resolvedAreaName || cleaned;

        const loc: SelectedDeliveryLocation = {
          district: resolvedDist,
          area: areaValue,
          lat: typeof data.location.lat === 'number' ? data.location.lat : undefined,
          lng: typeof data.location.lng === 'number' ? data.location.lng : undefined,
          detectedAddress: data.location.formattedAddress || cleaned,
          nearestHub: data.location.nearestHub?.area || undefined,
          distanceKm:
            typeof data.location.distanceToHubKm === 'number'
              ? data.location.distanceToHubKm
              : undefined,
          autoDetected: false,
          source: 'search',
          positioningMethod: 'google-maps',
          isApproximate: false,
          insideBangladesh: data.location.insideBangladesh !== false,
        };
        setDeliveryLocation(loc);
        setGpsStatus({ state: 'active' });
        showToast(
          lang === 'bn'
            ? `ম্যাপ ও ডেলিভারি এলাকা সেট হয়েছে: ${loc.area}, ${loc.district}`
            : `Map & delivery location set to ${loc.area}, ${loc.district}`
        );
        return loc;
      } catch {
        showToast(
          lang === 'bn'
            ? 'এলাকা খুঁজে পাওয়া যায়নি, আবার চেষ্টা করুন'
            : 'Could not find that location'
        );
        return null;
      } finally {
        setDetectingLocation(false);
      }
    },
    [lang, setDeliveryLocation, showToast]
  );

  const refreshStoreConfig = useCallback(async () => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), 8000) : null;
    try {
      const res = await fetch('/api/store', { cache: 'no-store', signal: controller?.signal });
      if (!res.ok) return;
      const data = await res.json();
      setSettings(data.settings || null);
      if (
        !langExplicitlyChosenRef.current &&
        (data.settings?.defaultLang === 'bn' || data.settings?.defaultLang === 'en')
      ) {
        const savedLang = readPersistedLang();
        if (!savedLang) {
          setLangState(data.settings.defaultLang);
        }
      }
      setCategories(data.categories || []);
      setBanners(data.banners || []);
      setShippingZones(data.shippingZones || []);
      setPaymentGateways(data.paymentGateways || []);
      setFeaturedReviews(data.featuredReviews || []);
      setAdminBootstrapAvailable(Boolean(data.adminBootstrapAvailable));
    } catch {
      // ignore offline error
    } finally {
      if (timer) window.clearTimeout(timer);
      setStoreReady(true);
    }
  }, []);

  const refreshSession = useCallback(async (explicitToken?: string | null) => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), 8000) : null;
    try {
      const res = await authFetch(
        '/api/auth/session',
        { cache: 'no-store', signal: controller?.signal },
        explicitToken
      );
      if (!res.ok) return;
      const data = await res.json();
      setUser(data.user || null);
      setNotifications(data.notifications || []);
      setAdminBootstrapAvailable(Boolean(data.adminBootstrapAvailable));
      if (!data.user && !explicitToken) {
        clearAuthToken();
      }
      if (data.user && Array.isArray(data.wishlist) && data.wishlist.length > 0) {
        setWishlistIds(data.wishlist);
      }
    } catch {
      // ignore
    } finally {
      if (timer) window.clearTimeout(timer);
      setSessionReady(true);
    }
  }, []);

  const detectMyLocationRef = React.useRef(detectMyLocation);
  detectMyLocationRef.current = detectMyLocation;

  useEffect(() => {
    const pendingLang =
      typeof window !== 'undefined'
        ? (window as unknown as { __styleoraPendingLang?: Lang }).__styleoraPendingLang
        : undefined;
    const savedLang = pendingLang === 'bn' || pendingLang === 'en' ? pendingLang : readPersistedLang();
    if (savedLang) {
      langExplicitlyChosenRef.current = true;
      setLangState(savedLang);
    }
    try {
      let hasSavedLoc = false;
      let savedIsApproximate = false;
      const savedLoc = localStorage.getItem(LOCATION_STORAGE_KEY);
      if (savedLoc) {
        const parsedLoc = JSON.parse(savedLoc);
        const isStaleIpGuess =
          Boolean(parsedLoc?.isApproximate) &&
          parsedLoc?.source === 'ip' &&
          (parsedLoc?.area === 'Old Dhaka' || parsedLoc?.area === 'Dhaka City');
        if (parsedLoc?.district && parsedLoc?.area && !isStaleIpGuess) {
          hasSavedLoc = true;
          savedIsApproximate = Boolean(parsedLoc.isApproximate) || parsedLoc.source === 'ip';
          setDeliveryLocationState({
            district: parsedLoc.district,
            area: parsedLoc.area,
            lat: typeof parsedLoc.lat === 'number' ? parsedLoc.lat : undefined,
            lng: typeof parsedLoc.lng === 'number' ? parsedLoc.lng : undefined,
            detectedAddress: parsedLoc.detectedAddress,
            nearestHub: parsedLoc.nearestHub,
            distanceKm:
              typeof parsedLoc.distanceKm === 'number' ? parsedLoc.distanceKm : undefined,
            autoDetected: Boolean(parsedLoc.autoDetected),
            source: parsedLoc.source,
            isApproximate: savedIsApproximate,
            accuracyMeters:
              typeof parsedLoc.accuracyMeters === 'number' ? parsedLoc.accuracyMeters : undefined,
            insideBangladesh:
              typeof parsedLoc.insideBangladesh === 'boolean'
                ? parsedLoc.insideBangladesh
                : undefined,
          });
        } else if (isStaleIpGuess) {
          localStorage.removeItem(LOCATION_STORAGE_KEY);
        }
      }
      const inIframe = typeof window !== 'undefined' && window.self !== window.top;
      setCanUseDeviceGps(true);
      if (
        !inIframe &&
        (!hasSavedLoc || savedIsApproximate) &&
        typeof navigator !== 'undefined' &&
        navigator.permissions?.query
      ) {
        navigator.permissions
          .query({ name: 'geolocation' as PermissionName })
          .then((status) => {
            if (status.state === 'granted') {
              void detectMyLocationRef.current(true);
            }
          })
          .catch(() => {});
      }
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) setCart(parsed);
      }
      const savedWish = localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (savedWish) {
        const parsed = JSON.parse(savedWish);
        if (Array.isArray(parsed)) setWishlistIds(parsed);
      }
      const savedRecent = localStorage.getItem(RECENT_STORAGE_KEY);
      if (savedRecent) {
        const parsed = JSON.parse(savedRecent);
        if (Array.isArray(parsed)) setRecentlyViewedIds(parsed);
      }
    } catch {
      // ignore parse errors
    }
    void refreshStoreConfig();
    void refreshSession();
  }, [refreshSession, refreshStoreConfig]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const persistCart = useCallback((nextCart: CartItem[]) => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(nextCart));
    } catch {
      // ignore
    }
    void fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: nextCart.map((c) => ({
          productId: c.productId,
          variantId: c.variantId,
          quantity: c.quantity,
        })),
      }),
    }).catch(() => {});
  }, []);

  const addToCart = useCallback(
    (product: Product, variant: ProductVariant, quantity = 1) => {
      if (variant.stockQuantity <= 0) {
        showToast(
          lang === 'bn'
            ? 'এই সাইজ ও কালারটির স্টক বর্তমানে শেষ।'
            : 'This size and color is currently out of stock.'
        );
        return;
      }
      const unitPrice = Math.round((product.discountedPrice ?? product.originalPrice) + variant.priceAdjustment);
      const origPrice = Math.round(product.originalPrice + variant.priceAdjustment);

      setCart((prev) => {
        const existingIdx = prev.findIndex((i) => i.variantId === variant.id);
        let next: CartItem[];
        if (existingIdx >= 0) {
          next = prev.map((item, idx) =>
            idx === existingIdx
              ? {
                  ...item,
                  unitPrice,
                  originalPrice: origPrice,
                  maxStock: variant.stockQuantity,
                  quantity: Math.min(variant.stockQuantity, item.quantity + quantity),
                }
              : item
          );
        } else {
          next = [
            ...prev,
            {
              id: `${product.id}-${variant.id}`,
              productId: product.id,
              variantId: variant.id,
              productName: product.name,
              productNameBn: product.nameBn,
              productSlug: product.slug,
              imageUrl: product.mainImageUrl,
              sku: variant.sku,
              size: variant.size,
              color: variant.color,
              colorHex: variant.colorHex,
              unitPrice,
              originalPrice: origPrice,
              quantity: Math.min(variant.stockQuantity, Math.max(1, quantity)),
              maxStock: variant.stockQuantity,
            },
          ];
        }
        persistCart(next);
        return next;
      });
      setIsCartOpen(true);
      const displayName = lang === 'bn' && product.nameBn ? product.nameBn : product.name;
      showToast(
        lang === 'bn'
          ? `${displayName} (${variant.size}) ব্যাগে যোগ হয়েছে`
          : `Added ${product.name} (${variant.size}) to bag`
      );
    },
    [lang, persistCart, showToast]
  );

  const updateCartQty = useCallback(
    (variantId: number, quantity: number) => {
      setCart((prev) => {
        const next =
          quantity <= 0
            ? prev.filter((i) => i.variantId !== variantId)
            : prev.map((i) =>
                i.variantId === variantId
                  ? { ...i, quantity: Math.min(i.maxStock, Math.max(1, quantity)) }
                  : i
              );
        persistCart(next);
        return next;
      });
    },
    [persistCart]
  );

  const removeFromCart = useCallback(
    (variantId: number) => {
      setCart((prev) => {
        const next = prev.filter((i) => i.variantId !== variantId);
        persistCart(next);
        return next;
      });
    },
    [persistCart]
  );

  const clearCart = useCallback(() => {
    setCart([]);
    try {
      localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // ignore
    }
    void fetch('/api/cart', { method: 'DELETE' }).catch(() => {});
  }, []);

  const toggleWishlist = useCallback(
    async (productId: number) => {
      let added = false;
      setWishlistIds((prev) => {
        const exists = prev.includes(productId);
        added = !exists;
        const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
        try {
          localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      showToast(
        added
          ? lang === 'bn'
            ? 'উইশলিস্টে সেভ হয়েছে'
            : 'Saved to wishlist'
          : lang === 'bn'
          ? 'উইশলিস্ট থেকে সরানো হয়েছে'
          : 'Removed from wishlist'
      );
      if (user) {
        await authFetch('/api/account', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'toggle_wishlist', productId }),
        }).catch(() => {});
      }
    },
    [lang, showToast, user]
  );

  const markProductViewed = useCallback((productId: number) => {
    setRecentlyViewedIds((prev) => {
      const next = [productId, ...prev.filter((id) => id !== productId)].slice(0, 8);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const signOut = useCallback(async () => {
    await authFetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
    clearAuthToken();
    setUser(null);
    setNotifications([]);
    showToast(lang === 'bn' ? 'সাইন আউট সম্পন্ন হয়েছে' : 'Signed out');
  }, [lang, showToast]);

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartSubtotal = cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        lang,
        setLang,
        deliveryLocation,
        setDeliveryLocation,
        detectingLocation,
        canUseDeviceGps,
        gpsStatus,
        gpsTracking,
        lastGpsUpdatedAt,
        wifiSyncToken,
        wifiSyncWaiting,
        startWifiSyncSession,
        getWifiSyncUrl,
        copyWifiSyncUrl,
        detectMyLocation,
        detectLocationByIp,
        toggleGpsTracking,
        stopGpsTracking,
        pinMapLocation,
        searchDeliveryLocation,
        selectPlaceLocation,
        locationPickerOpen,
        openLocationPicker,
        closeLocationPicker,
        user,
        setUser,
        setAuthSession,
        refreshSession,
        signOut,
        settings,
        categories,
        banners,
        shippingZones,
        paymentGateways,
        featuredReviews,
        adminBootstrapAvailable,
        sessionReady,
        storeReady,
        cart,
        cartCount,
        cartSubtotal,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        wishlistIds,
        toggleWishlist,
        recentlyViewedIds,
        markProductViewed,
        notifications,
        toast,
        showToast,
        refreshStoreConfig,
      }}
    >
      {children}
      <LocationPickerModal />
      {toast ? (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 sm:bottom-6 sm:left-6 sm:translate-x-0 z-[120] pointer-events-none max-w-[92vw] truncate rounded-full bg-[#111827] px-5 py-2.5 text-xs font-bold tracking-wide text-white shadow-2xl border border-white/20 no-print"
        >
          {toast}
        </div>
      ) : null}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
