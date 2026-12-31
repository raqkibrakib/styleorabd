'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  FileSearch,
  Globe,
  Laptop,
  MousePointerClick,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  TrendingUp,
  Users,
  Wand2,
} from 'lucide-react';
import { authFetch } from '@/lib/auth-client';
import { buildSmartProductSeo } from '@/lib/analytics';
import type { Lang, TrafficSourceType } from '@/types/fashion';
import type { SeoAuditResult } from '@/lib/seo-integrations';
import type { SiteAnalyticsSummary } from '@/lib/analytics';

const AdminSeoTrafficChart = dynamic(
  () => import('@/components/AdminSeoTrafficChart').then((m) => m.AdminSeoTrafficChart),
  {
    ssr: false,
    loading: () => <div className="h-full w-full rounded-2xl bg-[#FFF5F9] animate-pulse" />,
  }
);

type SeoSubTab = 'overview' | 'setup' | 'products' | 'tools';

interface SeoFormState {
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  googleVerificationCode: string;
  bingVerificationCode: string;
  yandexVerificationCode: string;
  gaMeasurementId: string;
  gtmId: string;
  metaPixelId: string;
  robotsIndexEnabled: boolean;
}

interface SeoAuditPayload {
  siteUrl: string;
  indexNowConfigured: boolean;
  audit: SeoAuditResult;
  analytics: SiteAnalyticsSummary;
  sitemapStats: {
    totalUrls: number;
    staticPages: number;
    productPages: number;
    categories: number;
  };
  settings: SeoFormState;
  effective: {
    googleVerificationCode: string;
    bingVerificationCode: string;
    yandexVerificationCode: string;
    gaMeasurementId: string;
    gtmId: string;
    metaPixelId: string;
    robotsIndexEnabled: boolean;
  };
  endpoints: {
    sitemap: string;
    robots: string;
    manifest: string;
    ogImage: string;
    twitterImage: string;
  };
}

interface ProductSeoRow {
  id: number;
  name: string;
  nameBn: string;
  slug: string;
  categoryName: string;
  material: string;
  mainImageUrl: string;
  originalPrice: number;
  discountedPrice: number | null;
  isPublished: boolean;
  seoTitle: string;
  seoDescription: string;
}

const EMPTY_FORM: SeoFormState = {
  seoTitle: '',
  seoDescription: '',
  seoKeywords: '',
  googleVerificationCode: '',
  bingVerificationCode: '',
  yandexVerificationCode: '',
  gaMeasurementId: '',
  gtmId: '',
  metaPixelId: '',
  robotsIndexEnabled: true,
};

const SOURCE_LABELS: Record<TrafficSourceType, { en: string; bn: string; color: string }> = {
  organic: { en: 'Organic Search', bn: 'অর্গানিক সার্চ (Google/Bing)', color: 'bg-emerald-500' },
  social: { en: 'Social Media', bn: 'সোশ্যাল মিডিয়া', color: 'bg-[#D70F64]' },
  direct: { en: 'Direct Traffic', bn: 'সরাসরি ভিজিট', color: 'bg-sky-500' },
  campaign: { en: 'UTM Campaign', bn: 'ক্যাম্পেইন / বিজ্ঞাপন', color: 'bg-amber-500' },
  referral: { en: 'Referrals', bn: 'রেফারেল লিংক', color: 'bg-violet-500' },
};

