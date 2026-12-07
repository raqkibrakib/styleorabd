'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import {
  ADULT_SIZES,
  formatBdt,
  KIDS_SIZES,
  ORDER_STATUS_META,
  STANDARD_COLORS,
} from '@/lib/bangladesh';
import type {
  Banner,
  Category,
  Coupon,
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
  profiles: ProfileUser[];
  settings: StoreSettings;
  paymentGateways: GatewayCapability[];
  notifications: NotificationItem[];
}

type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'fleet'
  | 'marketing'
  | 'community'
  | 'settings';

export function AdminDashboardClient() {
  const { lang, user, showToast, refreshStoreConfig } = useStore();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [data, setData] = useState<AdminOverviewData | null>(null);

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
  const [pImageUrl, setPImageUrl] = useState('/images/fashion_men_tailored.jpg');
  const [pGalleryUrls, setPGalleryUrls] = useState<string[]>([]);
  const [pSizes, setPSizes] = useState<string[]>(['S', 'M', 'L', 'XL']);
  const [pColors, setPColors] = useState<string[]>(['Black', 'White']);
  const [pDefaultStock, setPDefaultStock] = useState(15);
  const [uploadingImg, setUploadingImg] = useState(false);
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
  const [editingProdSlug, setEditingProdSlug] = useState<string | null>(null);
  const [editProdDraft, setEditProdDraft] = useState<{
    name: string;
    nameBn: string;
    originalPrice: number;
    discountedPrice: string;
    isNewArrival: boolean;
    isFeatured: boolean;
    isTrending: boolean;
    categoryId: number;
  } | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      if (res.status === 401 || res.status === 403) {
        setForbidden(true);
        return;
      }
      setForbidden(false);
      const json = (await res.json()) as AdminOverviewData;
      setData(json);
      setSettingsDraft(json.settings);
      setBannerDrafts(json.banners || []);
      if (json.categories.length) {
        setPCategoryId((prev) => prev || json.categories[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
    fetch('/api/health', { cache: 'no-store' })
      .then((r) => r.json())
      .then((h) => setHealthInfo(h))
      .catch(() => null);
  }, [loadOverview, user?.id]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('bucket', 'product-images');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Upload failed');
      } else {
        setPImageUrl(json.url);
        showToast(
          json.storage === 'supabase'
            ? 'Uploaded to Supabase Storage (product-images)'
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
        const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
        const json = await res.json();
        if (res.ok && json.url) {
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

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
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

    const res = await fetch('/api/products', {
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
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || 'Could not create product');
      return;
    }
    showToast(`Product "${json.product.name}" published!`);
    setShowAddProduct(false);
    setPName('');
    setPSku('');
    setPShort('');
    setPDesc('');
    setPGalleryUrls([]);
    void loadOverview();
  };

  const updateVariantStock = async (slug: string, variantId: number, stockQuantity: number) => {
    const res = await fetch(`/api/products/${slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ variants: [{ id: variantId, stockQuantity }] }),
    });
    if (res.ok) {
      showToast('Variant stock updated');
      void loadOverview();
    }
  };

  const toggleProductPublish = async (p: Product) => {
    const res = await fetch(`/api/products/${p.slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPublished: !p.isPublished }),
    });
    if (res.ok) {
      showToast(p.isPublished ? (lang === 'bn' ? 'পণ্য ড্রাফট করা হয়েছে' : 'Product unpublished') : (lang === 'bn' ? 'পণ্য পাবলিশ করা হয়েছে' : 'Product published'));
      void loadOverview();
    }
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
      originalPrice: p.originalPrice,
      discountedPrice: p.discountedPrice ? String(p.discountedPrice) : '',
      isNewArrival: p.isNewArrival,
      isFeatured: p.isFeatured,
      isTrending: p.isTrending,
      categoryId: p.categoryId,
    });
  };

  const saveEditProduct = async (e: React.FormEvent, slug: string) => {
    e.preventDefault();
    if (!editProdDraft) return;
    const res = await fetch(`/api/products/${slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: editProdDraft.name,
        nameBn: editProdDraft.nameBn,
        originalPrice: Number(editProdDraft.originalPrice),
        discountedPrice: editProdDraft.discountedPrice.trim()
          ? Number(editProdDraft.discountedPrice)
          : null,
        isNewArrival: editProdDraft.isNewArrival,
        isFeatured: editProdDraft.isFeatured,
        isTrending: editProdDraft.isTrending,
        categoryId: Number(editProdDraft.categoryId),
      }),
    });
    if (res.ok) {
      showToast(lang === 'bn' ? 'পণ্যের তথ্য আপডেট হয়েছে' : 'Product updated');
      setEditingProdSlug(null);
      setEditProdDraft(null);
      void loadOverview();
    } else {
      showToast(lang === 'bn' ? 'আপডেট ব্যর্থ হয়েছে' : 'Could not update product');
    }
  };

  const saveBanner = async (b: Banner) => {
    const res = await fetch('/api/admin/manage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_banner',
        id: b.id,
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
    if (res.ok) {
      await refreshStoreConfig();
      showToast(lang === 'bn' ? 'ব্যানার হোমপেজে সেভ হয়েছে!' : 'Banner updated on storefront');
      void loadOverview();
    } else {
      showToast(lang === 'bn' ? 'ব্যানার সেভ ব্যর্থ হয়েছে' : 'Failed to update banner');
    }
  };

  const deleteProduct = async (p: Product) => {
    const res = await fetch(`/api/products/${p.slug}`, { method: 'DELETE' });
    if (res.ok) {
      showToast(lang === 'bn' ? 'পণ্য মুছে ফেলা হয়েছে' : 'Product removed');
      void loadOverview();
    }
  };

  const updateOrderStatus = async (orderId: number, status: OrderStatus) => {
    const res = await fetch('/api/admin/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_status', orderId, status }),
    });
    if (res.ok) {
      showToast(`Order marked ${status.replace(/_/g, ' ')}`);
      void loadOverview();
    }
  };

  const assignRider = async (orderId: number, mode: 'auto' | 'manual', staffId?: number) => {
    const res = await fetch('/api/admin/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'assign_delivery', orderId, mode, staffId }),
    });
    const json = await res.json();
    if (!res.ok) showToast(json.error || 'Could not assign rider');
    else {
      showToast('Delivery assignment updated');
      void loadOverview();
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
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="p-16 text-center text-sm">
        {lang === 'bn' ? 'অ্যাডমিন প্যানেল লোড হচ্ছে...' : 'Loading Admin Console...'}
      </div>
    );
  }

  if (forbidden || !user || !data) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <ShieldCheck className="w-10 h-10 mx-auto text-[#D70F64]" />
        <h1 className="font-editorial text-4xl">
          {lang === 'bn' ? 'স্টোর অ্যাডমিন প্যানেল' : 'Store Admin Console'}
        </h1>
        <p className="text-sm text-[#475569]">
          {lang === 'bn'
            ? 'পণ্য, স্টক, অর্ডার ও পুরো ওয়েবসাইট নিয়ন্ত্রণের জন্য স্টোর ওনার অ্যাকাউন্ট দিয়ে লগইন করুন।'
            : 'Protected portal for the STYLEORA Store Owner and authorized Administrators.'}
        </p>
        <Link
          href="/login?next=/admin"
          className="inline-block rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-7 py-3 text-xs font-bold uppercase tracking-wider"
        >
          {lang === 'bn' ? 'অ্যাডমিন লগইন করুন' : 'Authenticate as Store Admin'}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div className="border-b border-[#F1DCE6] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#D70F64] mb-1">
            {lang === 'bn' ? 'স্টোর ম্যানেজমেন্ট সিস্টেম' : 'Single-Store Fashion Operations'} ·{' '}
            {user.role.replace(/_/g, ' ')}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#111827]">
            {lang === 'bn' ? 'STYLEORA অ্যাডমিন কন্ট্রোল প্যানেল' : 'STYLEORA Command Console'}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportOrdersCsv}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#F1DCE6] px-4 py-2 text-xs font-bold uppercase tracking-wider hover:border-[#D70F64] hover:text-[#D70F64] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />{' '}
            {lang === 'bn' ? 'অর্ডার CSV ডাউনলোড' : 'Export Orders CSV'}
          </button>
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> {lang === 'bn' ? 'রিফ্রেশ' : 'Sync'}
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#F1DCE6] pb-3">
        {(
          lang === 'bn'
            ? ([
                ['overview', 'সংক্ষিপ্ত বিশ্লেষণ'],
                ['products', `পণ্য ও স্টক (${data.products.length})`],
                ['orders', `অর্ডার ও রিটার্ন (${data.orders.length})`],
                ['fleet', `ডেলিভারি টিম (${data.deliveryStaff.length})`],
                ['marketing', 'হোমপেজ ব্যানার, ক্যাটাগরি ও কুপন'],
                ['community', 'রিভিউ ও ইউজার'],
                ['settings', 'সাইট সেটিংস, পেমেন্ট ও SEO'],
              ] as Array<[AdminTab, string]>)
            : ([
                ['overview', 'Overview & Analytics'],
                ['products', `Products & Stock (${data.products.length})`],
                ['orders', `Orders & Returns (${data.orders.length})`],
                ['fleet', `Delivery Fleet (${data.deliveryStaff.length})`],
                ['marketing', 'Banners, Categories & Coupons'],
                ['community', 'Reviews, Subscribers & Users'],
                ['settings', 'Store, Payments & SEO'],
              ] as Array<[AdminTab, string]>)
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
              tab === id
                ? 'bg-[#D70F64] text-white border-[#D70F64] shadow-xs'
                : 'bg-white border-[#F1DCE6] text-[#475569] hover:border-[#D70F64] hover:text-[#D70F64]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' ? (
        <div className="space-y-8">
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
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#475569]">{card.label}</p>
                <p className="font-mono text-xl font-bold text-[#111827] mt-1">{card.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 rounded-3xl border border-[#F1DCE6] p-5 bg-white">
              <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64] mb-4">
                Monthly Fashion Sales Trajectory (BDT)
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthlySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1DCE6" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="revenue" fill="#D70F64" radius={[8, 8, 0, 0]} name="Revenue (BDT)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-6 rounded-3xl border border-[#F1DCE6] p-5 bg-[#FFF5F9] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs uppercase tracking-wider font-extrabold flex items-center gap-1.5 text-[#D70F64]">
                  <TrendingUp className="w-4 h-4" /> Top Selling Garments (Best Sellers)
                </h2>
                <span className="text-[11px] font-mono font-bold text-[#475569]">Units Sold & Revenue</span>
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
                          {tp.sku} · Stock: {tp.totalStock} pcs
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="inline-block rounded-full bg-[#FFF5F9] border border-[#F1DCE6] px-2.5 py-0.5 font-mono font-bold text-[#D70F64]">
                        {tp.soldCount} sold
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

          <div className="rounded-3xl border border-[#F1DCE6] p-5 bg-[#FFF5F9] space-y-3">
            <h2 className="text-xs uppercase tracking-wider font-extrabold flex items-center gap-1.5 text-[#D70F64]">
              <AlertTriangle className="w-4 h-4" /> Low Stock Inventory Alerts (Per Size & Color)
            </h2>
            {data.lowStockVariants.length === 0 ? (
              <p className="text-xs text-[#475569]">All product variants have healthy stock levels.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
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
                      {v.stockQuantity} left
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* TAB 2: PRODUCTS & VARIANTS */}
      {tab === 'products' ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
              {lang === 'bn'
                ? 'পণ্য পরিচালনা এবং সাইজ ও কালার ভিত্তিক স্টক নিয়ন্ত্রণ'
                : 'Manage Catalog & Per-Size / Per-Color Inventory'}
            </h2>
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

          {showAddProduct ? (
            <form onSubmit={handleCreateProduct} className="rounded-3xl border border-[#D70F64]/30 bg-[#FFF5F9] p-6 space-y-5">
              <h3 className="font-editorial text-2xl text-[#111827]">
                {lang === 'bn' ? 'নতুন পোশাক প্রকাশ করুন' : 'Publish New Product'}
              </h3>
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
                  <div className="flex gap-2">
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
            {data.products.map((prod) => {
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
                        <label className="block font-semibold text-[#475569] mb-1">Original / Discount Price (৳)</label>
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
                      <div className="flex items-end justify-between gap-2">
                        <div className="flex flex-col gap-1">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editProdDraft.isNewArrival}
                              onChange={(e) => setEditProdDraft({ ...editProdDraft, isNewArrival: e.target.checked })}
                              className="accent-[#D70F64]"
                            />
                            New
                          </label>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editProdDraft.isFeatured}
                              onChange={(e) => setEditProdDraft({ ...editProdDraft, isFeatured: e.target.checked })}
                              className="accent-[#D70F64]"
                            />
                            Featured
                          </label>
                        </div>
                        <button
                          type="submit"
                          className="rounded-full bg-[#D70F64] text-white px-4 py-2 font-bold uppercase cursor-pointer"
                        >
                          {lang === 'bn' ? 'আপডেট সেভ' : 'Save'}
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
            <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
              {lang === 'bn' ? 'অর্ডার তালিকা ও ডেলিভারি নিয়ন্ত্রণ' : 'Orders & Fulfillment'}
            </h2>
            {data.orders.map((ord) => (
              <div key={ord.id} className="rounded-2xl border border-[#F1DCE6] bg-white p-5 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono font-bold text-[#111827]">{ord.orderNumber}</span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full border border-[#F1DCE6] bg-[#FFF5F9] text-[#D70F64] font-bold">
                        {lang === 'bn' ? ORDER_STATUS_META[ord.status].bn : ORDER_STATUS_META[ord.status].en}
                      </span>
                      <span className="text-xs font-mono text-[#475569]">
                        {ord.paymentMethod.toUpperCase()} ({ord.paymentStatus})
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] mt-1">
                      {ord.customerName} ({ord.customerPhone}) · {ord.deliveryAddress}, {ord.area}, {ord.district}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#111827] mr-2">
                      {formatBdt(ord.totalBdt, lang)}
                    </span>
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
                    <Link
                      href={`/track-order?order=${encodeURIComponent(ord.orderNumber)}&token=${encodeURIComponent(ord.trackingToken)}`}
                      className="rounded-full border border-[#D70F64] text-[#D70F64] hover:bg-[#FFF5F9] px-3.5 py-1.5 text-xs font-bold uppercase"
                    >
                      {lang === 'bn' ? 'ইনভয়েস' : 'Invoice'}
                    </Link>
                  </div>
                </div>
              </div>
            ))}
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
                        await fetch('/api/admin/orders', {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'approve_return',
                            orderId: r.orderId,
                            returnId: r.id,
                            returnStatus: 'completed',
                          }),
                        });
                        void loadOverview();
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
              const res = await fetch('/api/admin/manage', {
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
              const json = await res.json();
              if (!res.ok) showToast(json.error || 'Failed to add rider');
              else {
                setStaffName('');
                setStaffEmail('');
                setStaffPhone('');
                showToast(lang === 'bn' ? 'ডেলিভারি রাইডার যুক্ত হয়েছে' : 'Delivery staff registered');
                void loadOverview();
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
          {/* Homepage Banner Control */}
          <div className="rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] p-6 space-y-4">
            <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
              {lang === 'bn'
                ? 'হোমপেজ হিরো ও অফার ব্যানার কন্ট্রোল (লাইভ পরিবর্তন)'
                : 'Homepage Hero & Promo Banner Controls'}
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {bannerDrafts.map((bnr, idx) => (
                <div key={bnr.id} className="rounded-2xl border border-[#F1DCE6] bg-white p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold uppercase text-[#D70F64]">
                      #{bnr.id} · {bnr.placement}
                    </span>
                    <button
                      type="button"
                      onClick={() => void saveBanner(bnr)}
                      className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-4 py-1.5 text-[11px] font-bold uppercase cursor-pointer"
                    >
                      {lang === 'bn' ? 'ব্যানার সেভ করুন' : 'Save Banner'}
                    </button>
                  </div>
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
                      value={bnr.ctaLabelBn}
                      onChange={(e) => {
                        const next = [...bannerDrafts];
                        next[idx] = { ...bnr, ctaLabelBn: e.target.value };
                        setBannerDrafts(next);
                      }}
                      placeholder="বাটন টেক্সট (বাংলা)"
                      className="rounded-xl border border-[#F1DCE6] px-3 py-2"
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
                      className="rounded-xl border border-[#F1DCE6] px-3 py-2 font-mono"
                    />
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
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder={lang === 'bn' ? 'নতুন ক্যাটাগরির নাম' : 'New Category Name'}
                  className="flex-1 rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs"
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
                    if (!newCatName.trim()) return;
                    await fetch('/api/admin/manage', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'save_category', name: newCatName, audience: newCatAudience }),
                    });
                    setNewCatName('');
                    void loadOverview();
                  }}
                  className="rounded-full bg-[#D70F64] text-white px-4 py-2 text-xs font-bold uppercase cursor-pointer"
                >
                  {lang === 'bn' ? 'যোগ করুন' : 'Add'}
                </button>
              </div>
              <div className="divide-y divide-[#FFF5F9]">
                {data.categories.map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                    <span>{c.name} <span className="text-[#475569]">({c.slug})</span></span>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch('/api/admin/manage', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'delete_category', id: c.id }),
                        });
                        void loadOverview();
                      }}
                      className="text-[#475569] hover:text-[#D70F64] cursor-pointer"
                    >
                      {lang === 'bn' ? 'মুছুন' : 'Remove'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-[#F1DCE6] bg-white p-5 space-y-4">
              <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
                {lang === 'bn' ? 'প্রোমো কুপন ও ভাউচার' : 'Promo Coupons & Vouchers'}
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newCouponCode}
                  onChange={(e) => setNewCouponCode(e.target.value)}
                  placeholder="CODE (e.g. EID20)"
                  className="rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs font-mono uppercase"
                />
                <input
                  type="text"
                  value={newCouponTitle}
                  onChange={(e) => setNewCouponTitle(e.target.value)}
                  placeholder="Title"
                  className="rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs"
                />
                <select
                  value={newCouponType}
                  onChange={(e) => setNewCouponType(e.target.value as typeof newCouponType)}
                  className="rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs"
                >
                  <option value="percentage">Percentage %</option>
                  <option value="fixed">Fixed BDT</option>
                  <option value="free_shipping">Free Shipping</option>
                </select>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={newCouponVal}
                    onChange={(e) => setNewCouponVal(Number(e.target.value))}
                    placeholder="Value"
                    className="w-20 rounded-xl border border-[#F1DCE6] px-2 py-2 text-xs font-mono"
                  />
                  <input
                    type="number"
                    value={newCouponMin}
                    onChange={(e) => setNewCouponMin(Number(e.target.value))}
                    placeholder="Min ৳"
                    className="flex-1 rounded-xl border border-[#F1DCE6] px-2 py-2 text-xs font-mono"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (!newCouponCode.trim()) return;
                  await fetch('/api/admin/manage', {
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
                  setNewCouponCode('');
                  setNewCouponTitle('');
                  void loadOverview();
                }}
                className="rounded-full bg-[#D70F64] text-white px-4 py-2 text-xs font-bold uppercase cursor-pointer"
              >
                {lang === 'bn' ? 'কুপন তৈরি করুন' : 'Create Coupon'}
              </button>

              <div className="divide-y divide-[#FFF5F9]">
                {data.coupons.map((cp) => (
                  <div key={cp.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-mono font-semibold">{cp.code}</span> — {cp.title}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch('/api/admin/manage', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'delete_coupon', id: cp.id }),
                        });
                        void loadOverview();
                      }}
                      className="text-[#475569] hover:text-[#D70F64] cursor-pointer"
                    >
                      {lang === 'bn' ? 'মুছুন' : 'Delete'}
                    </button>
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
                        onBlur={async (e) => {
                          const chargeBdt = Number(e.target.value);
                          await fetch('/api/admin/manage', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'update_shipping_zone', id: z.id, chargeBdt }),
                          });
                          showToast(lang === 'bn' ? 'ডেলিভারি চার্জ আপডেট হয়েছে' : 'Shipping charge updated');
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

      {/* TAB 6: REVIEWS, NEWSLETTER & USERS */}
      {tab === 'community' ? (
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
                        await fetch('/api/admin/manage', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'moderate_review',
                            reviewId: r.id,
                            isApproved: !r.isApproved,
                          }),
                        });
                        void loadOverview();
                      }}
                      className="underline cursor-pointer"
                    >
                      {r.isApproved ? (lang === 'bn' ? 'লুকান' : 'Hide') : (lang === 'bn' ? 'অনুমোদন' : 'Approve')}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch('/api/admin/manage', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'delete_review', reviewId: r.id }),
                        });
                        void loadOverview();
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
                    disabled={user.role !== 'super_admin'}
                    onChange={async (e) => {
                      const res = await fetch('/api/admin/manage', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          action: 'update_user_role',
                          userId: prof.id,
                          role: e.target.value as UserRole,
                          status: prof.status,
                        }),
                      });
                      if (res.ok) {
                        showToast('Role updated');
                        void loadOverview();
                      }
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
      ) : null}

      {/* TAB 7: WEBSITE, PAYMENTS & SEO SETTINGS */}
      {tab === 'settings' && settingsDraft ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await fetch('/api/admin/manage', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'update_settings', settings: settingsDraft }),
            });
            if (res.ok) {
              await refreshStoreConfig();
              showToast(lang === 'bn' ? 'সাইট সেটিংস সেভ হয়েছে!' : 'Store settings saved');
            }
          }}
          className="grid grid-cols-1 lg:grid-cols-2 gap-8"
        >
          <div className="rounded-3xl border border-[#F1DCE6] bg-white p-6 space-y-4">
            <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
              {lang === 'bn' ? 'স্টোর ব্র্যান্ডিং, যোগাযোগ ও SEO' : 'Brand, Contact & SEO'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#475569] font-semibold mb-1">Brand Name</label>
                <input
                  type="text"
                  value={settingsDraft.brandName}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, brandName: e.target.value })}
                  className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[#475569] font-semibold mb-1">WhatsApp Number</label>
                <input
                  type="text"
                  value={settingsDraft.whatsappNumber}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })}
                  className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#475569] font-semibold mb-1">Announcement Bar (EN)</label>
              <input
                type="text"
                value={settingsDraft.announcementText}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, announcementText: e.target.value })}
                className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[#475569] font-semibold mb-1">টপ নোটিশ বার (বাংলা)</label>
              <input
                type="text"
                value={settingsDraft.announcementTextBn}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, announcementTextBn: e.target.value })}
                className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[#475569] font-semibold mb-1">Store Address</label>
              <input
                type="text"
                value={settingsDraft.storeAddress}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, storeAddress: e.target.value })}
                className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-xs"
              />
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

          <div className="rounded-3xl border border-[#F1DCE6] bg-white p-6 space-y-4 h-fit">
            <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
              {lang === 'bn' ? 'পেমেন্ট গেটওয়ে ও অটো-রাইডার' : 'Payment Gateways & Auto-Dispatch'}
            </h2>
            <div className="space-y-3 text-xs">
              {data.paymentGateways.map((gw) => (
                <div key={gw.code} className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-3 flex items-center justify-between">
                  <div>
                    <p className="font-bold">{lang === 'bn' && gw.nameBn ? gw.nameBn : gw.name}</p>
                    <p className="text-[#475569]">{gw.configured ? 'Credentials active' : 'Env credentials not set'}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={
                      gw.code === 'cod'
                        ? settingsDraft.codEnabled
                        : gw.code === 'bkash'
                          ? settingsDraft.bkashEnabled
                          : gw.code === 'nagad'
                            ? settingsDraft.nagadEnabled
                            : settingsDraft.sslcommerzEnabled
                    }
                    onChange={(e) => {
                      const checked = e.target.checked;
                      if (gw.code === 'cod') setSettingsDraft({ ...settingsDraft, codEnabled: checked });
                      if (gw.code === 'bkash') setSettingsDraft({ ...settingsDraft, bkashEnabled: checked });
                      if (gw.code === 'nagad') setSettingsDraft({ ...settingsDraft, nagadEnabled: checked });
                      if (gw.code === 'sslcommerz') setSettingsDraft({ ...settingsDraft, sslcommerzEnabled: checked });
                    }}
                    className="accent-[#D70F64]"
                  />
                </div>
              ))}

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

            <button
              type="submit"
              className="w-full rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white py-3.5 text-xs uppercase tracking-wider font-bold cursor-pointer"
            >
              {lang === 'bn' ? 'সাইট সেটিংস সেভ করুন' : 'Save Store Configuration'}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
