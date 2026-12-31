'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';

const AdminRevenueChart = dynamic(
  () => import('@/components/AdminRevenueChart').then((m) => m.AdminRevenueChart),
  {
    ssr: false,
    loading: () => <div className="h-full w-full rounded-2xl bg-[#FFF5F9] animate-pulse" />,
  }
);
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Minus,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Sparkles,
  Store,
  Trash2,
  TrendingUp,
  Truck,
  Upload,
  Users,
  Webhook,
} from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { QrCodeCard } from '@/components/QrCodeCard';
import { AdminIntegrationsPanel } from '@/components/AdminIntegrationsPanel';
import { AdminSeoPanel } from '@/components/AdminSeoPanel';
import { authFetch, setAuthToken } from '@/lib/auth-client';
import { parseGoogleMapsInput } from '@/lib/gps-location';
import {
  ADULT_SIZES,
  BANGLADESH_DELIVERY_HUBS,
  formatBdt,
  KIDS_SIZES,
  ORDER_STATUS_META,
  STANDARD_COLORS,
} from '@/lib/bangladesh';
import type {
  Banner,
  Category,
  Coupon,
  CustomerMessage,
  DeliveryStaff,
  NewsletterSubscriber,
  NotificationItem,
  Order,
  OrderStatus,
  Product,
  ProductReview,
  ProfileUser,
  ReturnRequest,
  ShippingZone,
  StoreSettings,
  UserRole,
} from '@/types/fashion';
import type { GatewayCapability } from '@/lib/server/payments';

interface AdminOverviewData {
  kpis: {
    totalRevenueBdt: number;
    totalOrders: number;
    pendingOrdersCount: number;
    totalProducts: number;
    totalCustomers: number;
    lowStockCount: number;
  };
  monthlySeries: Array<{ month: string; revenue: number; orders: number }>;
  categoryRevenue: Array<{ name: string; revenue: number }>;
  topSellingProducts: Array<{
    id: number;
    name: string;
    slug: string;
    sku: string;
    categoryName: string;
    mainImageUrl: string;
    soldCount: number;
    revenueBdt: number;
    totalStock: number;
  }>;
  lowStockVariants: Array<{
    productId: number;
    productName: string;
    slug: string;
    variantId: number;
    sku: string;
    size: string;
    color: string;
    stockQuantity: number;
    lowStockThreshold?: number;
  }>;
  orders: Order[];
  products: Product[];
  categories: Category[];
  coupons: Coupon[];
  shippingZones: ShippingZone[];
  banners: Banner[];
  reviews: ProductReview[];
  deliveryStaff: DeliveryStaff[];
  returnRequests: ReturnRequest[];
  newsletterSubscribers: NewsletterSubscriber[];
  customerMessages?: CustomerMessage[];
  profiles: ProfileUser[];
  settings: StoreSettings;
  paymentGateways: GatewayCapability[];
  notifications: NotificationItem[];
}

const BANNER_IMAGE_PRESETS = [
  { url: '/images/hero_cartoon_women.jpg', label: 'Cartoon Season' },
  { url: '/images/hero_panjabi_editorial.jpg', label: 'Cartoon Panjabi' },
  { url: '/images/hero_cartoon_streetwear.jpg', label: 'Cartoon Streetwear' },
  { url: '/images/hero_fashion_campaign.jpg', label: 'Campaign' },
  { url: '/images/prod_panjabi_noir.jpg', label: 'Noir Panjabi' },
  { url: '/images/prod_men_shirt_olive.jpg', label: 'Olive Shirt' },
  { url: '/images/prod_men_hoodie_charcoal.jpg', label: 'Charcoal Hoodie' },
  { url: '/images/prod_women_kurta_rosewood.jpg', label: 'Rosewood Kurta' },
  { url: '/images/prod_women_linen_ivory.jpg', label: 'Ivory Linen' },
  { url: '/images/prod_kids_festive_set.jpg', label: 'Kids Festive' },
  { url: '/images/fashion_outerwear_denim.jpg', label: 'Denim Outerwear' },
  { url: '/images/fashion_kids_collection.jpg', label: 'Kids Playwear' },
];

const BANNER_HREF_PRESETS = [
  '/new-arrivals',
  '/shop',
  '/panjabi',
  '/women',
  '/men',
  '/kids',
  '/shop?discounted=true',
];

type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'fleet'
  | 'marketing'
  | 'community'
  | 'settings'
  | 'seo'
  | 'integrations';

