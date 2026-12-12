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
}

interface StoreContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  deliveryLocation: SelectedDeliveryLocation;
  setDeliveryLocation: (loc: SelectedDeliveryLocation) => void;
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
      const savedLoc = localStorage.getItem(LOCATION_STORAGE_KEY);
      if (savedLoc) {
        const parsedLoc = JSON.parse(savedLoc);
        if (parsedLoc?.district && parsedLoc?.area) {
          setDeliveryLocationState({ district: parsedLoc.district, area: parsedLoc.area });
        }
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
