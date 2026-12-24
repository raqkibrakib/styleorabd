import type { Product, StoreSettings } from '@/types/fashion';

export interface SeoCheckItem {
  id: string;
  label: string;
  labelBn: string;
  ok: boolean;
  detail: string;
  detailBn: string;
  weight: number;
}

export interface SeoAuditResult {
  score: number;
  checks: SeoCheckItem[];
  publishedProductCount: number;
  productsWithSeoCount: number;
  missingSeoProducts: Array<{
    id: number;
    name: string;
    slug: string;
    hasTitle: boolean;
    hasDescription: boolean;
  }>;
}

const GA4_REGEX = /^G-[A-Z0-9]{6,14}$/;
const GTM_REGEX = /^GTM-[A-Z0-9]{4,12}$/;
const META_PIXEL_REGEX = /^\d{10,18}$/;
const VERIFY_TOKEN_REGEX = /^[A-Za-z0-9._-]{8,128}$/;
const INDEXNOW_KEY_REGEX = /^[A-Za-z0-9-]{8,128}$/;

export const DEFAULT_SEO_KEYWORDS: string[] = [
  'STYLEORA',
  'fashion store Bangladesh',
  'online clothing shop Dhaka',
  'Panjabi Bangladesh',
  'menswear Dhaka',
  'womenswear Bangladesh',
  'kids wear Bangladesh',
  't-shirt Bangladesh',
  'shirt Dhaka',
  'jeans pants Bangladesh',
  'hoodie jacket Bangladesh',
  'cash on delivery fashion BD',
  'অনলাইন ফ্যাশন শপ বাংলাদেশ',
  'পাঞ্জাবি ঢাকা',
  'ছেলেদের পোশাক',
  'মেয়েদের পোশাক',
  'বাচ্চাদের পোশাক',
  'স্টাইলোরা',
];

export function parseSeoKeywords(raw: unknown): string[] {
  if (typeof raw !== 'string') return [...DEFAULT_SEO_KEYWORDS];
  const parts = raw
    .split(/[,\n;|]+/)
    .map((item) => item.replace(/[<>]/g, '').trim().slice(0, 80))
    .filter(Boolean);

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const part of parts) {
    const key = part.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(part);
    }
    if (unique.length >= 40) break;
  }

  return unique.length > 0 ? unique : [...DEFAULT_SEO_KEYWORDS];
}

export function sanitizeSeoKeywords(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return parseSeoKeywords(trimmed).join(', ').slice(0, 1200);
}

/**
 * Extracts and validates a search-console verification token.
 * Accepts either the raw token or a full <meta name="..." content="..."> tag.
 */
export function sanitizeVerificationToken(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const metaMatch = trimmed.match(/content\s*=\s*["']([^"']+)["']/i);
  const candidate = (metaMatch?.[1] || trimmed).trim();
  return VERIFY_TOKEN_REGEX.test(candidate) ? candidate : '';
}

export function sanitizeGa4Id(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const candidate = raw.trim().toUpperCase();
  return GA4_REGEX.test(candidate) ? candidate : '';
}

export function sanitizeGtmId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const candidate = raw.trim().toUpperCase();
  return GTM_REGEX.test(candidate) ? candidate : '';
}

export function sanitizeMetaPixelId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const candidate = raw.trim();
  return META_PIXEL_REGEX.test(candidate) ? candidate : '';
}

export function sanitizeIndexNowKey(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const candidate = raw.trim();
  return INDEXNOW_KEY_REGEX.test(candidate) ? candidate : '';
}