export function AdminSeoPanel({
  lang,
  showToast,
  onSettingsUpdated,
}: {
  lang: Lang;
  showToast: (msg: string, tone?: 'success' | 'error') => void;
  onSettingsUpdated?: (updated: Partial<SeoFormState>) => void;
}) {
  const [subTab, setSubTab] = useState<SeoSubTab>('overview');
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(14);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [data, setData] = useState<SeoAuditPayload | null>(null);
  const [form, setForm] = useState<SeoFormState>(EMPTY_FORM);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [indexNowMsg, setIndexNowMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Product SEO Manager state
  const [products, setProducts] = useState<ProductSeoRow[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productQuery, setProductQuery] = useState('');
  const [productFilter, setProductFilter] = useState<'all' | 'missing' | 'complete'>('all');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [savingProductId, setSavingProductId] = useState<number | null>(null);
  const [bulkFilling, setBulkFilling] = useState(false);

  const loadAudit = useCallback(
    async (range: number = rangeDays) => {
      setLoading(true);
      try {
        const res = await authFetch(`/api/seo/audit?range=${range}`, { cache: 'no-store' });
        const json = (await res.json()) as SeoAuditPayload & { error?: string };
        if (!res.ok) {
          showToast(json.error || 'Failed to load SEO audit.', 'error');
          return;
        }
        setData(json);
        setForm(json.settings);
      } catch {
        showToast(lang === 'bn' ? 'SEO অডিট লোড করা যায়নি।' : 'Failed to load SEO audit.', 'error');
      } finally {
        setLoading(false);
      }
    },
    [lang, rangeDays, showToast]
  );

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    try {
      const res = await authFetch('/api/seo/products', { cache: 'no-store' });
      const json = (await res.json()) as { products?: ProductSeoRow[]; error?: string };
      if (!res.ok) {
        showToast(json.error || 'Failed to load product SEO list.', 'error');
        return;
      }
      setProducts(json.products || []);
    } catch {
      showToast(lang === 'bn' ? 'প্রোডাক্ট SEO তালিকা লোড হয়নি।' : 'Failed to load product SEO list.', 'error');
    } finally {
      setProductsLoading(false);
    }
  }, [lang, showToast]);

  useEffect(() => {
    void loadAudit(rangeDays);
  }, [loadAudit, rangeDays]);

  useEffect(() => {
    if (subTab === 'products' && products.length === 0) {
      void loadProducts();
    }
  }, [subTab, products.length, loadProducts]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        seoTitle: form.seoTitle,
        seoDescription: form.seoDescription,
        seoKeywords: form.seoKeywords,
        googleVerificationCode: form.googleVerificationCode,
        bingVerificationCode: form.bingVerificationCode,
        yandexVerificationCode: form.yandexVerificationCode,
        gaMeasurementId: form.gaMeasurementId,
        gtmId: form.gtmId,
        metaPixelId: form.metaPixelId,
        robotsIndexEnabled: form.robotsIndexEnabled,
      };
      const res = await authFetch('/api/admin/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_settings',
          settings: payload,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(json.error || 'Failed to save SEO settings.', 'error');
        return;
      }
      onSettingsUpdated?.(payload);
      showToast(
        lang === 'bn' ? 'SEO ও অ্যানালিটিক্স সেটিংস সেভ হয়েছে!' : 'SEO & Analytics settings saved!',
        'success'
      );
      await loadAudit(rangeDays);
    } catch {
      showToast(lang === 'bn' ? 'সেভ করতে সমস্যা হয়েছে।' : 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePingIndexNow = async () => {
    setPinging(true);
    setIndexNowMsg(null);
    try {
      const res = await authFetch('/api/seo/indexnow', { method: 'POST' });
      const json = (await res.json()) as {
        ok?: boolean;
        submittedCount?: number;
        host?: string;
        error?: string;
      };
      if (!res.ok) {
        const msg = json.error || 'IndexNow ping failed.';
        setIndexNowMsg({ ok: false, text: msg });
        showToast(msg, 'error');
        return;
      }
      const msg =
        lang === 'bn'
          ? `${json.submittedCount ?? 0}টি পেজ Bing ও Yandex (IndexNow)-এ পাঠানো হয়েছে।`
          : `Submitted ${json.submittedCount ?? 0} URLs to IndexNow (${json.host ?? ''}).`;
      setIndexNowMsg({ ok: true, text: msg });
      showToast(msg, 'success');
    } catch {
      const msg = lang === 'bn' ? 'IndexNow সার্ভারে যোগাযোগ করা যায়নি।' : 'Could not reach IndexNow.';
      setIndexNowMsg({ ok: false, text: msg });
      showToast(msg, 'error');
    } finally {
      setPinging(false);
    }
  };

  const handleResetAnalytics = async () => {
    setResetting(true);
    try {
      const res = await authFetch('/api/seo/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(json.error || 'Failed to reset analytics.', 'error');
        return;
      }
      setConfirmReset(false);
      showToast(
        lang === 'bn' ? 'অ্যানালিটিক্স ডেটা রিসেট হয়েছে।' : 'Analytics data reset.',
        'success'
      );
      await loadAudit(rangeDays);
    } catch {
      showToast(lang === 'bn' ? 'রিসেট করা যায়নি।' : 'Reset failed.', 'error');
    } finally {
      setResetting(false);
    }
  };

  const handleSaveProductSeo = async (productId: number, title: string, desc: string) => {
    setSavingProductId(productId);
    try {
      const res = await authFetch('/api/seo/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_one',
          productId,
          seoTitle: title,
          seoDescription: desc,
        }),
      });
      const json = (await res.json()) as {
        product?: { id: number; seoTitle: string; seoDescription: string };
        error?: string;
      };
      if (!res.ok) {
        showToast(json.error || 'Failed to update product SEO.', 'error');
        return;
      }
      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId
            ? {
                ...p,
                seoTitle: json.product?.seoTitle ?? title,
                seoDescription: json.product?.seoDescription ?? desc,
              }
            : p
        )
      );
      setEditingId(null);
      showToast(lang === 'bn' ? 'প্রোডাক্ট SEO আপডেট হয়েছে!' : 'Product SEO updated!', 'success');
      void loadAudit(rangeDays);
    } catch {
      showToast(lang === 'bn' ? 'আপডেট করতে সমস্যা হয়েছে।' : 'Failed to update.', 'error');
    } finally {
      setSavingProductId(null);
    }
  };

  const handleBulkAutoFill = async () => {
    setBulkFilling(true);
    try {
      const res = await authFetch('/api/seo/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'auto_fill_missing' }),
      });
      const json = (await res.json()) as { updatedCount?: number; error?: string };
      if (!res.ok) {
        showToast(json.error || 'Auto-fill failed.', 'error');
        return;
      }
      const count = json.updatedCount ?? 0;
      showToast(
        lang === 'bn'
          ? `${count}টি প্রোডাক্টে স্মার্ট SEO অটো-ফিল হয়েছে!`
          : `Auto-filled SEO for ${count} product(s)!`,
        'success'
      );
      await Promise.all([loadProducts(), loadAudit(rangeDays)]);
    } catch {
      showToast(lang === 'bn' ? 'অটো-ফিল ব্যর্থ হয়েছে।' : 'Auto-fill failed.', 'error');
    } finally {
      setBulkFilling(false);
    }
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      showToast(lang === 'bn' ? 'লিংক কপি হয়েছে!' : 'Copied to clipboard!', 'success');
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      showToast(lang === 'bn' ? 'কপি করা যায়নি।' : 'Failed to copy.', 'error');
    }
  };

  const keywordTags = useMemo(
    () =>
      form.seoKeywords
        .split(/[,\n;|]+/)
        .map((k) => k.trim())
        .filter(Boolean)
        .slice(0, 40),
    [form.seoKeywords]
  );

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products.filter((p) => {
      const complete = Boolean(p.seoTitle.trim()) && Boolean(p.seoDescription.trim());
      if (productFilter === 'missing' && complete) return false;
      if (productFilter === 'complete' && !complete) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.nameBn.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    });
  }, [products, productQuery, productFilter]);

  const missingCount = useMemo(
    () => products.filter((p) => !p.seoTitle.trim() || !p.seoDescription.trim()).length,
    [products]
  );

  const score = data?.audit.score ?? 0;
  const scoreTone =
    score >= 80
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : score >= 55
      ? 'text-amber-700 bg-amber-50 border-amber-200'
      : 'text-rose-700 bg-rose-50 border-rose-200';
  const barTone =
    score >= 80 ? 'bg-emerald-500' : score >= 55 ? 'bg-amber-500' : 'bg-rose-500';

  const titleLen = form.seoTitle.trim().length;
  const descLen = form.seoDescription.trim().length;
  const previewTitle =
    form.seoTitle.trim() || 'STYLEORA — Contemporary Fashion Store in Bangladesh';
  const previewDesc =
    form.seoDescription.trim() ||
    'Shop seasonal menswear, womenswear, kids outfits, denim, and hand-embroidered Panjabis across Bangladesh with bKash, Nagad, Cards & Cash on Delivery.';
  const previewUrl = data?.siteUrl || 'https://styleorabd.vercel.app';
  const analytics = data?.analytics;
  const hasTraffic = (analytics?.totals.pageViews ?? 0) > 0;

  if (loading && !data) {
    return (
      <div className="rounded-3xl border border-[#F1DCE6] bg-white p-8 text-center text-sm text-[#6B7280]">
        {lang === 'bn' ? 'SEO ও অ্যানালিটিক্স লোড হচ্ছে...' : 'Loading SEO & Analytics command center...'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Command Center Header + Sub-tab Rail */}
      <div className="rounded-3xl border border-[#F1DCE6] bg-gradient-to-br from-[#FFF5F9] via-white to-[#F0F9FF] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D70F64]">
              <Sparkles className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'SEO ও ট্রাফিক অ্যানালিটিক্স হাব' : 'SEO & Traffic Analytics Hub'}
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#111827] leading-snug">
              {lang === 'bn'
                ? 'সার্চ ইঞ্জিন অপটিমাইজেশন ও ভিজিটর ম্যানেজার'
                : 'Search Optimization & Visitor Analytics'}
            </h2>
            <p className="text-xs text-[#4B5563]">
              {lang === 'bn'
                ? 'রিয়েল-টাইম ভিজিটর রিপোর্ট দেখুন, মেটা ট্যাগ, প্রোডাক্ট SEO, GA4/Meta Pixel ও সাইটম্যাপ এক জায়গা থেকেই ম্যানেজ করুন।'
                : 'Monitor live storefront traffic and manage meta tags, product SEO, GA4/GTM/Pixel tracking, and sitemaps in one place.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className={`flex items-center gap-2 rounded-2xl border px-4 py-2 ${scoreTone}`}>
              <span className="text-2xl font-black leading-none">{score}</span>
              <div className="text-[10px] font-bold leading-tight uppercase tracking-wide">
                <div>{lang === 'bn' ? 'SEO স্কোর' : 'SEO Score'}</div>
                <div className="opacity-80">/ 100</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadAudit(rangeDays)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F1DCE6] bg-white px-3.5 py-2.5 text-xs font-bold text-[#111827] hover:border-[#D70F64] hover:text-[#D70F64] transition-colors cursor-pointer"
              aria-label="Refresh SEO & Analytics"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div
          role="tablist"
          aria-label="SEO and Analytics sections"
          className="flex flex-wrap gap-2 pt-1 border-t border-[#F1DCE6]/80"
        >
          {(
            [
              {
                id: 'overview',
                label: lang === 'bn' ? 'অ্যানালিটিক্স ও ওভারভিউ' : 'Analytics & Overview',
                icon: BarChart3,
              },
              {
                id: 'setup',
                label: lang === 'bn' ? 'SEO সেটআপ ও ট্র্যাকিং' : 'Meta, Social & Tracking',
                icon: ShieldCheck,
              },
              {
                id: 'products',
                label: lang === 'bn' ? 'প্রোডাক্ট SEO এডিটর' : 'Product SEO Editor',
                icon: FileSearch,
                badge:
                  data && data.audit.missingSeoProducts.length > 0
                    ? data.audit.missingSeoProducts.length
                    : undefined,
              },
              {
                id: 'tools',
                label: lang === 'bn' ? 'সাইটম্যাপ ও টুলস' : 'Sitemap, Schema & Tools',
                icon: Code2,
              },
            ] as Array<{ id: SeoSubTab; label: string; icon: typeof BarChart3; badge?: number }>
          ).map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                data-testid={`seo-subtab-${item.id}`}
                aria-selected={active}
                onClick={() => setSubTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D70F64] text-white shadow-xs'
                    : 'bg-white text-[#475569] border border-[#F1DCE6] hover:text-[#111827] hover:border-[#D70F64]/40'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.badge ? (
                  <span
                    className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                      active ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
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

      {/* ================= SUB-TAB 1: ANALYTICS & OVERVIEW ================= */}
      {subTab === 'overview' ? (
        <div className="space-y-6">
          {/* Range Switch + KPIs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-extrabold text-[#111827] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#D70F64]" />
              {lang === 'bn'
                ? 'লাইভ স্টোরফ্রন্ট ট্রাফিক অ্যানালিটিক্স'
                : 'First-Party Storefront Traffic Analytics'}
            </h3>
            <div className="inline-flex rounded-xl border border-[#F1DCE6] bg-white p-1 gap-1">
              {([7, 14, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setRangeDays(days)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    rangeDays === days
                      ? 'bg-[#111827] text-white'
                      : 'text-[#64748B] hover:text-[#111827]'
                  }`}
                >
                  {lang === 'bn' ? `${days} দিন` : `${days}D`}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: lang === 'bn' ? 'মোট পেজ ভিউ' : 'Total Page Views',
                value: (analytics?.totals.pageViews ?? 0).toLocaleString(),
                sub:
                  lang === 'bn'
                    ? `সর্বমোট: ${(analytics?.totals.allTimePageViews ?? 0).toLocaleString()}`
                    : `All-time: ${(analytics?.totals.allTimePageViews ?? 0).toLocaleString()}`,
                icon: Eye,
                tone: 'text-[#D70F64] bg-[#FFF5F9]',
              },
              {
                label: lang === 'bn' ? 'ইউনিক ভিজিটর' : 'Unique Visitors',
                value: (analytics?.totals.uniqueVisitors ?? 0).toLocaleString(),
                sub: lang === 'bn' ? `গত ${rangeDays} দিনে` : `Last ${rangeDays} days`,
                icon: Users,
                tone: 'text-sky-600 bg-sky-50',
              },
              {
                label: lang === 'bn' ? 'প্রোডাক্ট ভিউ' : 'Product Views',
                value: (analytics?.totals.productViews ?? 0).toLocaleString(),
                sub:
                  lang === 'bn'
                    ? `সর্বমোট: ${(analytics?.totals.allTimeProductViews ?? 0).toLocaleString()}`
                    : `All-time: ${(analytics?.totals.allTimeProductViews ?? 0).toLocaleString()}`,
                icon: MousePointerClick,
                tone: 'text-emerald-600 bg-emerald-50',
              },
              {
                label: lang === 'bn' ? 'কনভার্সন রেট' : 'Order Conversion',
                value: `${analytics?.totals.conversionRatePct ?? 0}%`,
                sub:
                  lang === 'bn'
                    ? `${analytics?.totals.ordersCount ?? 0}টি অর্ডার (${rangeDays} দিন)`
                    : `${analytics?.totals.ordersCount ?? 0} orders (${rangeDays}D)`,
                icon: TrendingUp,
                tone: 'text-amber-600 bg-amber-50',
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="rounded-2xl border border-[#F1DCE6] bg-white p-4 sm:p-5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#64748B]">{kpi.label}</span>
                    <span className={`rounded-xl p-2 ${kpi.tone}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                  </div>
                  <p className="text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-normal tabular-nums">
                    {kpi.value}
                  </p>
                  <p className="text-[11px] text-[#64748B]">{kpi.sub}</p>
                </div>
              );
            })}
          </div>

          {/* Trend Chart + Sources/Devices */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold text-[#111827]">
                    {lang === 'bn' ? 'দৈনিক ভিজিটর ও প্রোডাক্ট ভিউ ট্রেন্ড' : 'Daily Traffic & Product Views'}
                  </h4>
                  <p className="text-xs text-[#64748B]">
                    {lang === 'bn'
                      ? 'প্রাইভেসি-সুরক্ষিত বিল্ট-ইন অ্যানালিটিক্স (কোনো ব্যক্তিগত তথ্য সংরক্ষিত হয় না)'
                      : 'Privacy-safe built-in tracking — no raw IPs or personal data stored.'}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-semibold text-[#475569]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#D70F64]" />
                    {lang === 'bn' ? 'পেজ ভিউ' : 'Page Views'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#0284C7]" />
                    {lang === 'bn' ? 'প্রোডাক্ট ভিউ' : 'Product Views'}
                  </span>
                </div>
              </div>

              <div className="h-64 w-full">
                {hasTraffic ? (
                  <AdminSeoTrafficChart
                    data={analytics?.series || []}
                    viewsLabel={lang === 'bn' ? 'পেজ ভিউ' : 'Page Views'}
                    productViewsLabel={lang === 'bn' ? 'প্রোডাক্ট ভিউ' : 'Product Views'}
                  />
                ) : (
                  <div className="h-full rounded-2xl border border-dashed border-[#E5E7EB] bg-[#FAFAFA] flex flex-col items-center justify-center p-6 text-center space-y-2">
                    <BarChart3 className="w-8 h-8 text-[#D70F64]/60" />
                    <p className="text-sm font-bold text-[#111827]">
                      {lang === 'bn' ? 'এখনো কোনো ভিজিটর ডেটা জমা হয়নি' : 'No visitor data recorded yet'}
                    </p>
                    <p className="text-xs text-[#64748B] max-w-sm">
                      {lang === 'bn'
                        ? 'ক্রেতারা স্টোরফ্রন্ট, প্রোডাক্ট বা সার্চ পেজ ভিজিট করা মাত্রই রিয়েল-টাইম গ্রাফ ও রিপোর্ট এখানে দেখাবে।'
                        : 'As shoppers browse pages, products, or search queries, live charts and insights will appear here automatically.'}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-4 space-y-5">
              {/* Traffic Sources */}
              <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 space-y-3.5">
                <h4 className="text-sm font-extrabold text-[#111827]">
                  {lang === 'bn' ? 'ট্রাফিক সোর্স' : 'Traffic Sources'}
                </h4>
                <div className="space-y-3">
                  {(analytics?.sources || []).map((s) => {
                    const meta = SOURCE_LABELS[s.source];
                    return (
                      <div key={s.source} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#111827]">
                            {lang === 'bn' ? meta.bn : meta.en}
                          </span>
                          <span className="font-mono text-[#64748B] tabular-nums">
                            {s.count} ({s.sharePct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#F3F4F6] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${meta.color} transition-all duration-500`}
                            style={{ width: `${s.sharePct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Device Breakdown */}
              <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 space-y-3">
                <h4 className="text-sm font-extrabold text-[#111827]">
                  {lang === 'bn' ? 'ডিভাইস ব্যবহার' : 'Device Breakdown'}
                </h4>
                <div className="grid grid-cols-3 gap-2">
                  {(analytics?.devices || []).map((d) => {
                    const Icon =
                      d.device === 'mobile'
                        ? Smartphone
                        : d.device === 'tablet'
                        ? Tablet
                        : Laptop;
                    return (
                      <div
                        key={d.device}
                        className="rounded-2xl border border-[#F3F4F6] bg-[#FAFAFA] p-3 text-center space-y-1"
                      >
                        <Icon className="w-4 h-4 mx-auto text-[#D70F64]" />
                        <p className="text-sm font-black text-[#111827] font-mono">
                          {d.sharePct}%
                        </p>
                        <p className="text-[11px] font-semibold capitalize text-[#64748B]">
                          {d.device}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Top Pages, Top Products & Top Searches */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 space-y-3">
              <h4 className="text-sm font-extrabold text-[#111827]">
                {lang === 'bn' ? 'শীর্ষ ভিজিটেড পেজ' : 'Top Visited Pages'}
              </h4>
              {analytics?.topPages.length ? (
                <div className="space-y-2">
                  {analytics.topPages.map((row) => (
                    <div
                      key={row.path}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#FAFAFA] border border-[#F3F4F6] px-3 py-2 text-xs"
                    >
                      <span className="font-mono text-[#111827] truncate">{row.path}</span>
                      <span className="font-bold font-mono text-[#D70F64] shrink-0">
                        {row.views}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#64748B]">
                  {lang === 'bn' ? 'এখনো কোনো পেজ ভিউ রেকর্ড হয়নি।' : 'No page views recorded yet.'}
                </p>
              )}
            </div>

            <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 space-y-3">
              <h4 className="text-sm font-extrabold text-[#111827]">
                {lang === 'bn' ? 'সর্বাধিক দেখা প্রোডাক্ট' : 'Most Viewed Products'}
              </h4>
              {analytics?.topProducts.length ? (
                <div className="space-y-2">
                  {analytics.topProducts.map((p) => (
                    <Link
                      key={p.slug}
                      href={`/products/${p.slug}`}
                      target="_blank"
                      className="flex items-center gap-2.5 rounded-xl bg-[#FAFAFA] border border-[#F3F4F6] hover:border-[#D70F64]/40 px-2.5 py-2 transition-colors"
                    >
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="w-8 h-10 rounded-lg object-cover bg-[#F3F1ED] shrink-0"
                      />
                      <span className="text-xs font-semibold text-[#111827] truncate flex-1">
                        {p.name}
                      </span>
                      <span className="text-xs font-bold font-mono text-sky-600 shrink-0">
                        {p.views} {lang === 'bn' ? 'ভিউ' : 'views'}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#64748B]">
                  {lang === 'bn' ? 'প্রোডাক্ট ভিউ ডেটা এখনো খালি।' : 'No product views recorded yet.'}
                </p>
              )}
            </div>

            <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 space-y-3">
              <h4 className="text-sm font-extrabold text-[#111827]">
                {lang === 'bn' ? 'জনপ্রিয় সার্চ কীওয়ার্ড' : 'Top Store Searches'}
              </h4>
              {analytics?.topSearches.length ? (
                <div className="flex flex-wrap gap-2">
                  {analytics.topSearches.map((s) => (
                    <span
                      key={s.query}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#F1DCE6] bg-[#FFF5F9] px-3 py-1.5 text-xs font-semibold text-[#111827]"
                    >
                      <span>{s.query}</span>
                      <span className="font-mono text-[10px] font-bold text-[#D70F64]">
                        {s.count}
                      </span>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#64748B]">
                  {lang === 'bn' ? 'এখনো কোনো সার্চ কুয়েরি নেই।' : 'No customer searches logged yet.'}
                </p>
              )}
            </div>
          </div>

          {/* SEO Audit Checklist */}
          <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-extrabold text-[#111827]">
                  {lang === 'bn' ? 'টেকনিক্যাল SEO চেকলিস্ট' : 'Technical SEO Health Checklist'}
                </h4>
                <p className="text-xs text-[#64748B]">
                  {lang === 'bn'
                    ? `প্রকাশিত পণ্যের মধ্যে ${data?.audit.productsWithSeoCount ?? 0}/${data?.audit.publishedProductCount ?? 0}টিতে কাস্টম SEO সম্পন্ন।`
                    : `${data?.audit.productsWithSeoCount ?? 0}/${data?.audit.publishedProductCount ?? 0} published products have custom SEO metadata.`}
                </p>
              </div>
              <div className="w-40 h-2.5 rounded-full bg-[#F3F4F6] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${barTone}`}
                  style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(data?.audit.checks || []).map((check) => (
                <div
                  key={check.id}
                  className={`rounded-2xl border p-3 flex items-start gap-2.5 ${
                    check.ok
                      ? 'border-emerald-200/80 bg-emerald-50/40'
                      : 'border-amber-200/80 bg-amber-50/40'
                  }`}
                >
                  {check.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#111827] leading-snug">
                      {lang === 'bn' ? check.labelBn : check.label}
                    </p>
                    <p className="text-[11px] text-[#4B5563] mt-0.5 break-all">
                      {lang === 'bn' ? check.detailBn : check.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* ================= SUB-TAB 2: SEO SETUP & TRACKING ================= */}
      {subTab === 'setup' ? (
        <div className="space-y-6">
          {/* Live Search & Social Previews */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#111827] flex items-center gap-2">
                  <Search className="w-4 h-4 text-[#D70F64]" />
                  {lang === 'bn' ? 'গুগল সার্চ প্রিভিউ' : 'Google Search Snippet Preview'}
                </h3>
                <span className="text-[11px] font-mono text-[#6B7280] truncate max-w-[180px]">
                  {previewUrl}
                </span>
              </div>
              <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#D70F64] text-white text-[10px] font-black flex items-center justify-center">
                    S
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#202124] leading-tight">STYLEORA</p>
                    <p className="text-[11px] text-[#4D5156] truncate">{previewUrl}</p>
                  </div>
                </div>
                <p className="text-[17px] font-medium text-[#1A0DAB] leading-snug line-clamp-1">
                  {previewTitle}
                </p>
                <p className="text-[13px] text-[#4D5156] leading-relaxed line-clamp-2">
                  {previewDesc}
                </p>
              </div>
            </div>

            <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#111827] flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#D70F64]" />
                  {lang === 'bn' ? 'Facebook / WhatsApp শেয়ার কার্ড' : 'Social Share (OpenGraph) Preview'}
                </h3>
                <a
                  href={data?.endpoints.ogImage || '/opengraph-image'}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-bold text-[#D70F64] hover:underline"
                >
                  {lang === 'bn' ? 'পূর্ণ কার্ড দেখুন' : 'Full Card'}
                </a>
              </div>
              <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] flex flex-col">
                <div className="relative w-full aspect-[1200/630] bg-gradient-to-br from-[#0B1D2E] via-[#8E0840] to-[#D70F64] overflow-hidden">
                  <img
                    src="/opengraph-image"
                    alt="STYLEORA OpenGraph Preview"
                    loading="eager"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3.5 space-y-1 min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] truncate">
                    {previewUrl.replace(/^https?:\/\//, '')}
                  </p>
                  <p className="text-xs font-bold text-[#111827] line-clamp-1">
                    {previewTitle}
                  </p>
                  <p className="text-[11px] text-[#4B5563] line-clamp-2">{previewDesc}</p>
                </div>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSave}
            className="rounded-3xl border border-[#F1DCE6] bg-white p-5 sm:p-6 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
              <div>
                <h3 className="text-base font-extrabold text-[#111827] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#D70F64]" />
                  {lang === 'bn'
                    ? 'মেটা ট্যাগ, ভেরিফিকেশন ও অ্যানালিটিক্স কনফিগারেশন'
                    : 'Meta Tags, Verification & Analytics Tracking'}
                </h3>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  {lang === 'bn'
                    ? 'পুরো <meta ...> ট্যাগ পেস্ট করলেও স্বয়ংক্রিয়ভাবে ভেরিফিকেশন কোড আলাদা করে নেবে।'
                    : 'Paste either raw verification codes or full <meta> tags — tokens are extracted and validated safely.'}
                </p>
              </div>
              <label className="inline-flex items-center gap-2.5 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.robotsIndexEnabled}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, robotsIndexEnabled: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#D70F64]"
                />
                <span className="text-xs font-bold text-[#111827]">
                  {lang === 'bn' ? 'গুগল ইনডেক্সিং চালু' : 'Allow Search Indexing'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#111827]">
                  <label htmlFor="seo-title">
                    {lang === 'bn' ? 'ডিফল্ট SEO টাইটেল' : 'Default SEO Title'}
                  </label>
                  <span
                    className={`font-mono ${
                      titleLen >= 30 && titleLen <= 65 ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    {titleLen}/65
                  </span>
                </div>
                <input
                  id="seo-title"
                  type="text"
                  value={form.seoTitle}
                  onChange={(e) => setForm((prev) => ({ ...prev, seoTitle: e.target.value }))}
                  maxLength={120}
                  placeholder="STYLEORA — Contemporary Fashion Store in Bangladesh"
                  className="w-full rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-2.5 text-sm text-[#111827] focus:border-[#D70F64] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#111827]">
                  <label htmlFor="seo-desc">
                    {lang === 'bn' ? 'ডিফল্ট মেটা ডেসক্রিপশন' : 'Default Meta Description'}
                  </label>
                  <span
                    className={`font-mono ${
                      descLen >= 110 && descLen <= 165 ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    {descLen}/165
                  </span>
                </div>
                <textarea
                  id="seo-desc"
                  rows={2}
                  value={form.seoDescription}
                  onChange={(e) => setForm((prev) => ({ ...prev, seoDescription: e.target.value }))}
                  maxLength={320}
                  placeholder="Shop seasonal menswear, womenswear, kids outfits, and Panjabi across Bangladesh..."
                  className="w-full rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-2.5 text-sm text-[#111827] focus:border-[#D70F64] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#111827]">
                <label htmlFor="seo-keywords">
                  {lang === 'bn'
                    ? 'SEO কীওয়ার্ড ট্যাগ (কমা দিয়ে আলাদা করুন)'
                    : 'SEO Keyword Tags (comma-separated)'}
                </label>
                <span className="font-mono text-[#6B7280]">
                  {keywordTags.length}/40 {lang === 'bn' ? 'ট্যাগ' : 'tags'}
                </span>
              </div>
              <textarea
                id="seo-keywords"
                rows={2}
                value={form.seoKeywords}
                onChange={(e) => setForm((prev) => ({ ...prev, seoKeywords: e.target.value }))}
                maxLength={1200}
                placeholder="STYLEORA, fashion store Bangladesh, Panjabi Dhaka, অনলাইন ফ্যাশন শপ বাংলাদেশ..."
                className="w-full rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-2.5 text-xs font-medium text-[#111827] focus:border-[#D70F64] focus:bg-white focus:outline-none"
              />
              {keywordTags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {keywordTags.slice(0, 12).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[#FFF5F9] border border-[#F1DCE6] px-2.5 py-0.5 text-[11px] font-semibold text-[#475569]"
                    >
                      {tag}
                    </span>
                  ))}
                  {keywordTags.length > 12 ? (
                    <span className="text-[11px] font-semibold text-[#64748B] px-1">
                      +{keywordTags.length - 12} more
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Search Console Verification */}
            <div className="space-y-3">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#6B7280]">
                {lang === 'bn' ? 'সার্চ ইঞ্জিন ভেরিফিকেশন কোড' : 'Search Engine Verification'}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#111827]" htmlFor="seo-google-verify">
                    Google Search Console
                  </label>
                  <input
                    id="seo-google-verify"
                    type="text"
                    value={form.googleVerificationCode}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, googleVerificationCode: e.target.value }))
                    }
                    placeholder="google-site-verification code or <meta>"
                    className="w-full rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs font-mono text-[#111827] focus:border-[#D70F64] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#111827]" htmlFor="seo-bing-verify">
                    Bing Webmaster Tools
                  </label>
                  <input
                    id="seo-bing-verify"
                    type="text"
                    value={form.bingVerificationCode}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, bingVerificationCode: e.target.value }))
                    }
                    placeholder="msvalidate.01 code or <meta>"
                    className="w-full rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs font-mono text-[#111827] focus:border-[#D70F64] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#111827]" htmlFor="seo-yandex-verify">
                    Yandex Webmaster
                  </label>
                  <input
                    id="seo-yandex-verify"
                    type="text"
                    value={form.yandexVerificationCode}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, yandexVerificationCode: e.target.value }))
                    }
                    placeholder="yandex-verification code"
                    className="w-full rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs font-mono text-[#111827] focus:border-[#D70F64] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* External Analytics & Pixels */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#6B7280]">
                  {lang === 'bn' ? 'অ্যানালিটিক্স ও মার্কেটিং পিক্সেল' : 'External Analytics & Pixels'}
                </h4>
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  <span
                    className={
                      data?.effective.gaMeasurementId ? 'text-emerald-700' : 'text-[#94A3B8]'
                    }
                  >
                    ● GA4
                  </span>
                  <span className={data?.effective.gtmId ? 'text-emerald-700' : 'text-[#94A3B8]'}>
                    ● GTM
                  </span>
                  <span
                    className={data?.effective.metaPixelId ? 'text-emerald-700' : 'text-[#94A3B8]'}
                  >
                    ● Pixel
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#111827]" htmlFor="seo-ga4">
                    Google Analytics 4 (GA4)
                  </label>
                  <input
                    id="seo-ga4"
                    type="text"
                    value={form.gaMeasurementId}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, gaMeasurementId: e.target.value }))
                    }
                    placeholder="G-XXXXXXXXXX"
                    className="w-full rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs font-mono text-[#111827] focus:border-[#D70F64] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#111827]" htmlFor="seo-gtm">
                    Google Tag Manager (GTM)
                  </label>
                  <input
                    id="seo-gtm"
                    type="text"
                    value={form.gtmId}
                    onChange={(e) => setForm((prev) => ({ ...prev, gtmId: e.target.value }))}
                    placeholder="GTM-XXXXXXX"
                    className="w-full rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs font-mono text-[#111827] focus:border-[#D70F64] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#111827]" htmlFor="seo-pixel">
                    Meta (Facebook) Pixel
                  </label>
                  <input
                    id="seo-pixel"
                    type="text"
                    value={form.metaPixelId}
                    onChange={(e) => setForm((prev) => ({ ...prev, metaPixelId: e.target.value }))}
                    placeholder="123456789012345"
                    className="w-full rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs font-mono text-[#111827] focus:border-[#D70F64] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F3F4F6]">
              <p className="text-xs text-[#6B7280]">
                {lang === 'bn'
                  ? 'সেভ করলেই পুরো স্টোরের <head> মেটা ট্যাগ, robots.txt এবং ট্র্যাকিং স্ক্রিপ্ট সাথে সাথে আপডেট হবে।'
                  : 'Changes immediately update storefront <head> metadata, robots.txt, and active tracking scripts.'}
              </p>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-6 py-3 text-xs font-extrabold uppercase tracking-wider transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving
                  ? lang === 'bn'
                    ? 'সেভ হচ্ছে...'
                    : 'Saving...'
                  : lang === 'bn'
                  ? 'SEO সেটিংস সেভ করুন'
                  : 'Save SEO & Analytics'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* ================= SUB-TAB 3: PRODUCT SEO EDITOR ================= */}
      {subTab === 'products' ? (
        <div className="rounded-3xl border border-[#F1DCE6] bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
            <div>
              <h3 className="text-base font-extrabold text-[#111827]">
                {lang === 'bn' ? 'প্রোডাক্ট ভিত্তিক SEO ম্যানেজার' : 'Product-by-Product SEO Manager'}
              </h3>
              <p className="text-xs text-[#64748B]">
                {lang === 'bn'
                  ? 'প্রতিটি প্রোডাক্টের আলাদা গুগল টাইটেল ও মেটা ডেসক্রিপশন সরাসরি এখানেই এডিট বা অটো-ফিল করুন।'
                  : 'Edit individual product titles and descriptions directly or auto-fill missing entries in one click.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleBulkAutoFill()}
              disabled={bulkFilling || missingCount === 0}
              className="inline-flex items-center gap-2 rounded-full bg-[#111827] hover:bg-[#D70F64] disabled:opacity-50 text-white px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5" />
              {bulkFilling
                ? lang === 'bn'
                  ? 'অটো-ফিল হচ্ছে...'
                  : 'Auto-filling...'
                : lang === 'bn'
                ? `বাকিগুলোতে অটো-ফিল (${missingCount})`
                : `Auto-Fill Missing (${missingCount})`}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder={lang === 'bn' ? 'প্রোডাক্ট খুঁজুন...' : 'Search products by name or category...'}
                className="w-full rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] pl-10 pr-4 py-2.5 text-xs text-[#111827] focus:border-[#D70F64] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="inline-flex rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-1 gap-1 self-start">
              {(
                [
                  { id: 'all', label: lang === 'bn' ? 'সব' : 'All' },
                  { id: 'missing', label: lang === 'bn' ? 'অসম্পূর্ণ' : 'Missing' },
                  { id: 'complete', label: lang === 'bn' ? 'সম্পূর্ণ' : 'Complete' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setProductFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    productFilter === f.id
                      ? 'bg-[#D70F64] text-white'
                      : 'text-[#64748B] hover:text-[#111827]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {productsLoading ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              {lang === 'bn' ? 'প্রোডাক্ট লোড হচ্ছে...' : 'Loading products...'}
            </div>
          ) : (
            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
              {filteredProducts.map((p) => {
                const isEditing = editingId === p.id;
                const hasSeo = Boolean(p.seoTitle.trim()) && Boolean(p.seoDescription.trim());
                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                      hasSeo
                        ? 'border-[#E5E7EB] bg-[#FAFAFA]/70'
                        : 'border-amber-200 bg-amber-50/40'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={p.mainImageUrl}
                        alt={p.name}
                        className="w-12 h-14 rounded-xl object-cover bg-[#F3F1ED] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#111827] truncate">
                              {p.name}
                            </p>
                            <p className="text-[11px] text-[#64748B] font-mono truncate">
                              /products/{p.slug} · {p.categoryName}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                                hasSeo
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {hasSeo
                                ? lang === 'bn'
                                  ? 'SEO সম্পূর্ণ'
                                  : 'Complete'
                                : lang === 'bn'
                                ? 'SEO বাকি'
                                : 'Needs SEO'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditing) {
                                  setEditingId(null);
                                } else {
                                  setEditingId(p.id);
                                  setEditTitle(p.seoTitle);
                                  setEditDesc(p.seoDescription);
                                }
                              }}
                              className="rounded-xl border border-[#F1DCE6] bg-white px-3 py-1.5 text-xs font-bold text-[#111827] hover:border-[#D70F64] hover:text-[#D70F64] cursor-pointer"
                            >
                              {isEditing
                                ? lang === 'bn'
                                  ? 'বাতিল'
                                  : 'Cancel'
                                : lang === 'bn'
                                ? 'এডিট'
                                : 'Edit'}
                            </button>
                          </div>
                        </div>

                        {!isEditing ? (
                          <div className="mt-2 space-y-0.5 text-xs">
                            <p className="text-[#1A0DAB] font-medium truncate">
                              {p.seoTitle || (lang === 'bn' ? '(টাইটেল নেই)' : '(No SEO title)')}
                            </p>
                            <p className="text-[#4B5563] line-clamp-1">
                              {p.seoDescription ||
                                (lang === 'bn' ? '(ডেসক্রিপশন নেই)' : '(No meta description)')}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="space-y-3 pt-2 border-t border-[#E5E7EB]">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-bold text-[#111827]">
                            <label htmlFor={`prod-seo-title-${p.id}`}>SEO Title</label>
                            <span
                              className={`font-mono ${
                                editTitle.length >= 25 && editTitle.length <= 65
                                  ? 'text-emerald-600'
                                  : 'text-amber-600'
                              }`}
                            >
                              {editTitle.length}/65
                            </span>
                          </div>
                          <input
                            id={`prod-seo-title-${p.id}`}
                            type="text"
                            maxLength={120}
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs text-[#111827] focus:border-[#D70F64] focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-bold text-[#111827]">
                            <label htmlFor={`prod-seo-desc-${p.id}`}>Meta Description</label>
                            <span
                              className={`font-mono ${
                                editDesc.length >= 100 && editDesc.length <= 165
                                  ? 'text-emerald-600'
                                  : 'text-amber-600'
                              }`}
                            >
                              {editDesc.length}/165
                            </span>
                          </div>
                          <textarea
                            id={`prod-seo-desc-${p.id}`}
                            rows={2}
                            maxLength={320}
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                            className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs text-[#111827] focus:border-[#D70F64] focus:outline-none"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const smart = buildSmartProductSeo(p);
                              setEditTitle(smart.seoTitle);
                              setEditDesc(smart.seoDescription);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F1DCE6] bg-[#FFF5F9] px-3 py-1.5 text-xs font-bold text-[#D70F64] hover:bg-[#FFE8F1] cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            {lang === 'bn' ? 'স্মার্ট অটো-ফিল' : 'Smart Auto-Fill'}
                          </button>
                          <button
                            type="button"
                            disabled={savingProductId === p.id}
                            onClick={() => void handleSaveProductSeo(p.id, editTitle, editDesc)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D70F64] hover:bg-[#B80B54] text-white px-4 py-1.5 text-xs font-bold disabled:opacity-60 cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" />
                            {savingProductId === p.id
                              ? lang === 'bn'
                                ? 'সেভ হচ্ছে...'
                                : 'Saving...'
                              : lang === 'bn'
                              ? 'সেভ করুন'
                              : 'Save Product SEO'}
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}

              {filteredProducts.length === 0 ? (
                <p className="text-center text-xs text-[#64748B] py-6">
                  {lang === 'bn' ? 'কোনো প্রোডাক্ট পাওয়া যায়নি।' : 'No matching products found.'}
                </p>
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      {/* ================= SUB-TAB 4: SITEMAP, SCHEMA & TOOLS ================= */}
      {subTab === 'tools' ? (
        <div className="space-y-5">
          {/* Sitemap Coverage Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: lang === 'bn' ? 'মোট সাইটম্যাপ URL' : 'Sitemap URLs', value: data?.sitemapStats.totalUrls ?? 0 },
              { label: lang === 'bn' ? 'স্ট্যাটিক ও ল্যান্ডিং পেজ' : 'Static Pages', value: data?.sitemapStats.staticPages ?? 24 },
              { label: lang === 'bn' ? 'পাবলিশড প্রোডাক্ট' : 'Published Products', value: data?.sitemapStats.productPages ?? 0 },
              { label: lang === 'bn' ? 'সক্রিয় ক্যাটাগরি' : 'Active Categories', value: data?.sitemapStats.categories ?? 0 },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-[#F1DCE6] bg-white p-4 space-y-1"
              >
                <p className="text-xs font-semibold text-[#64748B]">{item.label}</p>
                <p className="text-2xl font-black text-[#111827] font-mono tabular-nums">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Endpoints */}
            <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-3">
              <h3 className="text-sm font-extrabold text-[#111827]">
                {lang === 'bn' ? 'অটো-জেনারেটেড SEO লিংকসমূহ' : 'Auto-Generated SEO Endpoints'}
              </h3>
              <div className="space-y-2">
                {[
                  { key: 'sitemap', label: 'XML Sitemap', url: data?.endpoints.sitemap || `${previewUrl}/sitemap.xml` },
                  { key: 'robots', label: 'Robots.txt', url: data?.endpoints.robots || `${previewUrl}/robots.txt` },
                  { key: 'manifest', label: 'Web App Manifest', url: data?.endpoints.manifest || `${previewUrl}/manifest.webmanifest` },
                  { key: 'ogImage', label: 'OpenGraph Image', url: data?.endpoints.ogImage || `${previewUrl}/opengraph-image` },
                  { key: 'twitterImage', label: 'Twitter Share Card', url: data?.endpoints.twitterImage || `${previewUrl}/twitter-image` },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-[#F3F4F6] bg-[#FAFAFA] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#111827]">{item.label}</p>
                      <p className="text-[11px] font-mono text-[#6B7280] truncate">{item.url}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopy(item.key, item.url)}
                        className="rounded-full border border-[#E5E7EB] bg-white p-1.5 text-[#4B5563] hover:text-[#D70F64] cursor-pointer"
                        aria-label={`Copy ${item.label}`}
                      >
                        {copiedKey === item.key ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-full border border-[#E5E7EB] bg-white p-1.5 text-[#4B5563] hover:text-[#D70F64]"
                        aria-label={`Open ${item.label}`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* IndexNow + Webmaster Tools + Schema */}
            <div className="space-y-5">
              <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-[#111827]">
                  {lang === 'bn' ? 'ইনস্ট্যান্ট ইনডেক্সিং ও JSON-LD স্কিমা' : 'Instant Indexing & Schema.org'}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {['ClothingStore', 'WebSite + SearchAction', 'Product', 'BreadcrumbList', 'FAQPage'].map(
                    (s) => (
                      <span
                        key={s}
                        className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800"
                      >
                        ✓ {s}
                      </span>
                    )
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handlePingIndexNow()}
                    disabled={pinging}
                    className="inline-flex items-center gap-2 rounded-full bg-[#111827] hover:bg-[#D70F64] text-white px-4 py-2 text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {pinging
                      ? lang === 'bn'
                        ? 'পাঠানো হচ্ছে...'
                        : 'Submitting...'
                      : lang === 'bn'
                      ? 'IndexNow-এ পিং করুন'
                      : 'Ping IndexNow'}
                  </button>
                  <span className="text-[11px] text-[#64748B]">
                    {data?.indexNowConfigured
                      ? lang === 'bn'
                        ? 'INDEXNOW_KEY কনফিগার করা আছে'
                        : 'INDEXNOW_KEY ready'
                      : lang === 'bn'
                      ? 'env-এ INDEXNOW_KEY সেট করুন'
                      : 'Set INDEXNOW_KEY in env'}
                  </span>
                </div>
                {indexNowMsg ? (
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 text-xs font-semibold border ${
                      indexNowMsg.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    {indexNowMsg.text}
                  </div>
                ) : null}
              </div>

              <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-[#111827]">
                  {lang === 'bn' ? 'দ্রুত ওয়েবমাস্টার ও টেস্ট টুলস' : 'Quick Webmaster & Testing Tools'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { label: 'Google Search Console', href: 'https://search.google.com/search-console' },
                    { label: 'Bing Webmaster Tools', href: 'https://www.bing.com/webmasters' },
                    {
                      label: 'Rich Results Test',
                      href: `https://search.google.com/test/rich-results?url=${encodeURIComponent(previewUrl)}`,
                    },
                    {
                      label: 'PageSpeed Insights',
                      href: `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(previewUrl)}`,
                    },
                  ].map((tool) => (
                    <a
                      key={tool.label}
                      href={tool.href}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-2 rounded-2xl border border-[#F1DCE6] bg-[#FFF9FB] hover:bg-[#FFF0F6] px-3.5 py-2.5 text-xs font-bold text-[#111827] transition-colors"
                    >
                      <span>{tool.label}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#D70F64] shrink-0" />
                    </a>
                  ))}
                </div>
              </div>

              {/* Reset Analytics Data (with inline confirm) */}
              <div className="rounded-3xl border border-rose-200/80 bg-rose-50/40 p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold text-rose-900">
                    {lang === 'bn' ? 'অ্যানালিটিক্স ডেটা রিসেট' : 'Reset Traffic Analytics'}
                  </p>
                  <p className="text-[11px] text-rose-700/90">
                    {lang === 'bn'
                      ? 'শুধুমাত্র পেজ ভিউ, সার্চ ও ভিজিটর কাউন্টার শূন্য করবে (SEO সেটিংস নিরাপদ থাকবে)।'
                      : 'Clears stored view & search counters only. Your SEO settings stay intact.'}
                  </p>
                </div>
                {confirmReset ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#475569] cursor-pointer"
                    >
                      {lang === 'bn' ? 'না' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      disabled={resetting}
                      onClick={() => void handleResetAnalytics()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 text-xs font-bold disabled:opacity-60 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {resetting
                        ? lang === 'bn'
                          ? 'রিসেট হচ্ছে...'
                          : 'Resetting...'
                        : lang === 'bn'
                        ? 'হ্যাঁ, রিসেট করুন'
                        : 'Confirm Reset'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 px-3.5 py-2 text-xs font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'ডেটা রিসেট' : 'Reset Data'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