export function AdminDashboardClient({
  initialAdminBootstrap = false,
  initialUser = null,
}: {
  initialAdminBootstrap?: boolean;
  initialUser?: ProfileUser | null;
}) {
  const {
    lang,
    user,
    sessionReady,
    storeReady,
    adminBootstrapAvailable,
    refreshSession,
    refreshStoreConfig,
    setAuthSession,
    signOut,
    showToast,
  } = useStore();
  const canClaimAdmin = storeReady ? adminBootstrapAvailable : initialAdminBootstrap;
  const effectiveUser = sessionReady ? user : initialUser;
  const hasInitialAdmin = Boolean(
    initialUser && ['admin', 'super_admin'].includes(initialUser.role)
  );
  const langRef = React.useRef(lang);
  langRef.current = lang;

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(hasInitialAdmin);
  const [syncing, setSyncing] = useState(false);
  const [forbidden, setForbidden] = useState(!hasInitialAdmin);
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const hasDataRef = React.useRef(false);

  // Inline Admin Auth / First-Run Setup state
  const [gatePin, setGatePin] = useState('');
  const [gateName, setGateName] = useState('STYLEORA Store Owner');
  const [gateEmail, setGateEmail] = useState('owner@styleora.bd');
  const [gateLoading, setGateLoading] = useState(false);
  const [gateError, setGateError] = useState('');
  const [generatedPasscode, setGeneratedPasscode] = useState<string | null>(null);
  const [newAdminPinDraft, setNewAdminPinDraft] = useState('');
  const [updatingPin, setUpdatingPin] = useState(false);

  // New Product Drawer state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [pName, setPName] = useState('');
  const [pNameBn, setPNameBn] = useState('');
  const [pSku, setPSku] = useState('');
  const [pShort, setPShort] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pCategoryId, setPCategoryId] = useState(1);
  const [pAudience, setPAudience] = useState<'men' | 'women' | 'kids' | 'boys' | 'girls' | 'unisex'>('men');
  const [pOrigPrice, setPOrigPrice] = useState(2500);
  const [pDiscPrice, setPDiscPrice] = useState<string>('2150');
  const [pMaterial, setPMaterial] = useState('100% Organic Cotton');
  const [pImageUrl, setPImageUrl] = useState('/images/prod_men_shirt_olive.jpg');
  const [pGalleryUrls, setPGalleryUrls] = useState<string[]>([]);
  const [pSizes, setPSizes] = useState<string[]>(['S', 'M', 'L', 'XL']);
  const [pColors, setPColors] = useState<string[]>(['Black', 'White']);
  const [pDefaultStock, setPDefaultStock] = useState(15);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [aiAssisting, setAiAssisting] = useState(false);
  const [healthInfo, setHealthInfo] = useState<{
    framework: string;
    vercelReady: boolean;
    supabase: {
      clientConfigured: boolean;
      serverConfigured: boolean;
      adminConfigured: boolean;
      dbConnected: boolean;
      storageBuckets: string[];
    };
  } | null>(null);

  // Category & Coupon & Staff forms
  const [newCatName, setNewCatName] = useState('');
  const [newCatAudience, setNewCatAudience] = useState<'all' | 'men' | 'women' | 'kids' | 'boys' | 'girls'>('all');
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponTitle, setNewCouponTitle] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percentage' | 'fixed' | 'free_shipping'>('percentage');
  const [newCouponVal, setNewCouponVal] = useState(10);
  const [newCouponMin, setNewCouponMin] = useState(1500);

  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffZone, setStaffZone] = useState('Dhaka Metro');
  const [staffVehicle, setStaffVehicle] = useState('Motorbike');

  const [settingsDraft, setSettingsDraft] = useState<StoreSettings | null>(null);
  const [bannerDrafts, setBannerDrafts] = useState<Banner[]>([]);
  const [productQuery, setProductQuery] = useState('');
  const [productFilter, setProductFilter] = useState<'all' | 'low_stock' | 'draft'>('all');
  const [orderQuery, setOrderQuery] = useState('');
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [showAddBanner, setShowAddBanner] = useState(false);
  const [bannerFilter, setBannerFilter] = useState<'all' | 'hero' | 'promotional' | 'active'>('all');
  const [newBannerPlacement, setNewBannerPlacement] = useState<'hero' | 'promotional' | 'seasonal' | 'announcement'>('hero');
  const [newBannerTitle, setNewBannerTitle] = useState('');
  const [newBannerTitleBn, setNewBannerTitleBn] = useState('');
  const [newBannerSub, setNewBannerSub] = useState('');
  const [newBannerSubBn, setNewBannerSubBn] = useState('');
  const [newBannerCta, setNewBannerCta] = useState('SHOP NOW');
  const [newBannerCtaBn, setNewBannerCtaBn] = useState('কালেকশন দেখুন');
  const [newBannerHref, setNewBannerHref] = useState('/shop');
  const [newBannerImg, setNewBannerImg] = useState('/images/hero_fashion_campaign.jpg');
  const [newBannerActive, setNewBannerActive] = useState(true);
  const [bannerSavingId, setBannerSavingId] = useState<number | null>(null);
  const [savingAllBanners, setSavingAllBanners] = useState(false);
  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatNameBn, setEditCatNameBn] = useState('');
  const [editingProdSlug, setEditingProdSlug] = useState<string | null>(null);
  const [editProdDraft, setEditProdDraft] = useState<{
    name: string;
    nameBn: string;
    shortDescription: string;
    description: string;
    material: string;
    mainImageUrl: string;
    originalPrice: number;
    discountedPrice: string;
    isNewArrival: boolean;
    isBestSeller: boolean;
    isFeatured: boolean;
    isTrending: boolean;
    categoryId: number;
  } | null>(null);
  const [storeMapPaste, setStoreMapPaste] = useState('');
  const [originUrl, setOriginUrl] = useState('https://styleora.bd');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOriginUrl(window.location.origin);
    }
  }, []);

  const loadOverview = useCallback(async (silent = false, explicitToken?: string | null): Promise<boolean> => {
    if (silent || hasDataRef.current) {
      setSyncing(true);
    } else {
      setLoading(true);
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? window.setTimeout(() => controller.abort(), 9000) : null;
    try {
      const res = await authFetch(
        '/api/admin/overview',
        { cache: 'no-store', signal: controller?.signal },
        explicitToken
      );
      if (res.status === 401 || res.status === 403) {
        setForbidden(true);
        return false;
      }
      if (!res.ok) {
        setForbidden(true);
        showToast(langRef.current === 'bn' ? 'অ্যাডমিন ডেটা লোড করতে সমস্যা হয়েছে' : 'Failed to load admin overview');
        return false;
      }
      setForbidden(false);
      const json = (await res.json()) as AdminOverviewData;
      hasDataRef.current = true;
      setData(json);
      setSettingsDraft(json.settings);
      setBannerDrafts(json.banners || []);
      if (json.categories.length) {
        setPCategoryId((prev) => prev || json.categories[0].id);
      }
      return true;
    } catch {
      if (!hasDataRef.current) {
        setForbidden(true);
      }
      showToast(langRef.current === 'bn' ? 'অ্যাডমিন ডেটা লোড করতে সমস্যা হয়েছে' : 'Failed to load admin overview');
      return false;
    } finally {
      if (timeoutId) window.clearTimeout(timeoutId);
      setLoading(false);
      setSyncing(false);
    }
  }, [showToast]);

  const selectTab = useCallback((nextTab: AdminTab) => {
    setTab(nextTab);
    if (typeof window !== 'undefined') {
      try {
        const nextUrl = nextTab === 'overview' ? '/admin' : `/admin?tab=${nextTab}`;
        window.history.replaceState(null, '', nextUrl);
      } catch {
        // Ignore history restriction in embedded contexts
      }
    }
  }, []);

  useEffect(() => {
    const requestedTab =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tab') : null;
    if (
      requestedTab &&
      [
        'overview',
        'products',
        'orders',
        'fleet',
        'marketing',
        'community',
        'settings',
        'seo',
        'integrations',
      ].includes(requestedTab)
    ) {
      setTab(requestedTab as AdminTab);
    }
  }, []);

  useEffect(() => {
    if (!effectiveUser || !['admin', 'super_admin'].includes(effectiveUser.role)) {
      if (sessionReady) {
        setForbidden(true);
        setLoading(false);
      }
      return;
    }
    if (!hasDataRef.current) {
      void loadOverview();
      fetch('/api/health', { cache: 'no-store' })
        .then((r) => r.json())
        .then((h) => setHealthInfo(h))
        .catch(() => null);
    }
  }, [effectiveUser, loadOverview, sessionReady]);

  const handleAuthError = useCallback(
    (status: number, errText?: string) => {
      if (status === 401 || status === 403) {
        showToast(
          lang === 'bn'
            ? 'অ্যাডমিন সেশন শেষ হয়েছে — পুনরায় লগইন করুন'
            : 'Admin session expired — please sign in again'
        );
        setForbidden(true);
        return;
      }
      showToast(errText || (lang === 'bn' ? 'কাজটি সম্পন্ন করা যায়নি' : 'Action failed'));
    },
    [lang, showToast]
  );

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('bucket', 'product-images');
      const res = await authFetch('/api/admin/upload', { method: 'POST', body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        handleAuthError(res.status, json.error || 'Upload failed');
      } else {
        setPImageUrl(json.url);
        showToast(
          json.storage === 'supabase'
            ? 'Uploaded to Supabase Storage (product-images)'
            : lang === 'bn'
            ? 'ছবি আপলোড সম্পন্ন হয়েছে'
            : 'Uploaded preview image'
        );
      }
    } finally {
      setUploadingImg(false);
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    if (!files.length) return;
    setUploadingImg(true);
    try {
      const uploaded: string[] = [];
      let usedSupabase = false;
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('bucket', 'product-gallery');
        const res = await authFetch('/api/admin/upload', { method: 'POST', body: fd });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          handleAuthError(res.status, json.error);
          break;
        }
        if (json.url) {
          uploaded.push(json.url);
          if (json.storage === 'supabase') usedSupabase = true;
        }
      }
      if (uploaded.length) {
        setPGalleryUrls((prev) => [...prev, ...uploaded]);
        showToast(
          usedSupabase
            ? `${uploaded.length} gallery image(s) uploaded to Supabase Storage`
            : `${uploaded.length} gallery image(s) attached`
        );
      }
    } finally {
      setUploadingImg(false);
    }
  };

  const handleEditImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editProdDraft) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('bucket', 'product-images');
      const res = await authFetch('/api/admin/upload', { method: 'POST', body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        handleAuthError(res.status, json.error || 'Upload failed');
      } else if (json.url) {
        setEditProdDraft((prev) => (prev ? { ...prev, mainImageUrl: json.url } : prev));
        showToast(lang === 'bn' ? 'নতুন ছবি যুক্ত হয়েছে' : 'Product image uploaded');
      }
    } finally {
      setUploadingImg(false);
    }
  };

  const handleBannerImageUpload = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('bucket', 'homepage-banners');
      const res = await authFetch('/api/admin/upload', { method: 'POST', body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        handleAuthError(res.status, json.error || 'Banner upload failed');
      } else if (json.url) {
        setBannerDrafts((prev) => prev.map((b, i) => (i === idx ? { ...b, imageUrl: json.url } : b)));
        showToast(lang === 'bn' ? 'ব্যানার ছবি আপলোড হয়েছে (সেভ করুন)' : 'Banner photo uploaded (click Save Banner)');
      }
    } finally {
      setUploadingImg(false);
    }
  };

  const handleNewBannerImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('bucket', 'homepage-banners');
      const res = await authFetch('/api/admin/upload', { method: 'POST', body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        handleAuthError(res.status, json.error || 'Banner upload failed');
      } else if (json.url) {
        setNewBannerImg(json.url);
        showToast(lang === 'bn' ? 'নতুন ব্যানারের ছবি যুক্ত হয়েছে' : 'New banner photo uploaded');
      }
    } finally {
      setUploadingImg(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pSizes.length === 0 || pColors.length === 0) {
      showToast(
        lang === 'bn'
          ? 'কমপক্ষে ১টি সাইজ এবং ১টি কালার নির্বাচন করুন'
          : 'Select at least 1 size and 1 color'
      );
      return;
    }
    const variants = [];
    for (const colorName of pColors) {
      const cMeta = STANDARD_COLORS.find((c) => c.name === colorName);
      for (const sz of pSizes) {
        variants.push({
          sku: `${pSku.trim().toUpperCase()}-${colorName.slice(0, 3).toUpperCase()}-${sz}`,
          size: sz,
          color: colorName,
          colorHex: cMeta?.hex || '#141413',
          stockQuantity: pDefaultStock,
          lowStockThreshold: 5,
        });
      }
    }

    const res = await authFetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: pName,
        nameBn: pNameBn || pName,
        sku: pSku,
        shortDescription: pShort,
        description: pDesc,
        mainImageUrl: pImageUrl,
        galleryUrls: pGalleryUrls,
        categoryId: pCategoryId,
        audience: pAudience,
        gender: pAudience === 'kids' ? 'unisex' : pAudience,
        originalPrice: Number(pOrigPrice),
        discountedPrice: pDiscPrice.trim() ? Number(pDiscPrice) : null,
        material: pMaterial,
        brand: 'STYLEORA',
        tags: [pAudience, 'New'],
        isFeatured: true,
        isNewArrival: true,
        isPublished: true,
        variants,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handleAuthError(res.status, json.error || 'Could not create product');
      return;
    }
    showToast(
      lang === 'bn'
        ? `"${json.product.nameBn || json.product.name}" প্রকাশিত হয়েছে!`
        : `Product "${json.product.name}" published!`
    );
    setShowAddProduct(false);
    setPName('');
    setPNameBn('');
    setPSku('');
    setPShort('');
    setPDesc('');
    setPGalleryUrls([]);
    void loadOverview(true);
  };

  const updateVariantStock = async (slug: string, variantId: number, stockQuantity: number) => {
    const res = await authFetch(`/api/products/${slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ variants: [{ id: variantId, stockQuantity }] }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handleAuthError(res.status, json.error);
      return;
    }
    showToast(lang === 'bn' ? 'ভ্যারিয়েন্ট স্টক আপডেট হয়েছে' : 'Variant stock updated');
    void loadOverview(true);
  };

  const toggleProductPublish = async (p: Product) => {
    const res = await authFetch(`/api/products/${p.slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPublished: !p.isPublished }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handleAuthError(res.status, json.error);
      return;
    }
    showToast(
      p.isPublished
        ? lang === 'bn'
          ? 'পণ্য ড্রাফট করা হয়েছে'
          : 'Product unpublished'
        : lang === 'bn'
        ? 'পণ্য পাবলিশ করা হয়েছে'
        : 'Product published'
    );
    void loadOverview(true);
  };

  const openEditProduct = (p: Product) => {
    if (editingProdSlug === p.slug) {
      setEditingProdSlug(null);
      setEditProdDraft(null);
      return;
    }
    setEditingProdSlug(p.slug);
    setEditProdDraft({
      name: p.name,
      nameBn: p.nameBn || p.name,
      shortDescription: p.shortDescription,
      description: p.description,
      material: p.material,
      mainImageUrl: p.mainImageUrl,
      originalPrice: p.originalPrice,
      discountedPrice: p.discountedPrice ? String(p.discountedPrice) : '',
      isNewArrival: p.isNewArrival,
      isBestSeller: p.isBestSeller,
      isFeatured: p.isFeatured,
      isTrending: p.isTrending,
      categoryId: p.categoryId,
    });
  };

  const saveEditProduct = async (e: React.FormEvent, slug: string) => {
    e.preventDefault();
    if (!editProdDraft) return;
    const res = await authFetch(`/api/products/${slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: editProdDraft.name,
        nameBn: editProdDraft.nameBn,
        shortDescription: editProdDraft.shortDescription,
        description: editProdDraft.description,
        material: editProdDraft.material,
        mainImageUrl: editProdDraft.mainImageUrl,
        originalPrice: Number(editProdDraft.originalPrice),
        discountedPrice: editProdDraft.discountedPrice.trim()
          ? Number(editProdDraft.discountedPrice)
          : null,
        isNewArrival: editProdDraft.isNewArrival,
        isBestSeller: editProdDraft.isBestSeller,
        isFeatured: editProdDraft.isFeatured,
        isTrending: editProdDraft.isTrending,
        categoryId: Number(editProdDraft.categoryId),
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handleAuthError(res.status, json.error || (lang === 'bn' ? 'আপডেট ব্যর্থ হয়েছে' : 'Could not update product'));
      return;
    }
    showToast(lang === 'bn' ? 'পণ্যের তথ্য আপডেট হয়েছে' : 'Product updated');
    setEditingProdSlug(null);
    setEditProdDraft(null);
    void loadOverview(true);
  };

  const saveBanner = async (b: Banner) => {
    setBannerSavingId(b.id);
    try {
      const res = await authFetch('/api/admin/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_banner',
          id: b.id,
          placement: b.placement,
          sortOrder: b.sortOrder,
          title: b.title,
          titleBn: b.titleBn,
          subtitle: b.subtitle,
          subtitleBn: b.subtitleBn,
          ctaLabel: b.ctaLabel,
          ctaLabelBn: b.ctaLabelBn,
          ctaHref: b.ctaHref,
          imageUrl: b.imageUrl,
          isActive: b.isActive,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        handleAuthError(res.status, json.error || (lang === 'bn' ? 'ব্যানার সেভ ব্যর্থ হয়েছে' : 'Failed to update banner'));
        return;
      }
      if (Array.isArray(json.banners)) setBannerDrafts(json.banners);
      await refreshStoreConfig();
      showToast(lang === 'bn' ? 'ব্যানার হোমপেজে সেভ হয়েছে!' : 'Banner updated on storefront');
      void loadOverview(true);
    } finally {
      setBannerSavingId(null);
    }
  };

  const saveAllBanners = async () => {
    setSavingAllBanners(true);
    try {
      const res = await authFetch('/api/admin/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_all_banners',
          banners: bannerDrafts,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        handleAuthError(res.status, json.error || 'Failed to save all banners');
        return;
      }
      if (Array.isArray(json.banners)) setBannerDrafts(json.banners);
      await refreshStoreConfig();
      showToast(lang === 'bn' ? 'সব ব্যানার পরিবর্তন সেভ হয়েছে!' : 'All banner changes saved live!');
      void loadOverview(true);
    } finally {
      setSavingAllBanners(false);
    }
  };

  const toggleBannerActive = async (b: Banner) => {
    const nextBanner = { ...b, isActive: !b.isActive };
    setBannerDrafts((prev) => prev.map((item) => (item.id === b.id ? nextBanner : item)));
    await saveBanner(nextBanner);
  };

  const duplicateBanner = async (id: number) => {
    const res = await authFetch('/api/admin/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'duplicate_banner', id }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handleAuthError(res.status, json.error || 'Failed to duplicate banner');
      return;
    }
    if (Array.isArray(json.banners)) setBannerDrafts(json.banners);
    await refreshStoreConfig();
    showToast(lang === 'bn' ? 'ব্যানারের কপি তৈরি হয়েছে!' : 'Banner duplicated!');
    void loadOverview(true);
  };

  const reorderBanner = async (id: number, direction: 'up' | 'down') => {
    const res = await authFetch('/api/admin/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reorder_banner', id, direction }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handleAuthError(res.status, json.error || 'Failed to reorder banner');
      return;
    }
    if (Array.isArray(json.banners)) setBannerDrafts(json.banners);
    await refreshStoreConfig();
    showToast(lang === 'bn' ? 'ব্যানারের ক্রম পরিবর্তন হয়েছে!' : 'Banner slide order updated!');
    void loadOverview(true);
  };

  const createNewBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_banner',
        placement: newBannerPlacement,
        title: newBannerTitle || 'New Campaign',
        titleBn: newBannerTitleBn || 'নতুন কালেকশন',
        subtitle: newBannerSub,
        subtitleBn: newBannerSubBn,
        ctaLabel: newBannerCta || 'SHOP NOW',
        ctaLabelBn: newBannerCtaBn || 'কালেকশন দেখুন',
        ctaHref: newBannerHref || '/shop',
        imageUrl: newBannerImg || '/images/hero_fashion_campaign.jpg',
        isActive: newBannerActive,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handleAuthError(res.status, json.error || 'Failed to add banner');
      return;
    }
    if (Array.isArray(json.banners)) setBannerDrafts(json.banners);
    setNewBannerTitle('');
    setNewBannerTitleBn('');
    setNewBannerSub('');
    setNewBannerSubBn('');
    setNewBannerActive(true);
    setShowAddBanner(false);
    await refreshStoreConfig();
    showToast(lang === 'bn' ? 'নতুন ব্যানার / স্লাইড যোগ হয়েছে!' : 'Banner added to storefront');
    void loadOverview(true);
  };

  const deleteBanner = async (id: number) => {
    const res = await authFetch('/api/admin/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_banner', id }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handleAuthError(res.status, json.error || 'Failed to delete banner');
      return;
    }
    if (Array.isArray(json.banners)) setBannerDrafts(json.banners);
    await refreshStoreConfig();
    showToast(lang === 'bn' ? 'ব্যানার মুছে ফেলা হয়েছে' : 'Banner removed');
    void loadOverview(true);
  };

  const saveAnnouncementQuick = async () => {
    if (!settingsDraft) return;
    const res = await authFetch('/api/admin/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_settings',
        settings: {
          announcementEnabled: settingsDraft.announcementEnabled,
          announcementText: settingsDraft.announcementText,
          announcementTextBn: settingsDraft.announcementTextBn,
        },
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handleAuthError(res.status, json.error || 'Failed to update notice');
      return;
    }
    await refreshStoreConfig();
    showToast(lang === 'bn' ? 'টপ নোটিশ ব্যানার সেভ হয়েছে!' : 'Top announcement bar saved!');
    void loadOverview(true);
  };

  const restockAllLowStock = async () => {
    const res = await authFetch('/api/admin/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'restock_low_stock', amount: 10 }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handleAuthError(res.status, json.error || 'Restock failed');
      return;
    }
    showToast(
      lang === 'bn'
        ? `${json.updatedCount || 0}টি লো-স্টক ভ্যারিয়েন্টে +১০ পিস যোগ হয়েছে`
        : `Restocked ${json.updatedCount || 0} low-stock variants (+10 each)`
    );
    void loadOverview(true);
  };

  const exportCatalogCsv = () => {
    if (!data) return;
    const headers = ['SKU', 'TitleEN', 'TitleBN', 'Category', 'OriginalBDT', 'SaleBDT', 'Stock', 'Sold', 'Published'];
    const rows = data.products.map((p) => {
      const stk = p.variants.reduce((s, v) => s + (v.isActive ? v.stockQuantity : 0), 0);
      return [
        p.sku,
        `"${p.name.replace(/"/g, '""')}"`,
        `"${(p.nameBn || '').replace(/"/g, '""')}"`,
        `"${p.categoryName.replace(/"/g, '""')}"`,
        p.originalPrice,
        p.discountedPrice ?? p.originalPrice,
        stk,
        p.soldCount,
        p.isPublished ? 'YES' : 'DRAFT',
      ];
    });
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `styleora-catalog-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(lang === 'bn' ? 'পণ্য তালিকা CSV ডাউনলোড হয়েছে' : 'Catalog CSV exported');
  };

  const deleteProduct = async (p: Product) => {
    const res = await authFetch(`/api/products/${p.slug}`, { method: 'DELETE' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handleAuthError(res.status, json.error);
      return;
    }
    showToast(lang === 'bn' ? 'পণ্য মুছে ফেলা হয়েছে' : 'Product removed');
    void loadOverview(true);
  };

  const updateOrderStatus = async (orderId: number, status: OrderStatus) => {
    const res = await authFetch('/api/admin/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_status', orderId, status }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handleAuthError(res.status, json.error);
      return;
    }
    showToast(
      lang === 'bn'
        ? `অর্ডার স্ট্যাটাস আপডেট হয়েছে: ${ORDER_STATUS_META[status].bn}`
        : `Order marked ${status.replace(/_/g, ' ')}`
    );
    void loadOverview(true);
  };

  const markOrderPaid = async (order: Order) => {
    const nextStatus: OrderStatus = order.status === 'pending' ? 'confirmed' : order.status;
    const trxSuffix = order.payment?.transactionId ? ` (TrxID: ${order.payment.transactionId})` : '';
    const res = await authFetch('/api/admin/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_status',
        orderId: order.id,
        status: nextStatus,
        paymentStatus: 'paid',
        note: `Payment verified manually via ${order.paymentMethod.toUpperCase()}${trxSuffix}`,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handleAuthError(res.status, json.error);
      return;
    }
    showToast(
      lang === 'bn'
        ? `পেমেন্ট নিশ্চিত হয়েছে (${order.orderNumber})`
        : `Payment marked paid for ${order.orderNumber}`
    );
    void loadOverview(true);
  };

  const assignRider = async (orderId: number, mode: 'auto' | 'manual', staffId?: number) => {
    const res = await authFetch('/api/admin/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'assign_delivery', orderId, mode, staffId }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      handleAuthError(res.status, json.error || 'Could not assign rider');
    } else {
      showToast(lang === 'bn' ? 'ডেলিভারি রাইডার নির্ধারিত হয়েছে' : 'Delivery assignment updated');
      void loadOverview(true);
    }
  };

  const exportOrdersCsv = () => {
    if (!data) return;
    const headers = ['OrderNumber', 'Customer', 'Phone', 'District', 'Area', 'Payment', 'Status', 'TotalBDT', 'CreatedAt'];
    const rows = data.orders.map((o) => [
      o.orderNumber,
      `"${o.customerName.replace(/"/g, '""')}"`,
      o.customerPhone,
      o.district,
      o.area,
      o.paymentMethod.toUpperCase(),
      o.status,
      o.totalBdt,
      o.createdAt,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `styleora-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast(lang === 'bn' ? 'অর্ডার CSV ডাউনলোড হয়েছে' : 'Orders CSV exported');
  };

  const submitAdminClaimOrLogin = async (pinValue: string, isQuickSetup = false) => {
    setGateError('');
    setGateLoading(true);
    try {
      const endpoint = canClaimAdmin ? '/api/auth/admin-claim' : '/api/auth/login';
      const payload = canClaimAdmin
        ? { fullName: gateName, email: gateEmail, pin: pinValue }
        : { mode: 'admin_pin', pin: pinValue };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGateError(
          json.error || (lang === 'bn' ? 'অ্যাডমিন পিন সঠিক নয়।' : 'Admin authentication failed.')
        );
        return;
      }
      if (json.token) {
        setAuthToken(json.token);
      }
      setAuthSession(json.user ?? null, json.token ?? null);
      setGatePin('');
      if (isQuickSetup) {
        setGeneratedPasscode(pinValue);
      }
      setForbidden(false);
      await loadOverview(false, json.token ?? null);
      await Promise.all([refreshSession(json.token ?? null), refreshStoreConfig()]);
      showToast(
        canClaimAdmin
          ? lang === 'bn'
            ? 'স্টোর অ্যাডমিন প্যানেল চালু হয়েছে!'
            : 'Store Admin console claimed!'
          : lang === 'bn'
          ? 'স্টোর অ্যাডমিন হিসেবে লগইন সম্পন্ন।'
          : 'Signed in as Store Admin.'
      );
    } catch {
      setGateError(lang === 'bn' ? 'নেটওয়ার্ক ত্রুটি হয়েছে।' : 'Network error.');
    } finally {
      setGateLoading(false);
    }
  };

  const handleInlineAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitAdminClaimOrLogin(gatePin, false);
  };

  const handleQuickAdminSetup = async () => {
    await submitAdminClaimOrLogin('2026', true);
  };

  const handleUpdateAdminPin = async () => {
    const trimmed = newAdminPinDraft.trim();
    if (trimmed.length < 4) {
      showToast(lang === 'bn' ? 'কমপক্ষে ৪ অক্ষরের পাসকোড দিন' : 'Passcode must be at least 4 characters');
      return;
    }
    setUpdatingPin(true);
    try {
      const res = await authFetch('/api/admin/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_admin_pin', pin: trimmed }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        handleAuthError(res.status, json.error);
        return;
      }
      setGeneratedPasscode(trimmed);
      setNewAdminPinDraft('');
      showToast(lang === 'bn' ? 'অ্যাডমিন পাসকোড আপডেট হয়েছে' : 'Admin passcode updated');
    } catch {
      showToast(lang === 'bn' ? 'পাসকোড আপডেট ব্যর্থ হয়েছে' : 'Failed to update passcode');
    } finally {
      setUpdatingPin(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <div className="w-9 h-9 mx-auto rounded-full border-[3px] border-[#F1DCE6] border-t-[#D70F64] animate-spin" />
        <p className="text-sm font-medium text-[#475569]">
          {lang === 'bn' ? 'অ্যাডমিন প্যানেল লোড হচ্ছে...' : 'Loading Admin Console...'}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="rounded-full border border-[#F1DCE6] px-4 py-1.5 text-xs font-bold text-[#111827] hover:border-[#D70F64] cursor-pointer"
          >
            {lang === 'bn' ? 'পুনরায় চেষ্টা করুন' : 'Retry'}
          </button>
          <button
            type="button"
            onClick={() => {
              setLoading(false);
              setForbidden(true);
            }}
            className="rounded-full bg-[#FFF5F9] px-4 py-1.5 text-xs font-bold text-[#D70F64] hover:bg-[#FFE4EF] cursor-pointer"
          >
            {lang === 'bn' ? 'লগইন পেজে যান' : 'Open Passcode Gate'}
          </button>
        </div>
      </div>
    );
  }

  if (forbidden || !data) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
        <div className="rounded-3xl border border-[#F1DCE6] bg-white p-7 sm:p-9 shadow-sm space-y-5">
          <div className="text-center space-y-2">
            <ShieldCheck className="w-10 h-10 mx-auto text-[#D70F64]" />
            <h1 className="font-editorial text-3xl text-[#111827]">
              {lang === 'bn' ? 'স্টোর অ্যাডমিন প্যানেল' : 'Store Admin Console'}
            </h1>
            <p className="text-xs text-[#475569] leading-relaxed">
              {canClaimAdmin
                ? lang === 'bn'
                  ? 'প্রথমবার স্টোর সেটআপ: ১-ক্লিকে অ্যাডমিন প্যানেল খুলুন (ডিফল্ট পিন: 2026) অথবা নিচে নিজের পাসকোড সেট করুন।'
                  : 'First-time store owner setup: open in 1 click (default PIN: 2026) or create a custom passcode below.'
                : lang === 'bn'
                ? 'অ্যাডমিন প্যানেলে প্রবেশ করতে স্টোর পাসকোড দিন (পরিবর্তন না করে থাকলে ডিফল্ট পিন: 2026)।'
                : 'Enter your Store Admin passcode to open the Command Console (default PIN: 2026 unless changed).'}
            </p>
          </div>

          {canClaimAdmin ? (
            <button
              type="button"
              data-testid="quick-admin-btn"
              disabled={gateLoading}
              onClick={handleQuickAdminSetup}
              className="w-full rounded-full bg-[#111827] hover:bg-[#D70F64] text-white py-3.5 px-4 text-xs font-extrabold uppercase tracking-[0.12em] shadow-sm disabled:opacity-60 transition-colors cursor-pointer"
            >
              {gateLoading
                ? lang === 'bn'
                  ? 'চালু হচ্ছে...'
                  : 'Setting up...'
                : lang === 'bn'
                ? '১-ক্লিকে অ্যাডমিন খুলুন (পিন: 2026)'
                : '1-Click Open Admin (PIN: 2026)'}
            </button>
          ) : null}

          {gateError ? (
            <p className="text-xs font-medium text-[#B80B54] rounded-2xl border border-[#D70F64]/40 bg-[#FFF5F9] px-3.5 py-2.5">
              {gateError}
            </p>
          ) : null}

          <form onSubmit={handleInlineAdminSubmit} className="space-y-3.5">
            {canClaimAdmin ? (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">
                    {lang === 'bn' ? 'স্টোর মালিকের নাম' : 'Owner Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={gateName}
                    onChange={(e) => setGateName(e.target.value)}
                    className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">
                    {lang === 'bn' ? 'অ্যাডমিন ইমেইল' : 'Owner Email'}
                  </label>
                  <input
                    type="email"
                    required
                    value={gateEmail}
                    onChange={(e) => setGateEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
                  />
                </div>
              </>
            ) : null}

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {canClaimAdmin
                  ? lang === 'bn'
                    ? 'নতুন অ্যাডমিন পাসকোড দিন (কমপক্ষে ৪ অক্ষর)'
                    : 'Create Admin Passcode (min 4 chars)'
                  : lang === 'bn'
                  ? 'অ্যাডমিন পাসকোড'
                  : 'Admin Passcode'}
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  minLength={4}
                  value={gatePin}
                  onChange={(e) => setGatePin(e.target.value)}
                  placeholder={lang === 'bn' ? 'সিকিউর পাসকোড লিখুন' : 'Enter secure passcode'}
                  className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm font-mono outline-none focus:border-[#D70F64]"
                />
                <Lock className="w-3.5 h-3.5 text-[#D70F64] absolute right-3.5 top-3.5" />
              </div>
            </div>

            <button
              type="submit"
              disabled={gateLoading}
              className="w-full rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white py-3.5 text-xs font-extrabold uppercase tracking-[0.14em] shadow-sm disabled:opacity-60 transition-colors cursor-pointer"
            >
              {gateLoading
                ? lang === 'bn'
                  ? 'যাচাই হচ্ছে...'
                  : 'Verifying...'
                : canClaimAdmin
                ? lang === 'bn'
                  ? 'পাসকোড দিয়ে অ্যাডমিন চালু করুন'
                  : 'Claim Store Admin Console'
                : lang === 'bn'
                ? 'অ্যাডমিন প্যানেলে প্রবেশ করুন'
                : 'Enter Admin Console'}
            </button>
          </form>

          <p className="text-center text-xs text-[#475569]">
            <Link href="/login?next=/admin" className="text-[#D70F64] font-semibold hover:underline">
              {lang === 'bn' ? 'অথবা ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন' : 'Or sign in with email & password'}
            </Link>
          </p>
        </div>
      </div>
    );
  }

  const unreadMessagesCount = (data.customerMessages || []).filter((m) => m.status !== 'replied').length;

  const adminNavGroups: Array<{
    groupLabel: string;
    items: Array<{
      id: AdminTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
      badgeTone?: 'rose' | 'neutral';
    }>;
  }> = [
    {
      groupLabel: lang === 'bn' ? 'দৈনন্দিন কার্যক্রম' : 'Operations',
      items: [
        {
          id: 'overview',
          label: lang === 'bn' ? 'সংক্ষিপ্ত বিশ্লেষণ' : 'Overview',
          icon: LayoutDashboard,
        },
        {
          id: 'orders',
          label: lang === 'bn' ? 'অর্ডার ও রিটার্ন' : 'Orders & Returns',
          icon: ShoppingBag,
          badge: data.kpis.pendingOrdersCount > 0 ? data.kpis.pendingOrdersCount : undefined,
          badgeTone: 'rose',
        },
        {
          id: 'products',
          label: lang === 'bn' ? 'পণ্য ও স্টক' : 'Products & Stock',
          icon: Package,
          badge: data.kpis.lowStockCount > 0 ? data.kpis.lowStockCount : undefined,
          badgeTone: 'rose',
        },
        {
          id: 'fleet',
          label: lang === 'bn' ? 'ডেলিভারি টিম' : 'Delivery Fleet',
          icon: Truck,
          badge: data.deliveryStaff.length,
          badgeTone: 'neutral',
        },
      ],
    },
    {
      groupLabel: lang === 'bn' ? 'স্টোর ও ক্রেতা' : 'Storefront',
      items: [
        {
          id: 'marketing',
          label: lang === 'bn' ? 'ব্যানার ও কুপন' : 'Banners & Promos',
          icon: Megaphone,
        },
        {
          id: 'community',
          label: lang === 'bn' ? 'রিভিউ, মেসেজ ও ইউজার' : 'Reviews & Users',
          icon: Users,
          badge: unreadMessagesCount > 0 ? unreadMessagesCount : undefined,
          badgeTone: 'rose',
        },
      ],
    },
    {
      groupLabel: lang === 'bn' ? 'SEO ও গ্রোথ' : 'SEO & Growth',
      items: [
        {
          id: 'seo',
          label: lang === 'bn' ? 'SEO ও অ্যানালিটিক্স' : 'SEO & Analytics',
          icon: BarChart3,
        },
      ],
    },
    {
      groupLabel: lang === 'bn' ? 'সেটিংস ও ইন্টিগ্রেশন' : 'Configuration',
      items: [
        {
          id: 'settings',
          label: lang === 'bn' ? 'স্টোর, ম্যাপ ও পেমেন্ট' : 'Store, Map & Payments',
          icon: Store,
        },
        {
          id: 'integrations',
          label: lang === 'bn' ? 'API, SMTP, ওয়েববুক ও AI' : 'Backend, SMTP & API',
          icon: Webhook,
        },
      ],
    },
  ];

  const activeTabMeta = adminNavGroups
    .flatMap((g) => g.items)
    .find((item) => item.id === tab);

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-6 sm:py-8 space-y-6">
      {generatedPasscode ? (
        <div className="rounded-2xl border border-[#D70F64]/30 bg-[#FFF5F9] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm font-semibold text-[#111827]">
            {lang === 'bn'
              ? `আপনার অ্যাডমিন পাসকোড সেট করা হয়েছে: `
              : `Your Store Admin passcode is active: `}
            <span className="font-mono font-bold text-[#D70F64] bg-white px-2.5 py-0.5 rounded-lg border border-[#F1DCE6] select-all">
              {generatedPasscode}
            </span>
          </p>
          <button
            type="button"
            onClick={() => setGeneratedPasscode(null)}
            className="text-xs font-bold text-[#D70F64] hover:underline cursor-pointer"
          >
            {lang === 'bn' ? 'বন্ধ করুন' : 'Dismiss'}
          </button>
        </div>
      ) : null}

      {/* Top Workspace Contract Bar */}
      <div className="rounded-2xl border border-[#F1DCE6] bg-white px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
            <span>{lang === 'bn' ? 'স্টোর অ্যাডমিন' : 'STYLEORA Admin'}</span>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="font-semibold text-[#D70F64]">{activeTabMeta?.label}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{(user?.role || 'admin').replace(/_/g, ' ')}</span>
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl text-[#111827] mt-0.5">
            {activeTabMeta?.label || (lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Store Console')}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F1DCE6] px-3.5 py-2 text-xs font-semibold text-[#111827] hover:border-[#D70F64] hover:text-[#D70F64] whitespace-nowrap transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'স্টোর দেখুন' : 'View Store'}</span>
          </Link>
          <button
            type="button"
            onClick={exportOrdersCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F1DCE6] px-3.5 py-2 text-xs font-semibold text-[#111827] hover:border-[#D70F64] hover:text-[#D70F64] cursor-pointer whitespace-nowrap transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'অর্ডার CSV' : 'Orders CSV'}</span>
          </button>
          <button
            type="button"
            disabled={syncing}
            onClick={async () => {
              const ok = await loadOverview(true);
              if (ok) {
                showToast(lang === 'bn' ? 'অ্যাডমিন ডেটা আপডেট হয়েছে' : 'Admin data synced');
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D70F64] hover:bg-[#B80B54] text-white px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-70 whitespace-nowrap transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Sync'}</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              setForbidden(true);
              setData(null);
              hasDataRef.current = false;
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F1DCE6] px-3.5 py-2 text-xs font-semibold text-[#475569] hover:border-[#D70F64] hover:text-[#D70F64] cursor-pointer whitespace-nowrap transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'লগআউট' : 'Sign Out'}</span>
          </button>
        </div>
      </div>

      {/* SaaS Workspace Split: Left Navigation Rail + Main Viewport */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside
          aria-label="Admin sections"
          className="w-full lg:w-60 shrink-0 lg:sticky lg:top-20 rounded-2xl border border-[#F1DCE6] bg-white p-3"
        >
          {/* Mobile horizontal nav */}
          <div role="tablist" aria-label="Admin navigation" className="flex lg:hidden gap-1.5 overflow-x-auto pb-1">
            {adminNavGroups.flatMap((g) => g.items).map((item) => {
              const Icon = item.icon;
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  data-testid={`admin-mobile-nav-${item.id}`}
                  aria-selected={isActive}
                  onClick={() => selectTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-[#D70F64] text-white'
                      : 'bg-[#FFF5F9] text-[#475569] hover:text-[#111827]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                  {item.badge !== undefined ? (
                    <span className={`font-mono tabular-nums text-[10px] font-bold ${isActive ? 'text-white/90' : 'text-[#D70F64]'}`}>
                      ({item.badge})
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Desktop grouped sidebar */}
          <nav role="tablist" aria-label="Admin sidebar navigation" className="hidden lg:block space-y-4">
            {adminNavGroups.map((group) => (
              <div key={group.groupLabel} className="space-y-1">
                <p className="px-2.5 text-[11px] font-semibold text-[#64748B]">
                  {group.groupLabel}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        data-testid={`admin-nav-${item.id}`}
                        aria-selected={isActive}
                        onClick={() => selectTab(item.id)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#D70F64] text-white shadow-xs'
                            : 'text-[#334155] hover:bg-[#FFF5F9] hover:text-[#111827]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge !== undefined ? (
                          <span
                            className={`font-mono tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : item.badgeTone === 'rose'
                                ? 'bg-[#FFF5F9] text-[#D70F64]'
                                : 'text-[#64748B]'
                            }`}
                          >
                            {item.badge}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        <div className="flex-1 min-w-0 w-full space-y-8">
      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' ? (
        <div className="space-y-6">
          {/* Quick Actions & Live Attention Strip */}
          <div className="rounded-2xl border border-[#F1DCE6] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#111827]">
              {lang === 'bn' ? 'দ্রুত কাজ শুরু করুন' : 'Quick Store Actions'}
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  selectTab('products');
                  setShowAddProduct(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D70F64] hover:bg-[#B80B54] text-white px-3.5 py-2 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
              >
                <Package className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'নতুন পোশাক যোগ' : 'Add Product'}
              </button>
              <button
                type="button"
                data-testid="overview-quick-banners"
                onClick={() => {
                  selectTab('marketing');
                  setShowAddBanner(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#111827] hover:bg-[#D70F64] text-white px-3.5 py-2 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'ব্যানার ও স্লাইডার' : 'Manage Banners'}
              </button>
              <button
                type="button"
                onClick={() => selectTab('settings')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F1DCE6] hover:border-[#D70F64] bg-[#FFF5F9] text-[#111827] px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-[#D70F64]" />
                {lang === 'bn' ? 'স্টোর ম্যাপ ও সেটিংস' : 'Store Map & Settings'}
              </button>
              <button
                type="button"
                onClick={() => void restockAllLowStock()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F1DCE6] hover:border-[#D70F64] bg-white text-[#111827] px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-[#D70F64]" />
                {lang === 'bn' ? 'লো-স্টক +১০ রি-স্টক' : 'Restock Low (+10)'}
              </button>
            </div>
          </div>

          {/* Actionable Attention Inbox */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => {
                setOrderFilter('pending');
                selectTab('orders');
              }}
              className="text-left rounded-2xl border border-[#F1DCE6] bg-white hover:border-[#D70F64] p-4 transition-colors cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-xs font-medium text-[#64748B]">
                  {lang === 'bn' ? 'অপেক্ষমান ডেলিভারি' : 'Pending Orders'}
                </p>
                <p className="font-mono tabular-nums text-2xl font-bold text-[#111827] mt-0.5">
                  {data.kpis.pendingOrdersCount}
                </p>
              </div>
              <span className="text-xs font-bold text-[#D70F64] inline-flex items-center gap-1 shrink-0">
                {lang === 'bn' ? 'পাঠান' : 'Dispatch'} <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setProductFilter('low_stock');
                selectTab('products');
              }}
              className="text-left rounded-2xl border border-[#F1DCE6] bg-white hover:border-[#D70F64] p-4 transition-colors cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-xs font-medium text-[#64748B]">
                  {lang === 'bn' ? 'কম স্টক ভ্যারিয়েন্ট' : 'Low Stock Alerts'}
                </p>
                <p className="font-mono tabular-nums text-2xl font-bold text-[#111827] mt-0.5">
                  {data.kpis.lowStockCount}
                </p>
              </div>
              <span className="text-xs font-bold text-[#D70F64] inline-flex items-center gap-1 shrink-0">
                {lang === 'bn' ? 'স্টক দেখুন' : 'View Stock'} <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => selectTab('community')}
              className="text-left rounded-2xl border border-[#F1DCE6] bg-white hover:border-[#D70F64] p-4 transition-colors cursor-pointer flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-xs font-medium text-[#64748B]">
                  {lang === 'bn' ? 'অপঠিত ক্রেতা মেসেজ' : 'Unread Messages'}
                </p>
                <p className="font-mono tabular-nums text-2xl font-bold text-[#111827] mt-0.5">
                  {unreadMessagesCount}
                </p>
              </div>
              <span className="text-xs font-bold text-[#D70F64] inline-flex items-center gap-1 shrink-0">
                {lang === 'bn' ? 'দেখুন' : 'Open Inbox'} <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: lang === 'bn' ? 'মোট বিক্রি' : 'Total Revenue', value: formatBdt(data.kpis.totalRevenueBdt, lang) },
              { label: lang === 'bn' ? 'মোট অর্ডার' : 'Total Orders', value: data.kpis.totalOrders },
              { label: lang === 'bn' ? 'অপেক্ষমান অর্ডার' : 'Pending Dispatch', value: data.kpis.pendingOrdersCount },
              { label: lang === 'bn' ? 'মোট পণ্য' : 'Catalog SKUs', value: data.kpis.totalProducts },
              { label: lang === 'bn' ? 'ক্রেতা সংখ্যা' : 'Customers', value: data.kpis.totalCustomers },
              { label: lang === 'bn' ? 'লো-স্টক এলার্ট' : 'Low Stock Alerts', value: data.kpis.lowStockCount },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-4">
                <p className="text-xs font-medium text-[#475569]">{card.label}</p>
                <p className="font-mono tabular-nums text-xl font-bold text-[#111827] mt-1">{card.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 rounded-3xl border border-[#F1DCE6] p-5 bg-white">
              <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64] mb-4">
                {lang === 'bn' ? 'মাসিক বিক্রির হিসাব (টাকা)' : 'Monthly Fashion Sales Trajectory (BDT)'}
              </h2>
              <div className="h-64 w-full">
                <AdminRevenueChart
                  data={data.monthlySeries}
                  seriesName={lang === 'bn' ? 'বিক্রি (৳)' : 'Revenue (BDT)'}
                />
              </div>
            </div>

            <div className="lg:col-span-6 rounded-3xl border border-[#F1DCE6] p-5 bg-[#FFF5F9] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs uppercase tracking-wider font-extrabold flex items-center gap-1.5 text-[#D70F64]">
                  <TrendingUp className="w-4 h-4" />{' '}
                  {lang === 'bn' ? 'শীর্ষ বিক্রিত পোশাকসমূহ' : 'Top Selling Garments (Best Sellers)'}
                </h2>
                <span className="text-[11px] font-mono font-bold text-[#475569]">
                  {lang === 'bn' ? 'বিক্রি ও আয়' : 'Units Sold & Revenue'}
                </span>
              </div>
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {(data.topSellingProducts || []).map((tp, idx) => (
                  <div
                    key={tp.id}
                    className="bg-white rounded-2xl border border-[#F1DCE6] p-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-[#D70F64] text-white font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                        #{idx + 1}
                      </span>
                      <img
                        src={tp.mainImageUrl}
                        alt={tp.name}
                        className="w-10 h-12 rounded-lg object-cover bg-[#FFF5F9] shrink-0"
                      />
                      <div className="min-w-0">
                        <Link href={`/products/${tp.slug}`} className="font-bold text-[#111827] hover:text-[#D70F64] truncate block">
                          {tp.name}
                        </Link>
                        <p className="text-[11px] font-mono text-[#475569]">
                          {tp.sku} · {lang === 'bn' ? 'স্টক:' : 'Stock:'} {tp.totalStock} {lang === 'bn' ? 'পিস' : 'pcs'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="inline-block rounded-full bg-[#FFF5F9] border border-[#F1DCE6] px-2.5 py-0.5 font-mono font-bold text-[#D70F64]">
                        {tp.soldCount} {lang === 'bn' ? 'বিক্রি' : 'sold'}
                      </span>
                      <p className="font-mono font-bold text-[#111827] mt-1">
                        {formatBdt(tp.revenueBdt, lang)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-3xl border border-[#F1DCE6] p-5 bg-[#FFF5F9] space-y-3">
              <h2 className="text-xs uppercase tracking-wider font-extrabold flex items-center gap-1.5 text-[#D70F64]">
                <AlertTriangle className="w-4 h-4" />{' '}
                {lang === 'bn' ? 'লো-স্টক এলার্ট (সাইজ ও কালার অনুযায়ী)' : 'Low Stock Inventory Alerts (Per Size & Color)'}
              </h2>
              {data.lowStockVariants.length === 0 ? (
                <p className="text-xs text-[#475569]">
                  {lang === 'bn' ? 'সব ভ্যারিয়েন্টে পর্যাপ্ত স্টক রয়েছে।' : 'All product variants have healthy stock levels.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {data.lowStockVariants.map((v) => (
                    <div
                      key={v.variantId}
                      className="bg-white rounded-2xl border border-[#F1DCE6] p-3.5 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#111827]">{v.productName}</p>
                        <p className="text-[#475569] font-mono mt-0.5">
                          {v.sku} · {v.color} / {v.size}
                        </p>
                      </div>
                      <span className="font-mono font-extrabold text-[#D70F64] bg-[#FFF5F9] px-2.5 py-1 rounded-full">
                        {v.stockQuantity} {lang === 'bn' ? 'বাকি' : 'left'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5">
              <QrCodeCard
                value={originUrl}
                title={`${data.settings.brandName} Storefront QR`}
                titleBn={`${data.settings.brandName} স্টোর QR স্ট্যান্ড`}
                subtitle="Print or include on your courier parcels and online storefront flyers."
                subtitleBn="কুরিয়ার প্যাকেট ও অনলাইন স্টোর শেয়ারিংয়ের জন্য ডাউনলোড করুন।"
                downloadFileName="styleora-storefront-qr.png"
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 2: PRODUCTS & VARIANTS */}
      {tab === 'products' ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
              {lang === 'bn'
                ? 'পণ্য পরিচালনা এবং সাইজ ও কালার ভিত্তিক স্টক নিয়ন্ত্রণ'
                : 'Manage Catalog & Per-Size / Per-Color Inventory'}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={exportCatalogCsv}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F1DCE6] bg-white hover:border-[#D70F64] text-[#111827] px-4 py-2 text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#D70F64]" />
                {lang === 'bn' ? 'ক্যাটালগ CSV' : 'Catalog CSV'}
              </button>
              <button
                type="button"
                data-testid="restock-low-btn"
                onClick={() => void restockAllLowStock()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D70F64] bg-[#FFF5F9] hover:bg-[#FFE4EF] text-[#D70F64] px-4 py-2 text-xs font-bold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'লো-স্টক +১০ রিস্টক' : 'Restock Low (+10)'}
              </button>
              <button
                type="button"
                onClick={() => setShowAddProduct((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-5 py-2.5 text-xs uppercase tracking-wider font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />{' '}
                {showAddProduct
                  ? lang === 'bn'
                    ? 'ফর্ম বন্ধ করুন'
                    : 'Close Form'
                  : lang === 'bn'
                  ? 'নতুন পণ্য যোগ করুন'
                  : 'Add Fashion Product'}
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#D70F64] absolute left-3 top-2.5" />
              <input
                type="text"
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder={lang === 'bn' ? 'পণ্যের নাম বা SKU দিয়ে খুঁজুন...' : 'Search products by name or SKU...'}
                className="w-full rounded-xl border border-[#F1DCE6] bg-white pl-9 pr-3 py-1.5 text-xs outline-none focus:border-[#D70F64]"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', lang === 'bn' ? 'সব পণ্য' : 'All Products'],
                  ['low_stock', lang === 'bn' ? 'লো-স্টক' : 'Low Stock'],
                  ['draft', lang === 'bn' ? 'ড্রাফট' : 'Drafts'],
                ] as const
              ).map(([fk, label]) => (
                <button
                  key={fk}
                  type="button"
                  onClick={() => setProductFilter(fk)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                    productFilter === fk
                      ? 'bg-[#D70F64] text-white'
                      : 'bg-white text-[#475569] border border-[#F1DCE6]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {showAddProduct ? (
            <form onSubmit={handleCreateProduct} className="rounded-3xl border border-[#D70F64]/30 bg-[#FFF5F9] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-editorial text-2xl text-[#111827]">
                  {lang === 'bn' ? 'নতুন পোশাক প্রকাশ করুন' : 'Publish New Product'}
                </h3>
                <button
                  type="button"
                  data-testid="ai-write-copy-btn"
                  disabled={aiAssisting}
                  onClick={async () => {
                    if (pName.trim().length < 2) {
                      showToast(
                        lang === 'bn'
                          ? 'প্রথমে পণ্যের ইংরেজি নাম লিখুন'
                          : 'Enter a product title first'
                      );
                      return;
                    }
                    setAiAssisting(true);
                    try {
                      const selectedCat = data.categories.find((c) => c.id === pCategoryId);
                      const res = await authFetch('/api/ai/admin-assist', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          productName: pName.trim(),
                          category: selectedCat?.name || pAudience,
                          material: pMaterial || '100% Cotton',
                          priceBdt: Number(pDiscPrice || pOrigPrice || 1890),
                        }),
                      });
                      const aiJson = await res.json().catch(() => ({}));
                      if (!res.ok) {
                        showToast(aiJson.error || 'AI copywriting unavailable');
                        return;
                      }
                      if (aiJson.nameBn) setPNameBn(aiJson.nameBn);
                      if (aiJson.shortDescription) setPShort(aiJson.shortDescription);
                      if (aiJson.description) setPDesc(aiJson.description);
                      showToast(
                        lang === 'bn'
                          ? 'AI দিয়ে বাংলা নাম ও বিবরণ তৈরি হয়েছে!'
                          : 'Generated Bangla title & merchandising copy with AI!'
                      );
                    } finally {
                      setAiAssisting(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] hover:bg-[#D70F64] disabled:opacity-60 text-white px-4 py-2 text-xs font-bold cursor-pointer transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F9C823]" />
                  <span>
                    {aiAssisting
                      ? lang === 'bn'
                        ? 'AI লিখছে...'
                        : 'Writing...'
                      : lang === 'bn'
                      ? 'AI দিয়ে বাংলা নাম ও বিবরণ লিখুন'
                      : 'AI Write Bangla & Copy'}
                  </span>
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-[#475569] font-semibold mb-1">Product Name (EN) *</label>
                  <input
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="e.g. Dhaka Loom Linen Shirt"
                    className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-sm outline-none focus:border-[#D70F64]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#475569] font-semibold mb-1">
                    {lang === 'bn' ? 'পণ্যের বাংলা নাম *' : 'Bangla Name'}
                  </label>
                  <input
                    type="text"
                    value={pNameBn}
                    onChange={(e) => setPNameBn(e.target.value)}
                    placeholder="লিনেন ক্যাজুয়াল শার্ট"
                    className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-sm outline-none focus:border-[#D70F64]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#475569] font-semibold mb-1">Base SKU *</label>
                  <input
                    type="text"
                    required
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value)}
                    placeholder="STY-SHT-099"
                    className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-sm font-mono uppercase outline-none focus:border-[#D70F64]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs text-[#475569] font-semibold mb-1">
                    {lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}
                  </label>
                  <select
                    value={pCategoryId}
                    onChange={(e) => setPCategoryId(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-sm outline-none focus:border-[#D70F64]"
                  >
                    {data.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'bn' && c.nameBn ? c.nameBn : c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#475569] font-semibold mb-1">
                    {lang === 'bn' ? 'কাদের জন্য' : 'Target Audience'}
                  </label>
                  <select
                    value={pAudience}
                    onChange={(e) => setPAudience(e.target.value as typeof pAudience)}
                    className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-sm outline-none focus:border-[#D70F64]"
                  >
                    <option value="men">Men / পুরুষ</option>
                    <option value="women">Women / নারী</option>
                    <option value="kids">Kids / শিশু</option>
                    <option value="boys">Boys</option>
                    <option value="girls">Girls</option>
                    <option value="unisex">Unisex</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#475569] font-semibold mb-1">
                    {lang === 'bn' ? 'আসল দাম (৳) *' : 'Original Price (৳) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={100}
                    value={pOrigPrice}
                    onChange={(e) => setPOrigPrice(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-sm font-mono outline-none focus:border-[#D70F64]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#475569] font-semibold mb-1">
                    {lang === 'bn' ? 'ছাড়ের পর দাম (৳)' : 'Discounted Price (৳)'}
                  </label>
                  <input
                    type="number"
                    value={pDiscPrice}
                    onChange={(e) => setPDiscPrice(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-sm font-mono outline-none focus:border-[#D70F64]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#475569] font-semibold mb-1">
                    {lang === 'bn' ? 'সংক্ষিপ্ত বিবরণ *' : 'Short Description *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={pShort}
                    onChange={(e) => setPShort(e.target.value)}
                    className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-sm outline-none focus:border-[#D70F64]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#475569] font-semibold mb-1">
                    {lang === 'bn' ? 'কাপড়ের মান / ফ্যাব্রিক' : 'Material & Fabric'}
                  </label>
                  <input
                    type="text"
                    value={pMaterial}
                    onChange={(e) => setPMaterial(e.target.value)}
                    className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-sm outline-none focus:border-[#D70F64]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#475569] font-semibold mb-1">
                  {lang === 'bn' ? 'বিস্তারিত বিবরণ *' : 'Full Editorial Description *'}
                </label>
                <textarea
                  rows={2}
                  required
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-sm outline-none focus:border-[#D70F64]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#475569] font-semibold mb-1">
                    {lang === 'bn' ? 'মূল ছবি URL বা আপলোড করুন' : 'Main Product Image URL or Supabase Upload'}
                  </label>
                  <div className="flex items-center gap-2">
                    {pImageUrl ? (
                      <img
                        src={pImageUrl}
                        alt="Main preview"
                        className="w-10 h-10 rounded-lg object-cover border border-[#F1DCE6] bg-white shrink-0"
                      />
                    ) : null}
                    <input
                      type="text"
                      value={pImageUrl}
                      onChange={(e) => setPImageUrl(e.target.value)}
                      className="flex-1 rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs font-mono outline-none focus:border-[#D70F64]"
                    />
                    <label className="rounded-xl border border-[#D70F64] bg-white px-3 py-2 text-xs font-bold text-[#D70F64] uppercase cursor-pointer inline-flex items-center gap-1 hover:bg-[#FFF5F9]">
                      <Upload className="w-3.5 h-3.5" /> {uploadingImg ? '...' : lang === 'bn' ? 'আপলোড' : 'Upload'}
                      <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[#475569] font-semibold mb-1">
                    {lang === 'bn' ? 'প্রতি সাইজ/কালারে প্রাথমিক স্টক (পিস)' : 'Initial Stock Per Variant'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pDefaultStock}
                    onChange={(e) => setPDefaultStock(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-sm font-mono outline-none focus:border-[#D70F64]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs text-[#475569] font-semibold">
                    {lang === 'bn'
                      ? `অতিরিক্ত গ্যালারি ছবি (${pGalleryUrls.length})`
                      : `Additional Gallery Images (${pGalleryUrls.length})`}
                  </label>
                  <label className="rounded-xl border border-[#F1DCE6] bg-white px-3 py-1 text-[11px] font-bold uppercase cursor-pointer inline-flex items-center gap-1 hover:border-[#D70F64]">
                    <Upload className="w-3 h-3" /> {lang === 'bn' ? 'গ্যালারি ছবি দিন' : 'Add Gallery Photos'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleGalleryUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                {pGalleryUrls.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {pGalleryUrls.map((url, idx) => (
                      <div key={idx} className="relative w-14 h-16 rounded-xl overflow-hidden border border-[#F1DCE6] bg-white">
                        <img src={url} alt={`Gallery ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setPGalleryUrls((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute -top-1.5 -right-1.5 bg-[#D70F64] text-white text-[9px] w-4 h-4 rounded-full"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-[#475569] font-semibold mb-1.5">
                    {lang === 'bn' ? 'সাইজ বাছাই করুন' : 'Select Sizes'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {[...ADULT_SIZES, ...KIDS_SIZES].map((sz) => {
                      const active = pSizes.includes(sz);
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() =>
                            setPSizes((prev) =>
                              prev.includes(sz) ? prev.filter((x) => x !== sz) : [...prev, sz]
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-mono border cursor-pointer ${
                            active ? 'bg-[#D70F64] text-white border-[#D70F64]' : 'bg-white border-[#F1DCE6]'
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-[#475569] font-semibold mb-1.5">
                    {lang === 'bn' ? 'কালার বাছাই করুন' : 'Select Colors'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {STANDARD_COLORS.map((c) => {
                      const active = pColors.includes(c.name);
                      return (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() =>
                            setPColors((prev) =>
                              prev.includes(c.name) ? prev.filter((x) => x !== c.name) : [...prev, c.name]
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs border cursor-pointer ${
                            active ? 'bg-[#D70F64] text-white border-[#D70F64]' : 'bg-white border-[#F1DCE6]'
                          }`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <button type="submit" className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-7 py-3 text-xs uppercase tracking-wider font-bold cursor-pointer">
                {lang === 'bn' ? 'সেভ করে পাবলিশ করুন' : 'Save & Publish Product'}
              </button>
            </form>
          ) : null}

          <div className="space-y-4">
            {data.products
              .filter((prod) => {
                const q = productQuery.trim().toLowerCase();
                if (q) {
                  const hay = `${prod.name} ${prod.nameBn || ''} ${prod.sku} ${prod.categoryName}`.toLowerCase();
                  if (!hay.includes(q)) return false;
                }
                if (productFilter === 'draft') return !prod.isPublished;
                if (productFilter === 'low_stock') {
                  return prod.variants.some((v) => v.isActive && v.stockQuantity <= v.lowStockThreshold);
                }
                return true;
              })
              .map((prod) => {
              const totalProductStock = prod.variants.reduce(
                (sum, v) => sum + (v.isActive ? v.stockQuantity : 0),
                0
              );
              const isEditingThis = editingProdSlug === prod.slug && editProdDraft;
              return (
                <div key={prod.id} className="rounded-2xl border border-[#F1DCE6] bg-white p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-4">
                      <img src={prod.mainImageUrl} alt={prod.name} className="w-14 h-18 rounded-xl object-cover bg-[#FFF5F9]" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-[#111827]">
                            {lang === 'bn' && prod.nameBn ? prod.nameBn : prod.name}
                          </h3>
                          <span className="font-mono text-[11px] text-[#475569]">{prod.sku}</span>
                          <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FFF5F9] text-[#D70F64]">
                            {lang === 'bn' ? `স্টক: ${totalProductStock}টি · বিক্রি ${prod.soldCount}` : `Total: ${totalProductStock} pcs · ${prod.soldCount} sold`}
                          </span>
                        </div>
                        <p className="text-xs text-[#475569] mt-0.5">
                          {prod.categoryName} · {formatBdt(prod.discountedPrice ?? prod.originalPrice, lang)}
                          {prod.discountPercentage > 0 ? ` (-${prod.discountPercentage}%)` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditProduct(prod)}
                        className="px-3 py-1.5 rounded-full text-xs uppercase font-bold border border-[#D70F64] text-[#D70F64] hover:bg-[#FFF5F9] cursor-pointer"
                      >
                        {isEditingThis ? (lang === 'bn' ? 'বন্ধ' : 'Close') : (lang === 'bn' ? 'এডিট' : 'Edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleProductPublish(prod)}
                        className={`px-3 py-1.5 rounded-full text-xs uppercase font-bold border cursor-pointer ${
                          prod.isPublished ? 'border-emerald-600 text-emerald-700 bg-emerald-50' : 'border-[#F1DCE6] text-[#475569]'
                        }`}
                      >
                        {prod.isPublished ? (lang === 'bn' ? 'লাইভ' : 'Published') : (lang === 'bn' ? 'ড্রাফট' : 'Draft')}
                      </button>
                      <Link
                        href={`/products/${prod.slug}`}
                        className="px-3 py-1.5 rounded-full text-xs uppercase font-bold border border-[#F1DCE6] inline-flex items-center gap-1 hover:border-[#D70F64]"
                      >
                        {lang === 'bn' ? 'দেখুন' : 'View'} <ExternalLink className="w-3 h-3" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => void deleteProduct(prod)}
                        className="p-1.5 text-[#475569] hover:text-[#D70F64] cursor-pointer"
                        aria-label={`Delete ${prod.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {isEditingThis ? (
                    <form
                      onSubmit={(e) => void saveEditProduct(e, prod.slug)}
                      className="rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
                    >
                      <div>
                        <label className="block font-semibold text-[#475569] mb-1">Title (EN)</label>
                        <input
                          type="text"
                          required
                          value={editProdDraft.name}
                          onChange={(e) => setEditProdDraft({ ...editProdDraft, name: e.target.value })}
                          className="w-full rounded-xl border border-[#F1DCE6] bg-white px-2.5 py-1.5"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#475569] mb-1">বাংলা নাম</label>
                        <input
                          type="text"
                          required
                          value={editProdDraft.nameBn}
                          onChange={(e) => setEditProdDraft({ ...editProdDraft, nameBn: e.target.value })}
                          className="w-full rounded-xl border border-[#F1DCE6] bg-white px-2.5 py-1.5"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#475569] mb-1">
                          {lang === 'bn' ? 'আসল / ছাড় মূল্য (৳)' : 'Original / Sale Price (৳)'}
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="number"
                            required
                            min={50}
                            value={editProdDraft.originalPrice}
                            onChange={(e) => setEditProdDraft({ ...editProdDraft, originalPrice: Number(e.target.value) })}
                            className="w-1/2 rounded-xl border border-[#F1DCE6] bg-white px-2 py-1.5 font-mono"
                          />
                          <input
                            type="number"
                            value={editProdDraft.discountedPrice}
                            placeholder="Sale ৳"
                            onChange={(e) => setEditProdDraft({ ...editProdDraft, discountedPrice: e.target.value })}
                            className="w-1/2 rounded-xl border border-[#F1DCE6] bg-white px-2 py-1.5 font-mono"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block font-semibold text-[#475569] mb-1">
                          {lang === 'bn' ? 'ক্যাটাগরি ও ফ্যাব্রিক' : 'Category & Material'}
                        </label>
                        <select
                          value={editProdDraft.categoryId}
                          onChange={(e) => setEditProdDraft({ ...editProdDraft, categoryId: Number(e.target.value) })}
                          className="w-full rounded-xl border border-[#F1DCE6] bg-white px-2.5 py-1.5"
                        >
                          {data.categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {lang === 'bn' && c.nameBn ? c.nameBn : c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block font-semibold text-[#475569] mb-1">
                          {lang === 'bn' ? 'ছবি পরিবর্তন (URL বা আপলোড)' : 'Product Photo (URL or Upload)'}
                        </label>
                        <div className="flex items-center gap-2">
                          <img
                            src={editProdDraft.mainImageUrl}
                            alt={editProdDraft.name}
                            className="w-9 h-9 rounded-lg object-cover border border-[#F1DCE6] bg-white shrink-0"
                          />
                          <input
                            type="text"
                            value={editProdDraft.mainImageUrl}
                            onChange={(e) => setEditProdDraft({ ...editProdDraft, mainImageUrl: e.target.value })}
                            className="flex-1 rounded-xl border border-[#F1DCE6] bg-white px-2.5 py-1.5 font-mono"
                          />
                          <label className="rounded-xl border border-[#D70F64] bg-white px-2.5 py-1.5 font-bold text-[#D70F64] cursor-pointer inline-flex items-center gap-1 hover:bg-[#FFF5F9]">
                            <Upload className="w-3 h-3" /> {uploadingImg ? '...' : lang === 'bn' ? 'আপলোড' : 'Upload'}
                            <input type="file" accept="image/*" onChange={handleEditImageUpload} className="hidden" />
                          </label>
                        </div>
                      </div>

                      <div className="sm:col-span-2 flex flex-wrap items-end justify-between gap-2">
                        <div className="flex flex-wrap gap-3">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editProdDraft.isNewArrival}
                              onChange={(e) => setEditProdDraft({ ...editProdDraft, isNewArrival: e.target.checked })}
                              className="accent-[#D70F64]"
                            />
                            {lang === 'bn' ? 'নতুন' : 'New'}
                          </label>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editProdDraft.isFeatured}
                              onChange={(e) => setEditProdDraft({ ...editProdDraft, isFeatured: e.target.checked })}
                              className="accent-[#D70F64]"
                            />
                            {lang === 'bn' ? 'ফিচার্ড' : 'Featured'}
                          </label>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editProdDraft.isTrending}
                              onChange={(e) => setEditProdDraft({ ...editProdDraft, isTrending: e.target.checked })}
                              className="accent-[#D70F64]"
                            />
                            {lang === 'bn' ? 'ট্রেন্ডিং' : 'Trending'}
                          </label>
                        </div>
                        <button
                          type="submit"
                          className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-5 py-2 font-bold uppercase cursor-pointer"
                        >
                          {lang === 'bn' ? 'আপডেট সেভ' : 'Save Update'}
                        </button>
                      </div>
                    </form>
                  ) : null}

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[#FFF5F9]">
                    {prod.variants.map((v) => {
                      const isLow = v.stockQuantity <= v.lowStockThreshold;
                      return (
                        <div
                          key={v.id}
                          className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-mono flex items-center gap-2 ${
                            isLow
                              ? 'border-[#D70F64] bg-[#FFF5F9] text-[#D70F64]'
                              : 'border-[#F1DCE6] bg-[#FAFAFC] text-[#111827]'
                          }`}
                        >
                          <span className="font-semibold">
                            {v.color} / {v.size}
                          </span>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                void updateVariantStock(prod.slug, v.id, Math.max(0, v.stockQuantity - 1))
                              }
                              aria-label={`Decrease stock for ${v.color} ${v.size}`}
                              className="w-5 h-5 rounded-md border border-[#F1DCE6] bg-white hover:bg-[#D70F64] hover:text-white flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <input
                              type="number"
                              min={0}
                              key={`${v.id}-${v.stockQuantity}`}
                              defaultValue={v.stockQuantity}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  e.currentTarget.blur();
                                }
                              }}
                              onBlur={(e) => {
                                const val = Math.max(0, Number(e.target.value));
                                if (val !== v.stockQuantity) {
                                  void updateVariantStock(prod.slug, v.id, val);
                                }
                              }}
                              className="w-11 rounded-md border border-[#F1DCE6] bg-white px-1 py-0.5 text-center font-bold text-[#111827]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                void updateVariantStock(prod.slug, v.id, v.stockQuantity + 1)
                              }
                              aria-label={`Increase stock for ${v.color} ${v.size}`}
                              className="w-5 h-5 rounded-md border border-[#F1DCE6] bg-white hover:bg-[#D70F64] hover:text-white flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          {isLow ? <span className="text-[9px] font-extrabold uppercase">Low</span> : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* TAB 3: ORDERS & RETURNS */}
      {tab === 'orders' ? (
        <div className="space-y-8">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
                {lang === 'bn' ? 'অর্ডার তালিকা ও ডেলিভারি নিয়ন্ত্রণ' : 'Orders & Fulfillment'}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#D70F64] absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={orderQuery}
                    onChange={(e) => setOrderQuery(e.target.value)}
                    placeholder={lang === 'bn' ? 'অর্ডার / ফোন খুঁজুন...' : 'Order # or phone...'}
                    className="rounded-full border border-[#F1DCE6] bg-white pl-8 pr-3 py-1.5 text-xs outline-none focus:border-[#D70F64]"
                  />
                </div>
                {(
                  [
                    ['all', lang === 'bn' ? 'সব' : 'All'],
                    ['pending', lang === 'bn' ? 'অপেক্ষমান' : 'Pending'],
                    ['confirmed', lang === 'bn' ? 'নিশ্চিত' : 'Confirmed'],
                    ['out_for_delivery', lang === 'bn' ? 'ডেলিভারির পথে' : 'Out for Delivery'],
                    ['delivered', lang === 'bn' ? 'সম্পন্ন' : 'Delivered'],
                  ] as const
                ).map(([st, label]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOrderFilter(st)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer ${
                      orderFilter === st
                        ? 'bg-[#D70F64] text-white'
                        : 'bg-[#FFF5F9] text-[#475569] border border-[#F1DCE6]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {data.orders
              .filter((ord) => {
                if (orderFilter !== 'all' && ord.status !== orderFilter) return false;
                const q = orderQuery.trim().toLowerCase();
                if (q) {
                  const hay = `${ord.orderNumber} ${ord.customerName} ${ord.customerPhone} ${ord.area} ${ord.district}`.toLowerCase();
                  if (!hay.includes(q)) return false;
                }
                return true;
              })
              .map((ord) => {
                const quickNextStatus: { status: OrderStatus; label: string } | null =
                  ord.status === 'pending'
                    ? { status: 'confirmed', label: lang === 'bn' ? 'নিশ্চিত করুন' : 'Confirm' }
                    : ord.status === 'confirmed' || ord.status === 'packed'
                    ? { status: 'out_for_delivery', label: lang === 'bn' ? 'ডেলিভারিতে পাঠান' : 'Dispatch' }
                    : ord.status === 'out_for_delivery'
                    ? { status: 'delivered', label: lang === 'bn' ? 'ডেলিভারড মার্ক' : 'Deliver' }
                    : null;
                const customerMapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${ord.deliveryAddress}, ${ord.area}, ${ord.district}, Bangladesh`
                )}`;

                return (
              <div key={ord.id} className="rounded-2xl border border-[#F1DCE6] bg-white p-5 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono tabular-nums font-bold text-[#111827]">{ord.orderNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold text-[#D70F64]">
                        {lang === 'bn' ? ORDER_STATUS_META[ord.status].bn : ORDER_STATUS_META[ord.status].en}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[#475569]">
                        {ord.paymentMethod.toUpperCase()} ({ord.paymentStatus})
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] mt-1">
                      {ord.customerName} ({ord.customerPhone}) · {ord.deliveryAddress}, {ord.area}, {ord.district}
                    </p>
                    {(ord.payment?.transactionId || ord.payment?.senderNumber) && ord.paymentMethod !== 'cod' ? (
                      <p className="text-[11px] font-mono text-[#111827] mt-1">
                        {ord.payment.senderNumber ? (
                          <span>
                            {lang === 'bn' ? 'প্রেরক:' : 'Sender:'}{' '}
                            <strong>{ord.payment.senderNumber}</strong>
                          </span>
                        ) : null}
                        {ord.payment.senderNumber && ord.payment.transactionId ? ' · ' : ''}
                        {ord.payment.transactionId ? (
                          <span>
                            TrxID: <strong className="text-[#D70F64]">{ord.payment.transactionId}</strong>
                          </span>
                        ) : null}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono tabular-nums font-bold text-[#111827] mr-1">
                      {formatBdt(ord.totalBdt, lang)}
                    </span>
                    {ord.paymentStatus === 'pending' && ord.paymentMethod !== 'cod' ? (
                      <button
                        type="button"
                        data-testid={`mark-order-paid-${ord.id}`}
                        onClick={() => void markOrderPaid(ord)}
                        className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap transition-colors"
                      >
                        {lang === 'bn' ? 'পেইড নিশ্চিত' : 'Mark Paid'}
                      </button>
                    ) : null}
                    {quickNextStatus ? (
                      <button
                        type="button"
                        data-testid={`quick-order-advance-${ord.id}`}
                        onClick={() => void updateOrderStatus(ord.id, quickNextStatus.status)}
                        className="rounded-xl bg-[#D70F64] hover:bg-[#B80B54] text-white px-3 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap transition-colors"
                      >
                        {quickNextStatus.label}
                      </button>
                    ) : null}
                    <select
                      value={ord.status}
                      onChange={(e) => void updateOrderStatus(ord.id, e.target.value as OrderStatus)}
                      className="rounded-xl border border-[#F1DCE6] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#D70F64]"
                    >
                      {Object.entries(ORDER_STATUS_META).map(([k, meta]) => (
                        <option key={k} value={k}>
                          {lang === 'bn' ? meta.bn : meta.en}
                        </option>
                      ))}
                    </select>
                    <select
                      value={ord.deliveryAssignment?.staffId || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'auto') void assignRider(ord.id, 'auto');
                        else if (val) void assignRider(ord.id, 'manual', Number(val));
                      }}
                      className="rounded-xl border border-[#F1DCE6] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#D70F64]"
                    >
                      <option value="">{lang === 'bn' ? 'রাইডার বাছুন...' : 'Assign Rider...'}</option>
                      <option value="auto">{lang === 'bn' ? 'অটো রাইডার' : 'Auto-Assign Rider'}</option>
                      {data.deliveryStaff.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.fullName} ({s.assignedZone.split('(')[0].trim()})
                        </option>
                      ))}
                    </select>
                    <a
                      href={customerMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl border border-[#F1DCE6] bg-[#FFF5F9] hover:border-[#D70F64] text-[#111827] px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <MapPin className="w-3 h-3 text-[#D70F64]" />
                      <span>{lang === 'bn' ? 'ম্যাপ' : 'Map'}</span>
                    </a>
                    <Link
                      href={`/track-order?order=${encodeURIComponent(ord.orderNumber)}&token=${encodeURIComponent(ord.trackingToken)}`}
                      className="rounded-xl border border-[#D70F64] text-[#D70F64] hover:bg-[#FFF5F9] px-3 py-1.5 text-xs font-bold whitespace-nowrap"
                    >
                      {lang === 'bn' ? 'ইনভয়েস' : 'Invoice'}
                    </Link>
                  </div>
                </div>
              </div>
                );
              })}
          </div>

          <div className="space-y-3">
            <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
              {lang === 'bn' ? 'রিটার্ন ও এক্সচেঞ্জ অনুরোধ' : 'Return & Exchange Requests'}
            </h2>
            {data.returnRequests.length === 0 ? (
              <p className="text-xs text-[#475569] rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-4">
                {lang === 'bn' ? 'কোনো রিটার্ন অনুরোধ নেই।' : 'No pending return requests.'}
              </p>
            ) : (
              data.returnRequests.map((r) => (
                <div key={r.id} className="rounded-2xl border border-[#F1DCE6] bg-white p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-mono font-semibold">{r.orderNumber} ({r.resolutionType})</p>
                    <p className="text-[#475569]">{r.reason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="uppercase rounded-full border border-[#F1DCE6] px-2.5 py-1">{r.status}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await authFetch('/api/admin/orders', {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'approve_return',
                            orderId: r.orderId,
                            returnId: r.id,
                            returnStatus: 'completed',
                          }),
                        });
                        const json = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          handleAuthError(res.status, json.error);
                          return;
                        }
                        showToast(lang === 'bn' ? 'রিটার্ন অনুমোদিত হয়েছে' : 'Return request approved');
                        void loadOverview(true);
                      }}
                      className="rounded-full bg-[#D70F64] text-white px-3.5 py-1.5 text-xs font-bold uppercase cursor-pointer"
                    >
                      {lang === 'bn' ? 'অনুমোদন ও সম্পন্ন' : 'Approve & Complete'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {/* TAB 4: DELIVERY FLEET */}
      {tab === 'fleet' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await authFetch('/api/admin/manage', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'create_delivery_staff',
                  fullName: staffName,
                  email: staffEmail,
                  phone: staffPhone,
                  assignedZone: staffZone,
                  vehicleType: staffVehicle,
                }),
              });
              const json = await res.json().catch(() => ({}));
              if (!res.ok) handleAuthError(res.status, json.error || 'Failed to add rider');
              else {
                setStaffName('');
                setStaffEmail('');
                setStaffPhone('');
                showToast(lang === 'bn' ? 'ডেলিভারি রাইডার যুক্ত হয়েছে' : 'Delivery staff registered');
                void loadOverview(true);
              }
            }}
            className="lg:col-span-5 rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] p-5 space-y-3 h-fit"
          >
            <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
              {lang === 'bn' ? 'নতুন ডেলিভারি রাইডার যোগ করুন' : 'Register Delivery Executive'}
            </h2>
            <input
              type="text"
              required
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder={lang === 'bn' ? 'পূর্ণ নাম' : 'Full Name'}
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs"
            />
            <input
              type="email"
              required
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder={lang === 'bn' ? 'ইমেইল' : 'Staff Email'}
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs"
            />
            <input
              type="tel"
              required
              value={staffPhone}
              onChange={(e) => setStaffPhone(e.target.value)}
              placeholder="+88017..."
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs font-mono"
            />
            <input
              type="text"
              value={staffZone}
              onChange={(e) => setStaffZone(e.target.value)}
              placeholder={lang === 'bn' ? 'এলাকা (যেমন: ঢাকা উত্তর)' : 'Assigned Zone (e.g. Dhaka North)'}
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={staffVehicle}
              onChange={(e) => setStaffVehicle(e.target.value)}
              placeholder={lang === 'bn' ? 'বাহন (মোটরবাইক/ভ্যান)' : 'Vehicle Type'}
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs"
            />
            <button type="submit" className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer">
              {lang === 'bn' ? 'রাইডার যুক্ত করুন' : 'Add Delivery Staff'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {data.deliveryStaff.map((s) => (
              <div key={s.id} className="rounded-2xl border border-[#F1DCE6] bg-white p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="text-sm font-bold text-[#111827]">{s.fullName}</p>
                  <p className="text-[#475569]">{s.phone} · {s.vehicleType} · {s.assignedZone}</p>
                  <p className="font-mono text-[11px] text-[#475569] mt-1">
                    Active: {s.activeDeliveriesCount} · Completed: {s.totalDeliveries} · On-Time: {s.onTimeRate}%
                  </p>
                </div>
                <span className={`px-3 py-1 rounded-full border uppercase font-bold ${s.isAvailable ? 'border-emerald-600 text-emerald-700 bg-emerald-50' : 'border-[#F1DCE6] text-[#475569]'}`}>
                  {s.isAvailable ? (lang === 'bn' ? 'সক্রিয়' : 'Available') : (lang === 'bn' ? 'অফ ডিউটি' : 'Off Duty')}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* TAB 5: HOMEPAGE BANNERS, CATEGORIES, COUPONS & SHIPPING ZONES */}
      {tab === 'marketing' ? (
        <div className="space-y-8">
          {/* Quick Top Announcement Bar Editor */}
          {settingsDraft ? (
            <div className="rounded-3xl border border-[#F1DCE6] bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64] inline-flex items-center gap-1.5">
                  <Megaphone className="w-4 h-4" />
                  {lang === 'bn' ? 'টপ নোটিশ / অ্যানাউন্সমেন্ট বার' : 'Top Notice / Announcement Bar'}
                </h2>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.announcementEnabled}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, announcementEnabled: e.target.checked })
                      }
                      className="accent-[#D70F64]"
                    />
                    {lang === 'bn' ? 'দেখান' : 'Enabled'}
                  </label>
                  <button
                    type="button"
                    onClick={() => void saveAnnouncementQuick()}
                    className="rounded-full bg-[#111827] hover:bg-[#D70F64] text-white px-4 py-1.5 text-xs font-bold cursor-pointer transition-colors"
                  >
                    {lang === 'bn' ? 'নোটিশ সেভ করুন' : 'Save Notice'}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <input
                  type="text"
                  value={settingsDraft.announcementText}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, announcementText: e.target.value })}
                  placeholder="English Announcement Text"
                  className="rounded-xl border border-[#F1DCE6] px-3 py-2"
                />
                <input
                  type="text"
                  value={settingsDraft.announcementTextBn}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, announcementTextBn: e.target.value })}
                  placeholder="বাংলা নোটিশ টেক্সট"
                  className="rounded-xl border border-[#F1DCE6] px-3 py-2"
                />
              </div>
            </div>
          ) : null}

          {/* Homepage Banner & Hero Slider Control Studio */}
          <div className="rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
                  {lang === 'bn'
                    ? `হোমপেজ ব্যানার ও হিরো স্লাইডার কন্ট্রোল (${bannerDrafts.length})`
                    : `Homepage Banner & Hero Slider Studio (${bannerDrafts.length})`}
                </h2>
                <p className="text-[11px] text-[#475569] mt-0.5">
                  {lang === 'bn'
                    ? 'ব্যানার যোগ, এডিট, ছবি পরিবর্তন, ক্রম বদল ও ডিলিট করলে সাথে সাথে হোমপেজে দেখা যাবে।'
                    : 'Add, edit, upload images, reorder slides, change placement, duplicate, or delete banners live.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="save-all-banners-btn"
                  disabled={savingAllBanners || bannerDrafts.length === 0}
                  onClick={() => void saveAllBanners()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#D70F64] text-[#D70F64] hover:bg-[#D70F64] hover:text-white px-4 py-2 text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  {savingAllBanners
                    ? lang === 'bn'
                      ? 'সেভ হচ্ছে...'
                      : 'Saving...'
                    : lang === 'bn'
                    ? 'সব ব্যানার সেভ করুন'
                    : 'Save All Banners'}
                </button>
                <button
                  type="button"
                  data-testid="toggle-add-banner-btn"
                  onClick={() => setShowAddBanner((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] hover:bg-[#D70F64] text-white px-4 py-2 text-xs font-bold cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showAddBanner
                    ? lang === 'bn'
                      ? 'ফর্ম বন্ধ করুন'
                      : 'Close Form'
                    : lang === 'bn'
                    ? 'নতুন ব্যানার / স্লাইড যোগ করুন'
                    : 'Add New Banner / Slide'}
                </button>
              </div>
            </div>

            {/* Banner Filter Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ['all', lang === 'bn' ? `সব (${bannerDrafts.length})` : `All (${bannerDrafts.length})`],
                  [
                    'hero',
                    lang === 'bn'
                      ? `হিরো স্লাইডার (${bannerDrafts.filter((b) => b.placement === 'hero').length})`
                      : `Hero Slider (${bannerDrafts.filter((b) => b.placement === 'hero').length})`,
                  ],
                  [
                    'promotional',
                    lang === 'bn'
                      ? `অফার ব্যানার (${bannerDrafts.filter((b) => b.placement === 'promotional').length})`
                      : `Promo Card (${bannerDrafts.filter((b) => b.placement === 'promotional').length})`,
                  ],
                  [
                    'active',
                    lang === 'bn'
                      ? `সক্রিয় (${bannerDrafts.filter((b) => b.isActive).length})`
                      : `Active (${bannerDrafts.filter((b) => b.isActive).length})`,
                  ],
                ] as const
              ).map(([fk, flabel]) => (
                <button
                  key={fk}
                  type="button"
                  onClick={() => setBannerFilter(fk)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    bannerFilter === fk
                      ? 'bg-[#D70F64] text-white shadow-xs'
                      : 'bg-white text-[#475569] border border-[#F1DCE6] hover:border-[#D70F64]'
                  }`}
                >
                  {flabel}
                </button>
              ))}
            </div>

            {showAddBanner ? (
              <form
                data-testid="add-banner-form"
                onSubmit={(e) => void createNewBanner(e)}
                className="rounded-2xl border-2 border-[#D70F64]/35 bg-white p-5 space-y-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold uppercase tracking-wider text-[#D70F64]">
                    {lang === 'bn' ? 'নতুন ব্যানার / স্লাইড তৈরি করুন' : 'Create New Banner / Hero Slide'}
                  </span>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-[#111827] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newBannerActive}
                      onChange={(e) => setNewBannerActive(e.target.checked)}
                      className="accent-[#D70F64]"
                    />
                    {lang === 'bn' ? 'পাবলিশ করার সাথে সাথেই সক্রিয় রাখুন' : 'Active immediately'}
                  </label>
                </div>

                {/* Live Mini Preview for New Banner */}
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#D70F64] via-[#E21B70] to-[#B80B54] text-white p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-mono uppercase">
                      {newBannerPlacement}
                    </span>
                    <p className="font-bold text-sm sm:text-base text-[#F9C823] truncate">
                      {(lang === 'bn' ? newBannerTitleBn : newBannerTitle) ||
                        (lang === 'bn' ? 'ব্যানার শিরোনাম প্রিভিউ' : 'Banner Headline Preview')}
                    </p>
                    <p className="text-[11px] text-white/90 truncate">
                      {(lang === 'bn' ? newBannerSubBn : newBannerSub) ||
                        (lang === 'bn' ? 'সাবটাইটেল এখানে দেখাবে' : 'Subtitle appears here')}
                    </p>
                  </div>
                  <img
                    src={newBannerImg}
                    alt="New banner preview"
                    className="w-16 h-16 rounded-xl object-cover border-2 border-white/40 shrink-0 bg-white/10"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#475569] mb-1">
                      {lang === 'bn' ? 'ব্যানারের ধরন / অবস্থান' : 'Placement'}
                    </label>
                    <select
                      data-testid="new-banner-placement"
                      value={newBannerPlacement}
                      onChange={(e) =>
                        setNewBannerPlacement(
                          e.target.value as 'hero' | 'promotional' | 'seasonal' | 'announcement'
                        )
                      }
                      className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 font-bold"
                    >
                      <option value="hero">{lang === 'bn' ? 'হিরো স্লাইডার (Hero)' : 'Hero Slider Slide'}</option>
                      <option value="promotional">{lang === 'bn' ? 'অফার কার্ড (Promo)' : 'Promotional Offer Card'}</option>
                      <option value="seasonal">{lang === 'bn' ? 'সিজনাল ব্যানার' : 'Seasonal Banner'}</option>
                      <option value="announcement">{lang === 'bn' ? 'নোটিশ ব্যানার' : 'Notice Banner'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#475569] mb-1">
                      English Headline
                    </label>
                    <input
                      data-testid="new-banner-title"
                      type="text"
                      required
                      value={newBannerTitle}
                      onChange={(e) => setNewBannerTitle(e.target.value)}
                      placeholder="e.g. Eid Luxe Edit"
                      className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#475569] mb-1">
                      বাংলা শিরোনাম
                    </label>
                    <input
                      data-testid="new-banner-title-bn"
                      type="text"
                      required
                      value={newBannerTitleBn}
                      onChange={(e) => setNewBannerTitleBn(e.target.value)}
                      placeholder="যেমন: ঈদ স্পেশাল কালেকশন"
                      className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#475569] mb-1">
                      {lang === 'bn' ? 'লিংক (URL)' : 'Destination URL'}
                    </label>
                    <input
                      data-testid="new-banner-href"
                      type="text"
                      value={newBannerHref}
                      onChange={(e) => setNewBannerHref(e.target.value)}
                      placeholder="/new-arrivals"
                      className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 font-mono"
                    />
                  </div>
                  <input
                    type="text"
                    value={newBannerSub}
                    onChange={(e) => setNewBannerSub(e.target.value)}
                    placeholder="English Subtitle"
                    className="rounded-xl border border-[#F1DCE6] px-3 py-2"
                  />
                  <input
                    type="text"
                    value={newBannerSubBn}
                    onChange={(e) => setNewBannerSubBn(e.target.value)}
                    placeholder="বাংলা সাবটাইটেল"
                    className="rounded-xl border border-[#F1DCE6] px-3 py-2"
                  />
                  <input
                    type="text"
                    value={newBannerCta}
                    onChange={(e) => setNewBannerCta(e.target.value)}
                    placeholder="Button Text (EN)"
                    className="rounded-xl border border-[#F1DCE6] px-3 py-2"
                  />
                  <input
                    type="text"
                    value={newBannerCtaBn}
                    onChange={(e) => setNewBannerCtaBn(e.target.value)}
                    placeholder="বাটন টেক্সট (বাংলা)"
                    className="rounded-xl border border-[#F1DCE6] px-3 py-2"
                  />
                </div>

                {/* Image Upload + URL + Quick Presets */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newBannerImg}
                      onChange={(e) => setNewBannerImg(e.target.value)}
                      placeholder="Banner Image URL"
                      className="flex-1 min-w-[200px] rounded-xl border border-[#F1DCE6] px-3 py-2 font-mono"
                    />
                    <label className="rounded-xl border border-[#D70F64] bg-[#FFF5F9] px-3.5 py-2 text-[11px] font-bold text-[#D70F64] cursor-pointer inline-flex items-center gap-1.5 hover:bg-[#D70F64] hover:text-white transition-colors shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingImg ? '...' : lang === 'bn' ? 'নতুন ছবি আপলোড' : 'Upload Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleNewBannerImageUpload(e)}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="submit"
                      data-testid="publish-new-banner-btn"
                      className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-6 py-2 font-bold uppercase cursor-pointer"
                    >
                      {lang === 'bn' ? 'ব্যানার পাবলিশ করুন' : 'Publish Banner'}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-[#475569]">
                      {lang === 'bn' ? 'রেডি ছবি বাছুন:' : 'Quick Photos:'}
                    </span>
                    {BANNER_IMAGE_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setNewBannerImg(preset.url)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                          newBannerImg === preset.url
                            ? 'border-[#D70F64] bg-[#FFF5F9] text-[#D70F64]'
                            : 'border-[#F1DCE6] bg-white text-[#475569] hover:border-[#D70F64]'
                        }`}
                      >
                        <img src={preset.url} alt={preset.label} className="w-5 h-5 rounded object-cover" />
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </form>
            ) : null}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {bannerDrafts
                .map((bnr, idx) => ({ bnr, idx }))
                .filter(({ bnr }) => {
                  if (bannerFilter === 'hero') return bnr.placement === 'hero';
                  if (bannerFilter === 'promotional') return bnr.placement === 'promotional';
                  if (bannerFilter === 'active') return bnr.isActive;
                  return true;
                })
                .map(({ bnr, idx }) => (
                  <div
                    key={bnr.id}
                    data-testid={`banner-card-${bnr.id}`}
                    className={`rounded-2xl border bg-white p-4 space-y-3 text-xs transition-colors ${
                      bnr.isActive ? 'border-[#F1DCE6]' : 'border-dashed border-[#CBD5E1] opacity-90'
                    }`}
                  >
                    {/* Live Visual Mini-Preview Banner Card */}
                    <div
                      className={`relative overflow-hidden rounded-xl p-3 text-white flex items-center justify-between gap-3 ${
                        bnr.isActive
                          ? 'bg-gradient-to-r from-[#D70F64] via-[#E21B70] to-[#B80B54]'
                          : 'bg-[#475569]'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-bold uppercase bg-black/25 px-2 py-0.5 rounded-full">
                            #{bnr.id} · {bnr.placement}
                          </span>
                          <span className="font-mono text-[10px] text-white/85">
                            {lang === 'bn' ? `ক্রম ${idx + 1}` : `Order ${idx + 1}`}
                          </span>
                        </div>
                        <p className="font-bold text-sm text-[#F9C823] truncate">
                          {lang === 'bn' ? bnr.titleBn || bnr.title : bnr.title}
                        </p>
                        <p className="text-[11px] text-white/90 truncate">
                          {lang === 'bn' ? bnr.subtitleBn || bnr.subtitle : bnr.subtitle}
                        </p>
                      </div>
                      <img
                        src={bnr.imageUrl}
                        alt={bnr.title}
                        className="w-14 h-14 rounded-lg object-cover border border-white/40 shrink-0 bg-white/10"
                      />
                    </div>

                    {/* Top Action Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label={`Placement for banner ${bnr.id}`}
                          value={bnr.placement}
                          onChange={(e) => {
                            const next = [...bannerDrafts];
                            next[idx] = {
                              ...bnr,
                              placement: e.target.value as Banner['placement'],
                            };
                            setBannerDrafts(next);
                          }}
                          className="rounded-lg border border-[#F1DCE6] bg-[#FFF5F9] px-2.5 py-1 text-[11px] font-bold text-[#D70F64]"
                        >
                          <option value="hero">{lang === 'bn' ? 'হিরো স্লাইড' : 'HERO SLIDE'}</option>
                          <option value="promotional">{lang === 'bn' ? 'অফার ব্যানার' : 'PROMO CARD'}</option>
                          <option value="seasonal">{lang === 'bn' ? 'সিজনাল' : 'SEASONAL'}</option>
                          <option value="announcement">{lang === 'bn' ? 'নোটিশ' : 'NOTICE'}</option>
                        </select>

                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void reorderBanner(bnr.id, 'up')}
                          title={lang === 'bn' ? 'উপরে নিন' : 'Move Up'}
                          aria-label={`Move banner ${bnr.id} up`}
                          className="p-1.5 rounded-lg border border-[#F1DCE6] text-[#475569] hover:border-[#D70F64] hover:text-[#D70F64] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === bannerDrafts.length - 1}
                          onClick={() => void reorderBanner(bnr.id, 'down')}
                          title={lang === 'bn' ? 'নিচে নিন' : 'Move Down'}
                          aria-label={`Move banner ${bnr.id} down`}
                          className="p-1.5 rounded-lg border border-[#F1DCE6] text-[#475569] hover:border-[#D70F64] hover:text-[#D70F64] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void toggleBannerActive(bnr)}
                          className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                            bnr.isActive
                              ? 'bg-[#DCFCE7] text-[#166534] hover:bg-[#BBF7D0]'
                              : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
                          }`}
                        >
                          {bnr.isActive
                            ? lang === 'bn'
                              ? 'চালু আছে'
                              : 'Active'
                            : lang === 'bn'
                            ? 'বন্ধ আছে'
                            : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void duplicateBanner(bnr.id)}
                          title={lang === 'bn' ? 'কপি তৈরি করুন' : 'Duplicate Banner'}
                          aria-label={`Duplicate banner ${bnr.id}`}
                          className="p-1.5 rounded-full border border-[#F1DCE6] text-[#475569] hover:text-[#D70F64] hover:border-[#D70F64] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          data-testid={`save-banner-${bnr.id}`}
                          disabled={bannerSavingId === bnr.id}
                          onClick={() => void saveBanner(bnr)}
                          className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-3.5 py-1.5 text-[11px] font-bold uppercase cursor-pointer disabled:opacity-60"
                        >
                          {bannerSavingId === bnr.id
                            ? '...'
                            : lang === 'bn'
                            ? 'সেভ করুন'
                            : 'Save'}
                        </button>
                        <button
                          type="button"
                          data-testid={`delete-banner-${bnr.id}`}
                          onClick={() => void deleteBanner(bnr.id)}
                          aria-label={`Delete banner ${bnr.id}`}
                          title={lang === 'bn' ? 'ব্যানার মুছে ফেলুন' : 'Delete Banner'}
                          className="p-1.5 rounded-full text-[#64748B] hover:text-[#D70F64] hover:bg-[#FFF5F9] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Editable Fields Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={bnr.title}
                        onChange={(e) => {
                          const next = [...bannerDrafts];
                          next[idx] = { ...bnr, title: e.target.value };
                          setBannerDrafts(next);
                        }}
                        placeholder="English Title"
                        aria-label={`English Title ${bnr.id}`}
                        className="rounded-xl border border-[#F1DCE6] px-3 py-2"
                      />
                      <input
                        type="text"
                        value={bnr.titleBn}
                        onChange={(e) => {
                          const next = [...bannerDrafts];
                          next[idx] = { ...bnr, titleBn: e.target.value };
                          setBannerDrafts(next);
                        }}
                        placeholder="বাংলা শিরোনাম"
                        aria-label={`Bengali Title ${bnr.id}`}
                        className="rounded-xl border border-[#F1DCE6] px-3 py-2"
                      />
                      <input
                        type="text"
                        value={bnr.subtitle}
                        onChange={(e) => {
                          const next = [...bannerDrafts];
                          next[idx] = { ...bnr, subtitle: e.target.value };
                          setBannerDrafts(next);
                        }}
                        placeholder="English Subtitle"
                        className="rounded-xl border border-[#F1DCE6] px-3 py-2"
                      />
                      <input
                        type="text"
                        value={bnr.subtitleBn}
                        onChange={(e) => {
                          const next = [...bannerDrafts];
                          next[idx] = { ...bnr, subtitleBn: e.target.value };
                          setBannerDrafts(next);
                        }}
                        placeholder="বাংলা সাবটাইটেল"
                        className="rounded-xl border border-[#F1DCE6] px-3 py-2"
                      />
                      <input
                        type="text"
                        value={bnr.ctaLabel}
                        onChange={(e) => {
                          const next = [...bannerDrafts];
                          next[idx] = { ...bnr, ctaLabel: e.target.value };
                          setBannerDrafts(next);
                        }}
                        placeholder="Button Text (EN)"
                        className="rounded-xl border border-[#F1DCE6] px-3 py-2"
                      />
                      <input
                        type="text"
                        value={bnr.ctaLabelBn}
                        onChange={(e) => {
                          const next = [...bannerDrafts];
                          next[idx] = { ...bnr, ctaLabelBn: e.target.value };
                          setBannerDrafts(next);
                        }}
                        placeholder="বাটন টেক্সট (বাংলা)"
                        className="rounded-xl border border-[#F1DCE6] px-3 py-2"
                      />
                      <div className="sm:col-span-2 space-y-1.5">
                        <input
                          type="text"
                          value={bnr.ctaHref}
                          onChange={(e) => {
                            const next = [...bannerDrafts];
                            next[idx] = { ...bnr, ctaHref: e.target.value };
                            setBannerDrafts(next);
                          }}
                          placeholder="Link URL (e.g. /panjabi)"
                          className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 font-mono"
                        />
                        <div className="flex flex-wrap gap-1">
                          {BANNER_HREF_PRESETS.map((hrefOpt) => (
                            <button
                              key={hrefOpt}
                              type="button"
                              onClick={() => {
                                const next = [...bannerDrafts];
                                next[idx] = { ...bnr, ctaHref: hrefOpt };
                                setBannerDrafts(next);
                              }}
                              className={`px-2 py-0.5 rounded-md font-mono text-[10px] border cursor-pointer transition-colors ${
                                bnr.ctaHref === hrefOpt
                                  ? 'bg-[#D70F64] text-white border-[#D70F64]'
                                  : 'bg-[#FFF5F9] text-[#475569] border-[#F1DCE6] hover:border-[#D70F64]'
                              }`}
                            >
                              {hrefOpt}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="sm:col-span-2 space-y-2">
                        <div className="flex items-center gap-2">
                          <img
                            src={bnr.imageUrl}
                            alt={bnr.title}
                            className="w-11 h-11 rounded-xl object-cover border border-[#F1DCE6] bg-[#FFF5F9] shrink-0"
                          />
                          <input
                            type="text"
                            value={bnr.imageUrl}
                            onChange={(e) => {
                              const next = [...bannerDrafts];
                              next[idx] = { ...bnr, imageUrl: e.target.value };
                              setBannerDrafts(next);
                            }}
                            placeholder="Image URL"
                            className="flex-1 min-w-0 rounded-xl border border-[#F1DCE6] px-3 py-2 font-mono"
                          />
                          <label className="rounded-xl border border-[#D70F64] bg-white px-3 py-2 text-[11px] font-bold text-[#D70F64] cursor-pointer inline-flex items-center gap-1 hover:bg-[#FFF5F9] shrink-0">
                            <Upload className="w-3 h-3" /> {uploadingImg ? '...' : lang === 'bn' ? 'ছবি দিন' : 'Upload'}
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => void handleBannerImageUpload(idx, e)}
                              className="hidden"
                            />
                          </label>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] text-[#64748B] font-semibold">
                            {lang === 'bn' ? 'ফটো বাছুন:' : 'Presets:'}
                          </span>
                          {BANNER_IMAGE_PRESETS.map((preset) => (
                            <button
                              key={preset.url}
                              type="button"
                              onClick={() => {
                                const next = [...bannerDrafts];
                                next[idx] = { ...bnr, imageUrl: preset.url };
                                setBannerDrafts(next);
                              }}
                              title={preset.label}
                              className={`p-0.5 rounded-lg border cursor-pointer transition-all ${
                                bnr.imageUrl === preset.url
                                  ? 'border-[#D70F64] ring-2 ring-[#D70F64]/25'
                                  : 'border-[#F1DCE6] hover:border-[#D70F64]'
                              }`}
                            >
                              <img src={preset.url} alt={preset.label} className="w-7 h-7 rounded-md object-cover" />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="rounded-3xl border border-[#F1DCE6] bg-white p-5 space-y-4">
              <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
                {lang === 'bn' ? `ক্যাটাগরি (${data.categories.length})` : `Categories (${data.categories.length})`}
              </h2>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder={lang === 'bn' ? 'নতুন ক্যাটাগরির নাম' : 'New Category Name'}
                  className="flex-1 min-w-[140px] rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs"
                />
                <select
                  value={newCatAudience}
                  onChange={(e) => setNewCatAudience(e.target.value as typeof newCatAudience)}
                  className="rounded-xl border border-[#F1DCE6] bg-white px-2 py-2 text-xs"
                >
                  <option value="all">All</option>
                  <option value="men">Men</option>
                  <option value="women">Women</option>
                  <option value="kids">Kids</option>
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    if (!newCatName.trim()) {
                      showToast(lang === 'bn' ? 'ক্যাটাগরির নাম লিখুন' : 'Enter a category name');
                      return;
                    }
                    const res = await authFetch('/api/admin/manage', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'save_category', name: newCatName, audience: newCatAudience }),
                    });
                    const json = await res.json().catch(() => ({}));
                    if (!res.ok) {
                      handleAuthError(res.status, json.error);
                      return;
                    }
                    setNewCatName('');
                    await refreshStoreConfig();
                    showToast(lang === 'bn' ? 'নতুন ক্যাটাগরি যোগ হয়েছে' : 'Category added');
                    void loadOverview(true);
                  }}
                  className="rounded-full bg-[#D70F64] text-white px-4 py-2 text-xs font-bold uppercase cursor-pointer"
                >
                  {lang === 'bn' ? 'যোগ করুন' : 'Add'}
                </button>
              </div>
              <div className="divide-y divide-[#FFF5F9]">
                {data.categories.map((c) => (
                  <div key={c.id} className="py-2.5 space-y-2 text-xs">
                    {editingCatId === c.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={editCatName}
                          onChange={(e) => setEditCatName(e.target.value)}
                          placeholder="EN Name"
                          className="flex-1 min-w-[110px] rounded-lg border border-[#F1DCE6] px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={editCatNameBn}
                          onChange={(e) => setEditCatNameBn(e.target.value)}
                          placeholder="বাংলা নাম"
                          className="flex-1 min-w-[110px] rounded-lg border border-[#F1DCE6] px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await authFetch('/api/admin/manage', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                action: 'save_category',
                                id: c.id,
                                name: editCatName || c.name,
                                nameBn: editCatNameBn || c.nameBn,
                              }),
                            });
                            const json = await res.json().catch(() => ({}));
                            if (!res.ok) {
                              handleAuthError(res.status, json.error);
                              return;
                            }
                            setEditingCatId(null);
                            await refreshStoreConfig();
                            showToast(lang === 'bn' ? 'ক্যাটাগরি আপডেট হয়েছে' : 'Category updated');
                            void loadOverview(true);
                          }}
                          className="rounded-full bg-[#D70F64] text-white px-3 py-1 text-[11px] font-bold cursor-pointer"
                        >
                          {lang === 'bn' ? 'সেভ' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCatId(null)}
                          className="text-[#475569] hover:text-[#111827] px-2 py-1 text-[11px] cursor-pointer"
                        >
                          {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          <strong>{lang === 'bn' ? c.nameBn || c.name : c.name}</strong>{' '}
                          <span className="text-[#475569]">({c.slug})</span>
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatId(c.id);
                              setEditCatName(c.name);
                              setEditCatNameBn(c.nameBn || c.name);
                            }}
                            className="p-1 text-[#475569] hover:text-[#D70F64] cursor-pointer"
                            aria-label={`Edit category ${c.name}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await authFetch('/api/admin/manage', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ action: 'delete_category', id: c.id }),
                              });
                              const json = await res.json().catch(() => ({}));
                              if (!res.ok) {
                                handleAuthError(res.status, json.error);
                                return;
                              }
                              await refreshStoreConfig();
                              showToast(lang === 'bn' ? 'ক্যাটাগরি মুছে ফেলা হয়েছে' : 'Category deleted');
                              void loadOverview(true);
                            }}
                            className="text-[#475569] hover:text-[#D70F64] cursor-pointer"
                          >
                            {lang === 'bn' ? 'মুছুন' : 'Remove'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-[#F1DCE6] bg-white p-5 space-y-4">
              <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
                {lang === 'bn' ? 'প্রোমো কুপন ও ভাউচার' : 'Promo Coupons & Vouchers'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newCouponCode}
                  onChange={(e) => setNewCouponCode(e.target.value)}
                  placeholder="CODE (e.g. EID20)"
                  className="min-w-0 rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs font-mono uppercase"
                />
                <input
                  type="text"
                  value={newCouponTitle}
                  onChange={(e) => setNewCouponTitle(e.target.value)}
                  placeholder="Title"
                  className="min-w-0 rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs"
                />
                <select
                  value={newCouponType}
                  onChange={(e) => setNewCouponType(e.target.value as typeof newCouponType)}
                  className="min-w-0 rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs"
                >
                  <option value="percentage">Percentage %</option>
                  <option value="fixed">Fixed BDT</option>
                  <option value="free_shipping">Free Shipping</option>
                </select>
                <div className="flex gap-2 min-w-0">
                  <input
                    type="number"
                    value={newCouponVal}
                    onChange={(e) => setNewCouponVal(Number(e.target.value))}
                    placeholder="Value"
                    className="w-20 min-w-0 rounded-xl border border-[#F1DCE6] px-2 py-2 text-xs font-mono"
                  />
                  <input
                    type="number"
                    value={newCouponMin}
                    onChange={(e) => setNewCouponMin(Number(e.target.value))}
                    placeholder="Min ৳"
                    className="flex-1 min-w-0 rounded-xl border border-[#F1DCE6] px-2 py-2 text-xs font-mono"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (!newCouponCode.trim()) {
                    showToast(lang === 'bn' ? 'কুপন কোড লিখুন' : 'Enter a coupon code');
                    return;
                  }
                  const res = await authFetch('/api/admin/manage', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      action: 'save_coupon',
                      code: newCouponCode,
                      title: newCouponTitle || `${newCouponCode} Offer`,
                      discountType: newCouponType,
                      discountValue: newCouponVal,
                      minPurchaseBdt: newCouponMin,
                    }),
                  });
                  const json = await res.json().catch(() => ({}));
                  if (!res.ok) {
                    handleAuthError(res.status, json.error);
                    return;
                  }
                  setNewCouponCode('');
                  setNewCouponTitle('');
                  showToast(lang === 'bn' ? 'নতুন কুপন তৈরি হয়েছে' : 'Coupon created');
                  void loadOverview(true);
                }}
                className="rounded-full bg-[#D70F64] text-white px-4 py-2 text-xs font-bold uppercase cursor-pointer"
              >
                {lang === 'bn' ? 'কুপন তৈরি করুন' : 'Create Coupon'}
              </button>

              <div className="divide-y divide-[#FFF5F9]">
                {data.coupons.map((cp) => (
                  <div key={cp.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-mono font-semibold">{cp.code}</span> — {cp.title}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await authFetch('/api/admin/manage', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'save_coupon',
                              id: cp.id,
                              code: cp.code,
                              isActive: !cp.isActive,
                            }),
                          });
                          const json = await res.json().catch(() => ({}));
                          if (!res.ok) {
                            handleAuthError(res.status, json.error);
                            return;
                          }
                          showToast(lang === 'bn' ? 'কুপন স্ট্যাটাস পরিবর্তন হয়েছে' : 'Coupon status updated');
                          void loadOverview(true);
                        }}
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                          cp.isActive ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#F1F5F9] text-[#475569]'
                        }`}
                      >
                        {cp.isActive ? (lang === 'bn' ? 'চালু' : 'Active') : lang === 'bn' ? 'বন্ধ' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await authFetch('/api/admin/manage', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'delete_coupon', id: cp.id }),
                          });
                          const json = await res.json().catch(() => ({}));
                          if (!res.ok) {
                            handleAuthError(res.status, json.error);
                            return;
                          }
                          showToast(lang === 'bn' ? 'কুপন মুছে ফেলা হয়েছে' : 'Coupon deleted');
                          void loadOverview(true);
                        }}
                        className="text-[#475569] hover:text-[#D70F64] cursor-pointer"
                      >
                        {lang === 'bn' ? 'মুছুন' : 'Delete'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-2 rounded-3xl border border-[#F1DCE6] bg-white p-5 space-y-4">
              <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
                {lang === 'bn' ? 'বাংলাদেশ ডেলিভারি জোন ও চার্জ' : 'Bangladesh Shipping Zones & Charges'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {data.shippingZones.map((z) => (
                  <div key={z.id} className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-4 space-y-2 text-xs">
                    <p className="font-bold">{z.name}</p>
                    <p className="text-[#475569]">ETA: {z.estimatedDays}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span>{lang === 'bn' ? 'ডেলিভারি ফি (৳):' : 'Fee (৳):'}</span>
                      <input
                        type="number"
                        defaultValue={z.chargeBdt}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            e.currentTarget.blur();
                          }
                        }}
                        onBlur={async (e) => {
                          const chargeBdt = Number(e.target.value);
                          if (chargeBdt === z.chargeBdt) return;
                          const res = await authFetch('/api/admin/manage', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'update_shipping_zone', id: z.id, chargeBdt }),
                          });
                          const json = await res.json().catch(() => ({}));
                          if (!res.ok) {
                            handleAuthError(res.status, json.error);
                            return;
                          }
                          await refreshStoreConfig();
                          showToast(lang === 'bn' ? 'ডেলিভারি চার্জ আপডেট হয়েছে' : 'Shipping charge updated');
                          void loadOverview(true);
                        }}
                        className="w-20 rounded-lg border border-[#F1DCE6] bg-white px-2 py-1 font-mono text-right"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 6: CUSTOMER MESSAGES, REVIEWS, NEWSLETTER & USERS */}
      {tab === 'community' ? (
        <div className="space-y-8">
          <div className="rounded-3xl border border-[#F1DCE6] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
                {lang === 'bn'
                  ? `ক্রেতার সরাসরি মেসেজ ও ইনবক্স (${(data.customerMessages || []).length})`
                  : `Customer Direct Messages Inbox (${(data.customerMessages || []).length})`}
              </h2>
            </div>
            {(data.customerMessages || []).length === 0 ? (
              <p className="text-xs text-[#475569] py-2">
                {lang === 'bn'
                  ? 'এখনো কোনো ক্রেতার মেসেজ আসেনি। হোমপেজ বা কন্টাক্ট পেজ থেকে পাঠানো মেসেজ এখানে দেখা যাবে।'
                  : 'No customer messages yet. Messages submitted from the storefront or Contact page appear here.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(data.customerMessages || []).map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-2xl border p-4 text-xs space-y-2 ${
                      msg.status === 'unread'
                        ? 'border-[#D70F64]/40 bg-[#FFF5F9]'
                        : 'border-[#F1DCE6] bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-[#111827]">
                          {msg.name} · <span className="font-mono text-[#D70F64]">{msg.phone || msg.email}</span>
                        </p>
                        <p className="text-[11px] text-[#475569]">
                          {msg.topic}
                          {msg.deliveryArea ? ` · ${msg.deliveryArea}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await authFetch('/api/admin/manage', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ action: 'mark_message_replied', id: msg.id }),
                            });
                            if (res.ok) {
                              showToast(lang === 'bn' ? 'মেসেজ স্ট্যাটাস আপডেট হয়েছে' : 'Message status updated');
                              void loadOverview(true);
                            }
                          }}
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                            msg.status === 'replied'
                              ? 'bg-[#DCFCE7] text-[#166534]'
                              : 'bg-[#D70F64] text-white'
                          }`}
                        >
                          {msg.status === 'replied'
                            ? lang === 'bn'
                              ? 'উত্তর দেওয়া হয়েছে'
                              : 'Replied'
                            : lang === 'bn'
                            ? 'নতুন মেসেজ'
                            : 'Unread'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await authFetch('/api/admin/manage', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ action: 'delete_message', id: msg.id }),
                            });
                            if (res.ok) {
                              showToast(lang === 'bn' ? 'মেসেজ মুছে ফেলা হয়েছে' : 'Message deleted');
                              void loadOverview(true);
                            }
                          }}
                          className="text-[#475569] hover:text-[#D70F64] cursor-pointer"
                          aria-label={`Delete message ${msg.id}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[#111827] leading-relaxed">{msg.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="rounded-3xl border border-[#F1DCE6] bg-white p-5 space-y-3">
            <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
              {lang === 'bn' ? 'ক্রেতার রিভিউ ও ছবি নিয়ন্ত্রণ' : 'Product Reviews Moderation'}
            </h2>
            {data.reviews.map((r) => (
              <div key={r.id} className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <strong>{r.reviewerName} · {r.rating}★</strong>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await authFetch('/api/admin/manage', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'moderate_review',
                            reviewId: r.id,
                            isApproved: !r.isApproved,
                          }),
                        });
                        const json = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          handleAuthError(res.status, json.error);
                          return;
                        }
                        await refreshStoreConfig();
                        showToast(lang === 'bn' ? 'রিভিউ স্ট্যাটাস আপডেট হয়েছে' : 'Review updated');
                        void loadOverview(true);
                      }}
                      className="underline cursor-pointer"
                    >
                      {r.isApproved ? (lang === 'bn' ? 'লুকান' : 'Hide') : (lang === 'bn' ? 'অনুমোদন' : 'Approve')}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await authFetch('/api/admin/manage', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'delete_review', reviewId: r.id }),
                        });
                        const json = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          handleAuthError(res.status, json.error);
                          return;
                        }
                        await refreshStoreConfig();
                        showToast(lang === 'bn' ? 'রিভিউ মুছে ফেলা হয়েছে' : 'Review deleted');
                        void loadOverview(true);
                      }}
                      className="text-[#D70F64] cursor-pointer"
                    >
                      {lang === 'bn' ? 'মুছুন' : 'Delete'}
                    </button>
                  </div>
                </div>
                <p className="text-[#475569]">{r.comment}</p>
                {r.imageUrls && r.imageUrls.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {r.imageUrls.map((url, idx) => (
                      <img
                        key={idx}
                        src={url}
                        alt={`Review photo ${idx + 1}`}
                        className="w-12 h-14 rounded-lg object-cover border border-[#F1DCE6]"
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-[#F1DCE6] bg-white p-5 space-y-3">
              <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
                {lang === 'bn' ? `ইউজার ও অ্যাক্সেস রোল (${data.profiles.length})` : `Users & RBAC Roles (${data.profiles.length})`}
              </h2>
              {data.profiles.map((prof) => (
                <div key={prof.id} className="rounded-2xl border border-[#F1DCE6] p-3 flex items-center justify-between text-xs gap-2">
                  <div>
                    <p className="font-medium">{prof.fullName}</p>
                    <p className="text-[#475569]">{prof.email}</p>
                  </div>
                  <select
                    value={prof.role}
                    disabled={user?.role !== 'super_admin'}
                    onChange={async (e) => {
                      const res = await authFetch('/api/admin/manage', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          action: 'update_user_role',
                          userId: prof.id,
                          role: e.target.value as UserRole,
                          status: prof.status,
                        }),
                      });
                      const json = await res.json().catch(() => ({}));
                      if (!res.ok) {
                        handleAuthError(res.status, json.error);
                        return;
                      }
                      showToast(lang === 'bn' ? 'রোল আপডেট হয়েছে' : 'Role updated');
                      void loadOverview(true);
                    }}
                    className="rounded-xl border border-[#F1DCE6] bg-white px-2 py-1 text-xs"
                  >
                    <option value="customer">customer</option>
                    <option value="delivery_staff">delivery_staff</option>
                    <option value="delivery_manager">delivery_manager</option>
                    <option value="admin">admin</option>
                    <option value="super_admin">super_admin</option>
                  </select>
                </div>
              ))}
            </div>

            <div className="rounded-3xl border border-[#F1DCE6] bg-white p-5 space-y-2">
              <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
                {lang === 'bn'
                  ? `নিউজলেটার সাবস্ক্রাইবার (${data.newsletterSubscribers.length})`
                  : `Newsletter Subscribers (${data.newsletterSubscribers.length})`}
              </h2>
              <div className="space-y-1 text-xs font-mono text-[#475569]">
                {data.newsletterSubscribers.map((sub) => (
                  <p key={sub.id}>{sub.email}</p>
                ))}
              </div>
            </div>
          </div>
          </div>
        </div>
      ) : null}

      {/* TAB 7: WEBSITE, PAYMENTS & SEO SETTINGS */}
      {tab === 'settings' && settingsDraft ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await authFetch('/api/admin/manage', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'update_settings', settings: settingsDraft }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
              handleAuthError(res.status, json.error);
              return;
            }
            await refreshStoreConfig();
            showToast(lang === 'bn' ? 'সাইট সেটিংস সেভ হয়েছে!' : 'Store settings saved');
            void loadOverview(true);
          }}
          className="grid grid-cols-1 lg:grid-cols-2 gap-8"
        >
          <div className="rounded-3xl border border-[#F1DCE6] bg-white p-6 space-y-4">
            <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
              {lang === 'bn' ? 'স্টোর ব্র্যান্ডিং, ভাষা, অনলাইন ম্যাপ ও SEO' : 'Brand, Language, Delivery Map & SEO'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[#475569] font-semibold mb-1">
                  {lang === 'bn' ? 'ব্র্যান্ডের নাম' : 'Brand Name'}
                </label>
                <input
                  type="text"
                  value={settingsDraft.brandName}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, brandName: e.target.value })}
                  className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[#475569] font-semibold mb-1">
                  {lang === 'bn' ? 'ডিফল্ট ভাষা' : 'Default Store Language'}
                </label>
                <select
                  value={settingsDraft.defaultLang}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      defaultLang: e.target.value === 'en' ? 'en' : 'bn',
                    })
                  }
                  className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs font-bold"
                >
                  <option value="bn">বাংলা (Default)</option>
                  <option value="en">English (EN)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#475569] font-semibold mb-1">WhatsApp</label>
                <input
                  type="text"
                  value={settingsDraft.whatsappNumber}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })}
                  className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-3.5 space-y-2.5">
              <label className="flex items-center justify-between text-xs font-bold text-[#111827] cursor-pointer">
                <span>{lang === 'bn' ? 'টপ নোটিশ / অ্যানাউন্সমেন্ট বার চালু রাখুন' : 'Show Top Announcement Bar'}</span>
                <input
                  type="checkbox"
                  checked={settingsDraft.announcementEnabled}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, announcementEnabled: e.target.checked })
                  }
                  className="accent-[#D70F64]"
                />
              </label>
              <div>
                <label className="block text-[11px] text-[#475569] font-semibold mb-1">Announcement Bar (EN)</label>
                <input
                  type="text"
                  value={settingsDraft.announcementText}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, announcementText: e.target.value })}
                  className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#475569] font-semibold mb-1">টপ নোটিশ বার (বাংলা)</label>
                <input
                  type="text"
                  value={settingsDraft.announcementTextBn}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, announcementTextBn: e.target.value })}
                  className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#475569] font-semibold mb-1">Store Address (EN)</label>
                <input
                  type="text"
                  value={settingsDraft.storeAddress}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, storeAddress: e.target.value })}
                  className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-[#475569] font-semibold mb-1">অনলাইন শপ ঠিকানা (বাংলা)</label>
                <input
                  type="text"
                  value={settingsDraft.storeAddressBn}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, storeAddressBn: e.target.value })}
                  className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-[#475569] font-semibold mb-1">Map Pin Label (EN)</label>
                <input
                  type="text"
                  value={settingsDraft.storeMapLabel}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, storeMapLabel: e.target.value })}
                  className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-[#475569] font-semibold mb-1">ম্যাপ শিরোনাম (বাংলা)</label>
                <input
                  type="text"
                  value={settingsDraft.storeMapLabelBn}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, storeMapLabelBn: e.target.value })}
                  className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-[#475569] font-semibold mb-1">Store Latitude (Map)</label>
                <input
                  type="number"
                  step="0.0001"
                  value={settingsDraft.storeLat}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, storeLat: Number(e.target.value) || 23.7937 })
                  }
                  className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#475569] font-semibold mb-1">Store Longitude (Map)</label>
                <input
                  type="number"
                  step="0.0001"
                  value={settingsDraft.storeLng}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, storeLng: Number(e.target.value) || 90.4066 })
                  }
                  className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs font-mono tabular-nums"
                />
              </div>
            </div>

            {/* Visual Google Maps Store Pin Picker & Hub Presets */}
            <div className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#D70F64]" />
                  <span>{lang === 'bn' ? 'লাইভ স্টোর ডিসপ্যাচ গুগল ম্যাপ প্রিভিউ' : 'Live Store Dispatch Pin (Google Maps)'}</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {BANGLADESH_DELIVERY_HUBS.slice(0, 5).map((hub) => (
                    <button
                      key={hub.id}
                      type="button"
                      onClick={() =>
                        setSettingsDraft({
                          ...settingsDraft,
                          storeLat: hub.lat,
                          storeLng: hub.lng,
                        })
                      }
                      className="rounded-lg bg-white hover:bg-[#D70F64] hover:text-white border border-[#F1DCE6] px-2.5 py-1 text-[11px] font-semibold text-[#111827] cursor-pointer transition-colors"
                    >
                      {hub.area}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={storeMapPaste}
                  onChange={(e) => setStoreMapPaste(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'গুগল ম্যাপ শেয়ার লিংক বা lat,lng পেস্ট করুন...'
                      : 'Paste Google Maps link or lat,lng to move pin...'
                  }
                  className="flex-1 rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const parsed = parseGoogleMapsInput(storeMapPaste);
                    if (!parsed) {
                      showToast(
                        lang === 'bn'
                          ? 'সঠিক গুগল ম্যাপ লিংক বা কো-অর্ডিনেট দিন'
                          : 'Paste a valid Google Maps link or coordinates'
                      );
                      return;
                    }
                    setSettingsDraft({
                      ...settingsDraft,
                      storeLat: Number(parsed.lat.toFixed(4)),
                      storeLng: Number(parsed.lng.toFixed(4)),
                    });
                    setStoreMapPaste('');
                    showToast(lang === 'bn' ? 'স্টোর ম্যাপ পিন আপডেট হয়েছে — সেভ করুন' : 'Store pin updated — click Save below');
                  }}
                  className="rounded-xl bg-[#111827] hover:bg-[#D70F64] text-white px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  {lang === 'bn' ? 'পিন বসান' : 'Apply Pin'}
                </button>
              </div>

              <div
                data-testid="admin-settings-google-map"
                className="w-full h-44 rounded-xl overflow-hidden border border-[#F1DCE6] bg-white"
              >
                <iframe
                  title="Admin Store Pin Google Maps Preview"
                  src={`https://maps.google.com/maps?q=${Number(settingsDraft.storeLat || 23.7937).toFixed(4)},${Number(settingsDraft.storeLng || 90.4066).toFixed(4)}&hl=${lang === 'bn' ? 'bn' : 'en'}&z=15&output=embed`}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="w-full h-full border-0"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#475569] font-semibold mb-1">Support Email & Phone</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="email"
                  value={settingsDraft.supportEmail}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, supportEmail: e.target.value })}
                  className="rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={settingsDraft.supportPhone}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, supportPhone: e.target.value })}
                  className="rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#475569] font-semibold mb-1">SEO Meta Title</label>
              <input
                type="text"
                value={settingsDraft.seoTitle}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, seoTitle: e.target.value })}
                className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[#475569] font-semibold mb-1">SEO Meta Description</label>
              <textarea
                rows={2}
                value={settingsDraft.seoDescription}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, seoDescription: e.target.value })}
                className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="space-y-6 h-fit">
            <div className="rounded-3xl border border-[#F1DCE6] bg-white p-6 space-y-4">
              <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
                {lang === 'bn' ? 'হোমপেজ সেকশন ও প্রোডাক্ট গ্রিড নিয়ন্ত্রণ' : 'Frontend Sections & Grid Control'}
              </h2>
              <div className="space-y-2.5 text-xs">
                <div className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-3 flex items-center justify-between">
                  <span className="font-bold text-[#111827]">
                    {lang === 'bn' ? 'হোমপেজ গ্রিডে মোট পণ্যের সংখ্যা' : 'Homepage Grid Product Limit'}
                  </span>
                  <input
                    type="number"
                    min={6}
                    max={48}
                    value={settingsDraft.homeGridLimit}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        homeGridLimit: Math.max(6, Math.min(48, Number(e.target.value) || 24)),
                      })
                    }
                    className="w-20 rounded-xl border border-[#F1DCE6] bg-white px-2.5 py-1.5 text-center font-mono font-bold"
                  />
                </div>

                {(
                  [
                    ['showSeasonalCarousel', lang === 'bn' ? 'সিজনের সেরা লুক ক্যারোসেল' : 'Shop the Season Carousel'],
                    ['showOutfitInspiration', lang === 'bn' ? 'আউটফিট আইডিয়া ও ফ্যাশন গাইড' : 'Outfit Inspiration & Articles'],
                    ['showJustDropped', lang === 'bn' ? 'সদ্য এসেছে সেকশন' : 'Just Dropped Section'],
                    ['showLimitedEdition', lang === 'bn' ? 'লিমিটেড এডিশন সেকশন' : 'Limited Edition Highlight'],
                    ['showTrustStrip', lang === 'bn' ? 'ডেলিভারি ও পেমেন্ট ট্রাস্ট স্ট্রিপ' : 'Trust & Guarantee Strip'],
                    ['showStoreMapSection', lang === 'bn' ? 'লাইভ ফ্রি ডেলিভারি ম্যাপ ও হাব' : 'Free Interactive Delivery Map'],
                  ] as const
                ).map(([field, label]) => (
                  <label
                    key={field}
                    className="flex items-center justify-between rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] px-3.5 py-2.5 cursor-pointer font-medium"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(settingsDraft[field])}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, [field]: e.target.checked })
                      }
                      className="accent-[#D70F64]"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-[#F1DCE6] bg-white p-6 space-y-4">
              <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
                {lang === 'bn' ? 'পেমেন্ট গেটওয়ে ও অটো-রাইডার' : 'Payment Gateways & Auto-Dispatch'}
              </h2>
              <div className="space-y-3 text-xs">
                {data.paymentGateways.map((gw) => {
                  const isChecked =
                    gw.code === 'cod'
                      ? settingsDraft.codEnabled !== false
                      : gw.code === 'bkash'
                      ? settingsDraft.bkashEnabled !== false
                      : gw.code === 'nagad'
                      ? settingsDraft.nagadEnabled !== false
                      : gw.code === 'rocket'
                      ? settingsDraft.rocketEnabled !== false
                      : gw.code === 'upay'
                      ? settingsDraft.upayEnabled !== false
                      : settingsDraft.sslcommerzEnabled !== false;

                  const walletField: 'bkashNumber' | 'nagadNumber' | 'rocketNumber' | 'upayNumber' | null =
                    gw.code === 'bkash'
                      ? 'bkashNumber'
                      : gw.code === 'nagad'
                      ? 'nagadNumber'
                      : gw.code === 'rocket'
                      ? 'rocketNumber'
                      : gw.code === 'upay'
                      ? 'upayNumber'
                      : null;

                  return (
                    <div key={gw.code} className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-3 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-bold">{lang === 'bn' && gw.nameBn ? gw.nameBn : gw.name}</p>
                          <p className="text-[#475569]">
                            {gw.code === 'cod'
                              ? lang === 'bn' ? 'সক্রিয়' : 'Always ready'
                              : gw.liveApiConfigured
                              ? lang === 'bn' ? 'অফিশিয়াল API সক্রিয়' : 'Live API credentials active'
                              : gw.configured
                              ? lang === 'bn' ? 'ম্যানুয়াল সেন্ড মানি + TrxID চালু' : 'Manual Send Money + TrxID active'
                              : lang === 'bn' ? 'সার্ভার API কী প্রয়োজন' : 'Env credentials not set'}
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            if (gw.code === 'cod') setSettingsDraft({ ...settingsDraft, codEnabled: checked });
                            if (gw.code === 'bkash') setSettingsDraft({ ...settingsDraft, bkashEnabled: checked });
                            if (gw.code === 'nagad') setSettingsDraft({ ...settingsDraft, nagadEnabled: checked });
                            if (gw.code === 'rocket') setSettingsDraft({ ...settingsDraft, rocketEnabled: checked });
                            if (gw.code === 'upay') setSettingsDraft({ ...settingsDraft, upayEnabled: checked });
                            if (gw.code === 'sslcommerz') setSettingsDraft({ ...settingsDraft, sslcommerzEnabled: checked });
                          }}
                          className="accent-[#D70F64]"
                        />
                      </div>
                      {walletField ? (
                        <input
                          type="text"
                          value={settingsDraft[walletField] || ''}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, [walletField]: e.target.value })
                          }
                          placeholder={
                            lang === 'bn'
                              ? `${gw.nameBn} মার্চেন্ট/পার্সোনাল নম্বর (017...)`
                              : `${gw.name} Personal / Merchant Number (017...)`
                          }
                          className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-1.5 font-mono text-xs outline-none focus:border-[#D70F64]"
                        />
                      ) : null}
                    </div>
                  );
                })}

                <label className="flex items-center justify-between rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-3 cursor-pointer">
                  <span>{lang === 'bn' ? 'চেকআউটে স্বয়ংক্রিয়ভাবে রাইডার নির্ধারণ করুন' : 'Auto-Assign Available Delivery Staff on Checkout'}</span>
                  <input
                    type="checkbox"
                    checked={settingsDraft.autoAssignDelivery}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, autoAssignDelivery: e.target.checked })}
                    className="accent-[#D70F64]"
                  />
                </label>
              </div>

              {healthInfo ? (
                <div className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-4 space-y-2 text-xs">
                  <p className="font-bold uppercase tracking-wider text-[11px] text-[#D70F64]">
                    Next.js, Vercel & Supabase Status
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-[#475569]">
                    <span>Framework: {healthInfo.framework}</span>
                    <span>Vercel Config: {healthInfo.vercelReady ? 'Ready' : 'Pending'}</span>
                    <span>
                      Supabase Auth:{' '}
                      {healthInfo.supabase.clientConfigured ? 'Configured' : 'Env Not Set'}
                    </span>
                    <span>
                      Supabase DB:{' '}
                      {healthInfo.supabase.dbConnected ? 'Connected' : 'Fallback Active'}
                    </span>
                  </div>
                  {healthInfo.supabase.storageBuckets.length > 0 ? (
                    <p className="text-[11px] font-mono text-emerald-700">
                      Buckets: {healthInfo.supabase.storageBuckets.join(', ')}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-4 space-y-2.5 text-xs">
                <p className="font-bold uppercase tracking-wider text-[11px] text-[#D70F64]">
                  {lang === 'bn' ? 'অ্যাডমিন পাসকোড পরিবর্তন' : 'Update Admin Passcode'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="password"
                    minLength={4}
                    value={newAdminPinDraft}
                    onChange={(e) => setNewAdminPinDraft(e.target.value)}
                    placeholder={lang === 'bn' ? 'নতুন পাসকোড (কমপক্ষে ৪ অক্ষর)' : 'New passcode (min 4 chars)'}
                    className="flex-1 min-w-[160px] rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs font-mono outline-none focus:border-[#D70F64]"
                  />
                  <button
                    type="button"
                    disabled={updatingPin}
                    onClick={handleUpdateAdminPin}
                    className="rounded-xl bg-[#111827] hover:bg-[#D70F64] text-white px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {updatingPin
                      ? lang === 'bn'
                        ? 'আপডেট হচ্ছে...'
                        : 'Saving...'
                      : lang === 'bn'
                      ? 'পাসকোড সেভ'
                      : 'Update PIN'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white py-3.5 text-xs uppercase tracking-wider font-bold cursor-pointer"
              >
                {lang === 'bn' ? 'সাইট সেটিংস সেভ করুন' : 'Save Store Configuration'}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {/* TAB 8: SEO & ANALYTICS */}
      {tab === 'seo' ? (
        <AdminSeoPanel
          lang={lang}
          showToast={showToast}
          onSettingsUpdated={(updated) => {
            setSettingsDraft((prev) => (prev ? { ...prev, ...updated } : prev));
            void refreshStoreConfig();
          }}
        />
      ) : null}

      {/* TAB 9: BACKEND, EXTERNAL REST APIs, WEBHOOKS, COURIERS & AI */}
      {tab === 'integrations' ? (
        <AdminIntegrationsPanel lang={lang} originUrl={originUrl} showToast={showToast} />
      ) : null}
        </div>
      </div>
    </div>
  );
}
