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
  insideBangladesh?: boolean;
}

export interface GpsStatusInfo {
  state: 'idle' | 'detecting' | 'active' | 'denied' | 'unavailable';
  message?: string;
}

interface StoreContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  deliveryLocation: SelectedDeliveryLocation;
  setDeliveryLocation: (loc: SelectedDeliveryLocation) => void;
  detectingLocation: boolean;
  gpsStatus: GpsStatusInfo;
  detectMyLocation: (silent?: boolean) => Promise<SelectedDeliveryLocation | null>;
  pinMapLocation: (lat: number, lng: number) => Promise<SelectedDeliveryLocation | null>;
  searchDeliveryLocation: (
    query: string,
    districtHint?: string
  ) => Promise<SelectedDeliveryLocation | null>;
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

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('bn');
  const langExplicitlyChosenRef = React.useRef(false);
  const [deliveryLocation, setDeliveryLocationState] = useState<SelectedDeliveryLocation>({
    district: 'Dhaka',
    area: 'Banani',
  });
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<GpsStatusInfo>({ state: 'idle' });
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

  const setDeliveryLocation = useCallback((loc: SelectedDeliveryLocation) => {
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

  const detectMyLocation = useCallback(
    async (silent = false): Promise<SelectedDeliveryLocation | null> => {
      setDetectingLocation(true);
      setGpsStatus({ state: 'detecting' });
      try {
        let lat: number | null = null;
        let lng: number | null = null;
        let accuracyMeters: number | undefined;
        let source: 'gps' | 'ip' = 'gps';
        let blockedOrDenied = false;

        if (typeof window !== 'undefined' && 'geolocation' in navigator) {
          try {
            const pos = await getBrowserCoords(true, 6000, 15000);
            lat = pos.coords.latitude;
            lng = pos.coords.longitude;
            accuracyMeters = Number.isFinite(pos.coords.accuracy)
              ? Math.round(pos.coords.accuracy)
              : undefined;
          } catch (geoErr) {
            const code = (geoErr as { code?: number } | null)?.code;
            if (code === 1) {
              blockedOrDenied = true;
            } else {
              // Retry with coarse/Wi-Fi accuracy when high-accuracy GPS times out indoors or on desktop
              try {
                const coarse = await getBrowserCoords(false, 5000, 60000);
                lat = coarse.coords.latitude;
                lng = coarse.coords.longitude;
                accuracyMeters = Number.isFinite(coarse.coords.accuracy)
                  ? Math.round(coarse.coords.accuracy)
                  : undefined;
              } catch (coarseErr) {
                const coarseCode = (coarseErr as { code?: number } | null)?.code;
                if (coarseCode === 1) blockedOrDenied = true;
              }
            }
          }
        }

        // Fallback to client IP geolocation (only auto-applied when IP is in Bangladesh)
        if (lat === null || lng === null) {
          source = 'ip';
          try {
            const ipRes = await fetch('https://ipwho.is/', {
              signal: AbortSignal.timeout(3500),
            });
            if (ipRes.ok) {
              const ipData = (await ipRes.json()) as {
                success?: boolean;
                country_code?: string;
                latitude?: number;
                longitude?: number;
              };
              if (
                ipData.success &&
                ipData.country_code === 'BD' &&
                typeof ipData.latitude === 'number' &&
                typeof ipData.longitude === 'number'
              ) {
                lat = ipData.latitude;
                lng = ipData.longitude;
              }
            }
          } catch {
            // ignore and try secondary lookup below
          }
        }

        if (lat === null || lng === null) {
          try {
            const serverIpRes = await fetch('/api/location/detect', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ mode: 'ip-fallback' }),
            });
            const serverIpData = await serverIpRes.json().catch(() => null);
            if (serverIpData?.ok && serverIpData?.location) {
              const d = serverIpData.location;
              const loc: SelectedDeliveryLocation = {
                district: d.district || 'Dhaka',
                area: d.area || 'Banani',
                lat: d.lat,
                lng: d.lng,
                detectedAddress: d.formattedAddress || undefined,
                nearestHub: d.nearestHub?.area || undefined,
                distanceKm:
                  typeof d.distanceToHubKm === 'number' ? d.distanceToHubKm : undefined,
                autoDetected: true,
                source: 'ip',
                insideBangladesh: d.insideBangladesh !== false,
              };
              setDeliveryLocation(loc);
              setGpsStatus({ state: 'active' });
              if (!silent) {
                showToast(
                  lang === 'bn'
                    ? `আনুমানিক লোকেশন পাওয়া গেছে: ${loc.area}, ${loc.district}`
                    : `Approximate location detected: ${loc.area}, ${loc.district}`
                );
              }
              return loc;
            }
          } catch {
            // ignore server IP fallback error
          }
        }

        if (lat === null || lng === null) {
          const msg = blockedOrDenied
            ? lang === 'bn'
              ? 'ব্রাউজারে GPS পারমিশন ব্লক আছে — ম্যাপে পিন করুন বা এলাকার নাম লিখুন'
              : 'GPS permission is blocked in this browser — search your area or click the map to pin'
            : lang === 'bn'
            ? 'লাইভ GPS পাওয়া যায়নি — ম্যাপে ক্লিক করে পিন করুন বা এলাকার নাম সার্চ করুন'
            : 'GPS unavailable — search your area or drop a pin on the map';
          setGpsStatus({
            state: blockedOrDenied ? 'denied' : 'unavailable',
            message: msg,
          });
          if (!silent) {
            showToast(msg);
          }
          return null;
        }

        const res = await fetch('/api/location/detect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat, lng }),
        });

        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.location) {
          throw new Error(data?.error || 'Location lookup failed');
        }

        const insideBD = data.location.insideBangladesh !== false;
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
          source,
          insideBangladesh: insideBD,
        };

        setDeliveryLocation(loc);
        setGpsStatus({
          state: 'active',
          message: !insideBD
            ? lang === 'bn'
              ? 'GPS বাংলাদেশের বাইরে পাওয়া গেছে — পিন ম্যাপে দেখানো হচ্ছে; ডেলিভারির জন্য বাংলাদেশের এলাকা বেছে নিন'
              : 'GPS is outside Bangladesh — pin plotted; choose a Bangladesh delivery area for shipping'
            : undefined,
        });

        if (!silent) {
          if (!insideBD) {
            showToast(
              lang === 'bn'
                ? `GPS পাওয়া গেছে (${loc.detectedAddress}) · ডেলিভারি হাব: ${loc.area}, ${loc.district}`
                : `GPS found (${loc.detectedAddress}) · Delivery area set to ${loc.area}, ${loc.district}`
            );
          } else {
            showToast(
              lang === 'bn'
                ? `আপনার লোকেশন পাওয়া গেছে: ${loc.area}, ${loc.district}`
                : `Location detected: ${loc.area}, ${loc.district}`
            );
          }
        }
        return loc;
      } catch {
        const msg =
          lang === 'bn'
            ? 'বর্তমান লোকেশন শনাক্ত করা যায়নি, আবার চেষ্টা করুন'
            : 'Could not detect location right now';
        setGpsStatus({ state: 'unavailable', message: msg });
        if (!silent) {
          showToast(msg);
        }
        return null;
      } finally {
        setDetectingLocation(false);
      }
    },
    [getBrowserCoords, lang, setDeliveryLocation, showToast]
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
        const loc: SelectedDeliveryLocation = {
          district: districtHint || data.location.district || 'Dhaka',
          area: cleaned.length <= 40 ? cleaned : data.location.area || cleaned,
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
      const savedLoc = localStorage.getItem(LOCATION_STORAGE_KEY);
      if (savedLoc) {
        const parsedLoc = JSON.parse(savedLoc);
        if (parsedLoc?.district && parsedLoc?.area) {
          hasSavedLoc = true;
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
            accuracyMeters:
              typeof parsedLoc.accuracyMeters === 'number' ? parsedLoc.accuracyMeters : undefined,
            insideBangladesh:
              typeof parsedLoc.insideBangladesh === 'boolean'
                ? parsedLoc.insideBangladesh
                : undefined,
          });
        }
      }
      if (!hasSavedLoc && typeof navigator !== 'undefined' && navigator.permissions?.query) {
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
        gpsStatus,
        detectMyLocation,
        pinMapLocation,
        searchDeliveryLocation,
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