export function resolveEffectiveSeoConfig(settings?: Partial<StoreSettings> | null) {
  return {
    googleVerificationCode:
      sanitizeVerificationToken(settings?.googleVerificationCode) ||
      sanitizeVerificationToken(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION),
    bingVerificationCode:
      sanitizeVerificationToken(settings?.bingVerificationCode) ||
      sanitizeVerificationToken(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION),
    yandexVerificationCode:
      sanitizeVerificationToken(settings?.yandexVerificationCode) ||
      sanitizeVerificationToken(process.env.NEXT_PUBLIC_YANDEX_SITE_VERIFICATION),
    gaMeasurementId:
      sanitizeGa4Id(settings?.gaMeasurementId) ||
      sanitizeGa4Id(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID),
    gtmId:
      sanitizeGtmId(settings?.gtmId) || sanitizeGtmId(process.env.NEXT_PUBLIC_GTM_ID),
    metaPixelId:
      sanitizeMetaPixelId(settings?.metaPixelId) ||
      sanitizeMetaPixelId(process.env.NEXT_PUBLIC_META_PIXEL_ID),
    robotsIndexEnabled: settings?.robotsIndexEnabled !== false,
  };
}

export function computeSeoAudit(params: {
  settings: Partial<StoreSettings>;
  products: Product[];
  indexNowConfigured: boolean;
  siteUrl: string;
}): SeoAuditResult {
  const { settings, products, indexNowConfigured, siteUrl } = params;
  const effective = resolveEffectiveSeoConfig(settings);

  const title = (settings.seoTitle || '').trim();
  const titleLen = title.length;
  const titleOk = titleLen >= 30 && titleLen <= 65;

  const desc = (settings.seoDescription || '').trim();
  const descLen = desc.length;
  const descOk = descLen >= 110 && descLen <= 165;

  const published = products.filter((p) => p.isPublished);
  const withSeo = published.filter(
    (p) => Boolean(p.seoTitle?.trim()) && Boolean(p.seoDescription?.trim())
  );
  const coverageRatio = published.length > 0 ? withSeo.length / published.length : 1;
  const missingSeoProducts = published
    .filter((p) => !p.seoTitle?.trim() || !p.seoDescription?.trim())
    .slice(0, 10)
    .map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      hasTitle: Boolean(p.seoTitle?.trim()),
      hasDescription: Boolean(p.seoDescription?.trim()),
    }));

  const isHttpsDomain = /^https:\/\//i.test(siteUrl) && !siteUrl.includes('localhost');
  const hasAnalytics = Boolean(effective.gaMeasurementId || effective.gtmId || effective.metaPixelId);

  const checks: SeoCheckItem[] = [
    {
      id: 'indexing',
      label: 'Search Engine Indexing Enabled',
      labelBn: 'সার্চ ইঞ্জিন ইনডেক্সিং চালু',
      ok: effective.robotsIndexEnabled,
      detail: effective.robotsIndexEnabled ? 'Allowing Google & Bing crawlers' : 'Currently blocked (noindex)',
      detailBn: effective.robotsIndexEnabled ? 'গুগল ও বিং ক্রলার অনুমোদিত' : 'বর্তমানে ব্লক করা (noindex)',
      weight: 15,
    },
    {
      id: 'canonical',
      label: 'Live HTTPS Canonical Origin',
      labelBn: 'লাইভ HTTPS ক্যানোনিকাল ডোমেইন',
      ok: isHttpsDomain,
      detail: siteUrl,
      detailBn: siteUrl,
      weight: 15,
    },
    {
      id: 'title',
      label: 'Store SEO Title (30–65 chars)',
      labelBn: 'স্টোর SEO টাইটেল (৩০–৬৫ অক্ষর)',
      ok: titleOk,
      detail: `${titleLen} characters`,
      detailBn: `${titleLen} অক্ষর`,
      weight: 10,
    },
    {
      id: 'description',
      label: 'Store Meta Description (110–165 chars)',
      labelBn: 'স্টোর মেটা ডেসক্রিপশন (১১০–১৬৫ অক্ষর)',
      ok: descOk,
      detail: `${descLen} characters`,
      detailBn: `${descLen} অক্ষর`,
      weight: 10,
    },
    {
      id: 'products',
      label: 'Product SEO Metadata Coverage',
      labelBn: 'প্রোডাক্ট SEO টাইটেল ও ডেসক্রিপশন',
      ok: coverageRatio >= 0.85,
      detail: `${withSeo.length}/${published.length} published products complete`,
      detailBn: `${withSeo.length}/${published.length}টি পণ্যে সম্পূর্ণ`,
      weight: 15,
    },
    {
      id: 'google-verify',
      label: 'Google Search Console Verification',
      labelBn: 'Google Search Console ভেরিফিকেশন',
      ok: Boolean(effective.googleVerificationCode),
      detail: effective.googleVerificationCode ? 'Connected via meta tag' : 'Optional: paste code below',
      detailBn: effective.googleVerificationCode ? 'মেটা ট্যাগ যুক্ত হয়েছে' : 'ঐচ্ছিক: নিচে কোড বসান',
      weight: 15,
    },
    {
      id: 'bing-verify',
      label: 'Bing Webmaster Verification',
      labelBn: 'Bing Webmaster ভেরিফিকেশন',
      ok: Boolean(effective.bingVerificationCode),
      detail: effective.bingVerificationCode ? 'Connected via msvalidate.01' : 'Optional: paste code below',
      detailBn: effective.bingVerificationCode ? 'msvalidate.01 যুক্ত হয়েছে' : 'ঐচ্ছিক: নিচে কোড বসান',
      weight: 5,
    },
    {
      id: 'analytics',
      label: 'Traffic Analytics (GA4 / GTM / Meta Pixel)',
      labelBn: 'ভিজিটর অ্যানালিটিক্স (GA4 / GTM / Pixel)',
      ok: hasAnalytics,
      detail: hasAnalytics
        ? [
            effective.gaMeasurementId && 'GA4',
            effective.gtmId && 'GTM',
            effective.metaPixelId && 'Meta Pixel',
          ]
            .filter(Boolean)
            .join(', ')
        : 'Add GA4, GTM, or Meta Pixel ID',
      detailBn: hasAnalytics
        ? [
            effective.gaMeasurementId && 'GA4',
            effective.gtmId && 'GTM',
            effective.metaPixelId && 'Meta Pixel',
          ]
            .filter(Boolean)
            .join(', ')
        : 'GA4, GTM বা Meta Pixel ID যোগ করুন',
      weight: 10,
    },
    {
      id: 'indexnow',
      label: 'IndexNow Instant Indexing Key',
      labelBn: 'IndexNow ইনস্ট্যান্ট ইনডেক্সিং কী',
      ok: indexNowConfigured,
      detail: indexNowConfigured ? 'Ready to notify Bing & Yandex' : 'Set INDEXNOW_KEY in env',
      detailBn: indexNowConfigured ? 'Bing ও Yandex-এ পাঠাতে প্রস্তুত' : 'env-এ INDEXNOW_KEY সেট করুন',
      weight: 5,
    },
  ];

  const totalWeight = checks.reduce((sum, c) => sum + c.weight, 0);
  const earned = checks.reduce((sum, c) => sum + (c.ok ? c.weight : 0), 0);

  return {
    score: totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 0,
    checks,
    publishedProductCount: published.length,
    productsWithSeoCount: withSeo.length,
    missingSeoProducts,
  };
}

export function buildIndexNowPayload(siteUrl: string, key: string, paths: string[]) {
  const cleanSite = siteUrl.replace(/\/+$/, '');
  const parsed = new URL(cleanSite);
  const uniqueUrls = Array.from(
    new Set(
      paths
        .map((p) => {
          const norm = p.startsWith('/') ? p : `/${p}`;
          return norm === '/' ? cleanSite : `${cleanSite}${norm}`;
        })
        .filter((u) => {
          try {
            return new URL(u).host === parsed.host;
          } catch {
            return false;
          }
        })
    )
  ).slice(0, 500);

  return {
    host: parsed.host,
    key,
    keyLocation: `${cleanSite}/api/seo/indexnow-key`,
    urlList: uniqueUrls,
  };
}
