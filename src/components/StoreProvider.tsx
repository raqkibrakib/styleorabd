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
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
  settings: StoreSettings | null;
  categories: Category[];
  banners: Banner[];
  shippingZones: ShippingZone[];
  paymentGateways: GatewayCapability[];
  featuredReviews: ProductReview[];
  adminBootstrapAvailable: boolean;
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

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('bn');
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

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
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
    try {
      const res = await fetch('/api/store', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setSettings(data.settings || null);
      setCategories(data.categories || []);
      setBanners(data.banners || []);
      setShippingZones(data.shippingZones || []);
      setPaymentGateways(data.paymentGateways || []);
      setFeaturedReviews(data.featuredReviews || []);
      setAdminBootstrapAvailable(Boolean(data.adminBootstrapAvailable));
    } catch {
      // ignore offline error
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/session', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setUser(data.user || null);
      setNotifications(data.notifications || []);
      setAdminBootstrapAvailable(Boolean(data.adminBootstrapAvailable));
      if (data.user && Array.isArray(data.wishlist) && data.wishlist.length > 0) {
        setWishlistIds(data.wishlist);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem(LANG_STORAGE_KEY);
      if (savedLang === 'bn' || savedLang === 'en') setLangState(savedLang);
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
        await fetch('/api/account', {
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
    await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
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
        refreshSession,
        signOut,
        settings,
        categories,
        banners,
        shippingZones,
        paymentGateways,
        featuredReviews,
        adminBootstrapAvailable,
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
          className="fixed top-20 right-5 z-50 rounded-full bg-[#D70F64] px-5 py-2.5 text-xs font-bold tracking-wide text-white shadow-xl border border-white/25 no-print"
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
