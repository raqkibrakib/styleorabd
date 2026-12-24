'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { authFetch } from '@/lib/auth-client';
import type { Lang } from '@/types/fashion';
import type { SeoAuditResult } from '@/lib/seo-integrations';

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

export function AdminSeoPanel({
  lang,
  showToast,
}: {
  lang: Lang;
  showToast: (msg: string, tone?: 'success' | 'error') => void;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [data, setData] = useState<SeoAuditPayload | null>(null);
  const [form, setForm] = useState<SeoFormState>(EMPTY_FORM);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [indexNowMsg, setIndexNowMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/seo/audit', { cache: 'no-store' });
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
  }, [lang, showToast]);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch('/api/admin/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_settings',
          settings: {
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
          },
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(json.error || 'Failed to save SEO settings.', 'error');
        return;
      }
      showToast(
        lang === 'bn' ? 'SEO ও অ্যানালিটিক্স সেটিংস সেভ হয়েছে!' : 'SEO & Analytics settings saved!',
        'success'
      );
      await loadAudit();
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

  if (loading && !data) {
    return (
      <div className="rounded-3xl border border-[#F1DCE6] bg-white p-8 text-center text-sm text-[#6B7280]">
        {lang === 'bn' ? 'SEO সিস্টেম ও অডিট লোড হচ্ছে...' : 'Loading SEO audit & settings...'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Score & Overview Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-3xl border border-[#F1DCE6] bg-gradient-to-br from-[#FFF5F9] via-white to-[#F0F9FF] p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D70F64]">
                <Sparkles className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'লাইভ SEO হেলথ স্কোর' : 'Live SEO Health Score'}
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#111827] mt-1">
                {lang === 'bn' ? 'ইন্টিগ্রেটেড SEO কন্ট্রোল সেন্টার' : 'Integrated SEO Control Center'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void loadAudit()}
              disabled={loading}
              className="rounded-full border border-[#F1DCE6] bg-white p-2 text-[#4B5563] hover:text-[#D70F64] hover:border-[#D70F64]/40 transition-colors cursor-pointer"
              aria-label="Refresh SEO Audit"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex items-end gap-3">
            <span className="text-5xl font-black tracking-tight text-[#111827] leading-none">
              {score}
            </span>
            <span className="text-base font-bold text-[#6B7280] pb-1">/ 100</span>
            <span className={`ml-auto px-3 py-1 rounded-full text-xs font-bold border ${scoreTone}`}>
              {score >= 80
                ? lang === 'bn'
                  ? 'দারুণ অবস্থা'
                  : 'Strong'
                : score >= 55
                ? lang === 'bn'
                  ? 'উন্নতিযোগ্য'
                  : 'Good — Improve'
                : lang === 'bn'
                ? 'কাজ বাকি'
                : 'Needs Setup'}
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-white border border-[#E5E7EB] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${barTone}`}
              style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
            />
          </div>

          <p className="text-xs text-[#4B5563] leading-relaxed">
            {lang === 'bn'
              ? `প্রকাশিত পণ্যের মধ্যে ${data?.audit.productsWithSeoCount ?? 0}/${data?.audit.publishedProductCount ?? 0}টিতে কাস্টম SEO টাইটেল ও ডেসক্রিপশন যুক্ত আছে।`
              : `${data?.audit.productsWithSeoCount ?? 0}/${data?.audit.publishedProductCount ?? 0} published products have complete custom SEO metadata.`}
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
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
            <a
              href={data?.endpoints.ogImage || '/opengraph-image'}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white hover:border-[#D70F64]/40 px-4 py-2 text-xs font-semibold text-[#111827]"
            >
              <Globe className="w-3.5 h-3.5 text-[#D70F64]" />
              {lang === 'bn' ? 'OG প্রিভিউ কার্ড' : 'Preview OG Card'}
            </a>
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

        {/* Live Google Search Snippet Preview + Checklist */}
        <div className="lg:col-span-7 rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#111827] flex items-center gap-2">
              <Search className="w-4 h-4 text-[#D70F64]" />
              {lang === 'bn' ? 'গুগল সার্চ প্রিভিউ' : 'Google Search Snippet Preview'}
            </h3>
            <span className="text-[11px] font-mono text-[#6B7280]">{previewUrl}</span>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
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

      {/* Settings Form */}
      <form
        onSubmit={handleSave}
        className="rounded-3xl border border-[#F1DCE6] bg-white p-5 sm:p-6 shadow-xs space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
          <div>
            <h3 className="text-base font-extrabold text-[#111827] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D70F64]" />
              {lang === 'bn'
                ? 'মেটা ট্যাগ, ভেরিফিকেশন ও অ্যানালিটিক্স সেটিংস'
                : 'Meta Tags, Verification & Analytics Configuration'}
            </h3>
            <p className="text-xs text-[#6B7280] mt-0.5">
              {lang === 'bn'
                ? 'ভেরিফিকেশন কোড বা পুরো <meta ...> ট্যাগ পেস্ট করলেও স্বয়ংক্রিয়ভাবে কোড আলাদা করে নেওয়া হবে।'
                : 'Paste either the raw verification token or full <meta> tag — it is automatically extracted and validated.'}
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.robotsIndexEnabled}
              onChange={(e) => setForm((prev) => ({ ...prev, robotsIndexEnabled: e.target.checked }))}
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

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-[#111827]">
            <label htmlFor="seo-keywords">
              {lang === 'bn'
                ? 'SEO কীওয়ার্ড ট্যাগ (কমা দিয়ে আলাদা করুন)'
                : 'SEO Keyword Tags (comma-separated)'}
            </label>
            <span className="font-mono text-[#6B7280]">
              {
                form.seoKeywords
                  .split(/[,\n;|]+/)
                  .map((k) => k.trim())
                  .filter(Boolean).length
              }
              /40 {lang === 'bn' ? 'ট্যাগ' : 'tags'}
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
          <p className="text-[11px] text-[#6B7280]">
            {lang === 'bn'
              ? 'হোমপেজের <meta name="keywords"> ট্যাগে বাংলা ও ইংরেজি কীওয়ার্ড স্বয়ংক্রিয়ভাবে যুক্ত হবে।'
              : 'Automatically rendered in the <meta name="keywords"> tag for bilingual English and Bangla discovery.'}
          </p>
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

        {/* Analytics & Pixel IDs */}
        <div className="space-y-3">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#6B7280]">
            {lang === 'bn' ? 'অ্যানালিটিক্স ও পিক্সেল ট্র্যাকিং' : 'Analytics & Marketing Pixels'}
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-[#111827]" htmlFor="seo-ga4">
                Google Analytics 4 (GA4)
              </label>
              <input
                id="seo-ga4"
                type="text"
                value={form.gaMeasurementId}
                onChange={(e) => setForm((prev) => ({ ...prev, gaMeasurementId: e.target.value }))}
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

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F3F4F6]">
          <p className="text-xs text-[#6B7280]">
            {lang === 'bn'
              ? 'সার্ভারের env-এ INDEXNOW_KEY সেট করলে এক ক্লিকে Bing/Yandex-এ ইনস্ট্যান্ট ইনডেক্সিং চালু হবে।'
              : 'Set INDEXNOW_KEY in server environment variables to enable one-click Bing/Yandex instant indexing.'}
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

      {/* Endpoints & Quick External Tools */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-6 shadow-xs space-y-3">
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

        <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="space-y-2.5">
            <h3 className="text-sm font-extrabold text-[#111827]">
              {lang === 'bn' ? 'দ্রুত ভেরিফিকেশন ও টেস্ট টুলস' : 'Quick Webmaster & Testing Tools'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                {
                  label: 'Google Search Console',
                  href: 'https://search.google.com/search-console',
                },
                {
                  label: 'Bing Webmaster Tools',
                  href: 'https://www.bing.com/webmasters',
                },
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

          <div className="space-y-2 pt-1 border-t border-[#F3F4F6]">
            <h4 className="text-xs font-extrabold text-[#111827]">
              {lang === 'bn'
                ? 'SEO মেটাডেটা বাকি আছে এমন পণ্য'
                : 'Products Missing Custom SEO Metadata'}
            </h4>
            {data?.audit.missingSeoProducts.length ? (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {data.audit.missingSeoProducts.map((p) => (
                  <Link
                    key={p.id}
                    href={`/products/${p.slug}`}
                    target="_blank"
                    className="flex items-center justify-between gap-2 rounded-xl border border-amber-200/70 bg-amber-50/40 px-3 py-2 text-xs hover:bg-amber-50"
                  >
                    <span className="font-semibold text-[#111827] truncate">{p.name}</span>
                    <span className="text-[11px] font-medium text-amber-800 shrink-0">
                      {!p.hasTitle && !p.hasDescription
                        ? 'Title + Desc'
                        : !p.hasTitle
                        ? 'Title'
                        : 'Description'}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-3 text-xs font-semibold text-emerald-800">
                {lang === 'bn'
                  ? 'সব প্রকাশিত পণ্যেই SEO টাইটেল ও ডেসক্রিপশন সম্পূর্ণ আছে!'
                  : 'All published products have complete SEO titles and descriptions!'}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
