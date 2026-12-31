import type {
  DeviceType,
  Order,
  Product,
  SiteAnalyticsDailyBucket,
  SiteAnalyticsState,
  TrafficSourceType,
} from '@/types/fashion';

export const MAX_ANALYTICS_DAYS = 60;
const MAX_MAP_ENTRIES = 60;
const MAX_UNIQUE_HASHES_PER_DAY = 5000;

const SEARCH_ENGINES = [
  'google.',
  'bing.com',
  'yahoo.',
  'duckduckgo.',
  'yandex.',
  'baidu.',
  'ecosia.',
  'brave.com',
];

const SOCIAL_DOMAINS = [
  'facebook.com',
  'fb.com',
  'l.facebook.com',
  'm.facebook.com',
  'instagram.com',
  'l.instagram.com',
  'tiktok.com',
  'youtube.com',
  'youtu.be',
  't.co',
  'twitter.com',
  'x.com',
  'whatsapp.com',
  'pinterest.',
  'linkedin.com',
  'threads.net',
  'reddit.com',
];

const IGNORED_PATH_PREFIXES = ['/admin', '/delivery', '/api', '/_next', '/auth', '/favicon', '/icon'];

const BOT_UA_REGEX =
  /bot|crawl|spider|slurp|facebookexternalhit|mediapartners|lighthouse|headless|pingdom|uptimerobot|curl|wget/i;

export function createEmptyAnalyticsState(): SiteAnalyticsState {
  return {
    totalPageViews: 0,
    totalProductViews: 0,
    daily: {},
    updatedAt: null,
  };
}

export function createEmptyDailyBucket(date: string): SiteAnalyticsDailyBucket {
  return {
    date,
    pageViews: 0,
    productViews: 0,
    uniqueHashes: [],
    sources: {
      direct: 0,
      organic: 0,
      social: 0,
      campaign: 0,
      referral: 0,
    },
    devices: {
      mobile: 0,
      desktop: 0,
      tablet: 0,
    },
    pages: {},
    products: {},
    searches: {},
  };
}

export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua) return false;
  return BOT_UA_REGEX.test(ua);
}

export function classifyDeviceType(ua: string | null | undefined): DeviceType {
  const s = (ua || '').toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(s)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(s)) return 'mobile';
  return 'desktop';
}

export function classifyTrafficSource(
  referrer: string | null | undefined,
  utmSource: string | null | undefined,
  currentHost?: string | null
): TrafficSourceType {
  const utm = (utmSource || '').trim().toLowerCase();
  if (utm) {
    if (/(facebook|fb|ig|instagram|tiktok|youtube|whatsapp|social)/.test(utm)) return 'social';
    if (/(google|bing|organic|seo)/.test(utm)) return 'organic';
    return 'campaign';
  }

  const rawRef = (referrer || '').trim();
  if (!rawRef) return 'direct';

  try {
    const parsed = new URL(rawRef);
    const refHost = parsed.hostname.toLowerCase();
    const selfHost = (currentHost || '').toLowerCase().split(':')[0];
    if (selfHost && (refHost === selfHost || refHost.endsWith(`.${selfHost}`))) {
      return 'direct';
    }
    if (SEARCH_ENGINES.some((d) => refHost.includes(d))) return 'organic';
    if (SOCIAL_DOMAINS.some((d) => refHost.includes(d))) return 'social';
    return 'referral';
  } catch {
    return 'direct';
  }
}

export function normalizeAnalyticsPath(rawPath: string | null | undefined): string | null {
  if (!rawPath || typeof rawPath !== 'string') return null;
  const cleaned = rawPath.split('?')[0]?.split('#')[0]?.trim() || '';
  if (!cleaned.startsWith('/')) return null;
  const normalized = cleaned.length > 1 ? cleaned.replace(/\/+$/, '') : '/';
  if (normalized.length > 120) return null;
  if (IGNORED_PATH_PREFIXES.some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`))) {
    return null;
  }
  // Reject suspicious characters to prevent key bloat or HTML injection
  if (!/^\/[A-Za-z0-9\-_/.%]*$/.test(normalized)) return null;
  return normalized;
}

export function sanitizeSearchTerm(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .slice(0, 60);
}

export function extractProductSlugFromPath(path: string): string | null {
  const match = path.match(/^\/products?\/([a-z0-9-]+)$/i);
  return match?.[1]?.toLowerCase() || null;
}

function trimRecordTopEntries(record: Record<string, number>, maxEntries: number): Record<string, number> {
  const entries = Object.entries(record);
  if (entries.length <= maxEntries) return record;
  entries.sort((a, b) => b[1] - a[1]);
  return Object.fromEntries(entries.slice(0, maxEntries));
}

export function getUtcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function recordAnalyticsEvent(
  state: SiteAnalyticsState,
  event: {
    type: 'page_view' | 'search';
    path: string;
    visitorHash: string;
    source: TrafficSourceType;
    device: DeviceType;
    productSlug?: string | null;
    searchQuery?: string;
    now?: Date;
  }
): boolean {
  const dateKey = getUtcDateKey(event.now || new Date());
  if (!state.daily[dateKey]) {
    state.daily[dateKey] = createEmptyDailyBucket(dateKey);
  }
  const bucket = state.daily[dateKey];

  if (event.type === 'search') {
    const q = sanitizeSearchTerm(event.searchQuery);
    if (!q || q.length < 2) return false;
    bucket.searches[q] = (bucket.searches[q] || 0) + 1;
    bucket.searches = trimRecordTopEntries(bucket.searches, MAX_MAP_ENTRIES);
    state.updatedAt = (event.now || new Date()).toISOString();
    return true;
  }

  const normPath = normalizeAnalyticsPath(event.path);
  if (!normPath) return false;

  bucket.pageViews += 1;
  state.totalPageViews += 1;

  if (
    event.visitorHash &&
    !bucket.uniqueHashes.includes(event.visitorHash) &&
    bucket.uniqueHashes.length < MAX_UNIQUE_HASHES_PER_DAY
  ) {
    bucket.uniqueHashes.push(event.visitorHash);
  }

  bucket.sources[event.source] = (bucket.sources[event.source] || 0) + 1;
  bucket.devices[event.device] = (bucket.devices[event.device] || 0) + 1;
  bucket.pages[normPath] = (bucket.pages[normPath] || 0) + 1;
  bucket.pages = trimRecordTopEntries(bucket.pages, MAX_MAP_ENTRIES);

  const slug = event.productSlug || extractProductSlugFromPath(normPath);
  if (slug) {
    bucket.productViews += 1;
    state.totalProductViews += 1;
    bucket.products[slug] = (bucket.products[slug] || 0) + 1;
    bucket.products = trimRecordTopEntries(bucket.products, MAX_MAP_ENTRIES);
  }

  // Prune buckets older than MAX_ANALYTICS_DAYS
  const keys = Object.keys(state.daily).sort();
  if (keys.length > MAX_ANALYTICS_DAYS) {
    for (const oldKey of keys.slice(0, keys.length - MAX_ANALYTICS_DAYS)) {
      delete state.daily[oldKey];
    }
  }

  state.updatedAt = (event.now || new Date()).toISOString();
  return true;
}

export interface SiteAnalyticsSummary {
  rangeDays: number;
  updatedAt: string | null;
  totals: {
    pageViews: number;
    uniqueVisitors: number;
    productViews: number;
    ordersCount: number;
    conversionRatePct: number;
    allTimePageViews: number;
    allTimeProductViews: number;
  };
  series: Array<{
    date: string;
    label: string;
    pageViews: number;
    productViews: number;
    uniqueVisitors: number;
    orders: number;
  }>;
  sources: Array<{
    source: TrafficSourceType;
    count: number;
    sharePct: number;
  }>;
  devices: Array<{
    device: DeviceType;
    count: number;
    sharePct: number;
  }>;
  topPages: Array<{ path: string; views: number }>;
  topProducts: Array<{
    slug: string;
    name: string;
    views: number;
    soldCount: number;
    imageUrl: string;
  }>;
  topSearches: Array<{ query: string; count: number }>;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function summarizeSiteAnalytics(params: {
  state?: SiteAnalyticsState | null;
  products: Product[];
  orders: Order[];
  rangeDays?: number;
  now?: Date;
}): SiteAnalyticsSummary {
  const state = params.state || createEmptyAnalyticsState();
  const rangeDays = [7, 14, 30].includes(params.rangeDays || 0) ? (params.rangeDays as number) : 14;
  const now = params.now || new Date();

  const ordersByDate = new Map<string, number>();
  for (const order of params.orders) {
    if (order.status === 'cancelled') continue;
    const key = (order.createdAt || '').slice(0, 10);
    if (key) {
      ordersByDate.set(key, (ordersByDate.get(key) || 0) + 1);
    }
  }

  const productBySlug = new Map(params.products.map((p) => [p.slug.toLowerCase(), p]));

  const sourceTotals: Record<TrafficSourceType, number> = {
    organic: 0,
    social: 0,
    direct: 0,
    campaign: 0,
    referral: 0,
  };
  const deviceTotals: Record<DeviceType, number> = {
    mobile: 0,
    desktop: 0,
    tablet: 0,
  };
  const pageTotals: Record<string, number> = {};
  const productTotals: Record<string, number> = {};
  const searchTotals: Record<string, number> = {};

  let pageViews = 0;
  let productViews = 0;
  let ordersCount = 0;
  const uniqueSet = new Set<string>();

  const series: SiteAnalyticsSummary['series'] = [];

  for (let i = rangeDays - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    const dateKey = getUtcDateKey(d);
    const label = `${d.getUTCDate()} ${MONTH_SHORT[d.getUTCMonth()]}`;
    const bucket = state.daily[dateKey];
    const dayOrders = ordersByDate.get(dateKey) || 0;
    ordersCount += dayOrders;

    if (bucket) {
      pageViews += bucket.pageViews;
      productViews += bucket.productViews;
      for (const h of bucket.uniqueHashes) {
        uniqueSet.add(`${dateKey}:${h}`);
      }
      for (const k of Object.keys(sourceTotals) as TrafficSourceType[]) {
        sourceTotals[k] += bucket.sources?.[k] || 0;
      }
      for (const k of Object.keys(deviceTotals) as DeviceType[]) {
        deviceTotals[k] += bucket.devices?.[k] || 0;
      }
      for (const [p, c] of Object.entries(bucket.pages || {})) {
        pageTotals[p] = (pageTotals[p] || 0) + c;
      }
      for (const [slug, c] of Object.entries(bucket.products || {})) {
        productTotals[slug] = (productTotals[slug] || 0) + c;
      }
      for (const [q, c] of Object.entries(bucket.searches || {})) {
        searchTotals[q] = (searchTotals[q] || 0) + c;
      }
    }

    series.push({
      date: dateKey,
      label,
      pageViews: bucket?.pageViews || 0,
      productViews: bucket?.productViews || 0,
      uniqueVisitors: bucket?.uniqueHashes?.length || 0,
      orders: dayOrders,
    });
  }

  const totalSourceHits = Object.values(sourceTotals).reduce((a, b) => a + b, 0);
  const sources = (Object.keys(sourceTotals) as TrafficSourceType[])
    .map((source) => ({
      source,
      count: sourceTotals[source],
      sharePct: totalSourceHits > 0 ? Math.round((sourceTotals[source] / totalSourceHits) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const totalDeviceHits = Object.values(deviceTotals).reduce((a, b) => a + b, 0);
  const devices = (Object.keys(deviceTotals) as DeviceType[])
    .map((device) => ({
      device,
      count: deviceTotals[device],
      sharePct: totalDeviceHits > 0 ? Math.round((deviceTotals[device] / totalDeviceHits) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const topPages = Object.entries(pageTotals)
    .map(([path, views]) => ({ path, views }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 8);

  const topProducts = Object.entries(productTotals)
    .map(([slug, views]) => {
      const prod = productBySlug.get(slug);
      return {
        slug,
        name: prod?.name || slug,
        views,
        soldCount: prod?.soldCount || 0,
        imageUrl: prod?.mainImageUrl || '/images/prod_panjabi_noir.jpg',
      };
    })
    .sort((a, b) => b.views - a.views)
    .slice(0, 8);

  const topSearches = Object.entries(searchTotals)
    .map(([query, count]) => ({ query, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const conversionRatePct =
    uniqueSet.size > 0
      ? Number(Math.min(100, (ordersCount / uniqueSet.size) * 100).toFixed(1))
      : 0;

  return {
    rangeDays,
    updatedAt: state.updatedAt,
    totals: {
      pageViews,
      uniqueVisitors: uniqueSet.size,
      productViews,
      ordersCount,
      conversionRatePct,
      allTimePageViews: state.totalPageViews || 0,
      allTimeProductViews: state.totalProductViews || 0,
    },
    series,
    sources,
    devices,
    topPages,
    topProducts,
    topSearches,
  };
}

/**
 * Generates clean, snippet-ready SEO title & meta description for a product.
 */
export function buildSmartProductSeo(product: Pick<
  Product,
  'name' | 'categoryName' | 'material' | 'originalPrice' | 'discountedPrice'
>): { seoTitle: string; seoDescription: string } {
  const price = product.discountedPrice ?? product.originalPrice;
  const baseTitle = `${product.name.trim()} | STYLEORA BD`;
  const seoTitle =
    baseTitle.length <= 65
      ? baseTitle
      : `${product.name.trim().slice(0, 50).trim()}… | STYLEORA`;

  const materialBit = product.material?.trim() ? ` in ${product.material.trim()}` : '';
  const catBit = product.categoryName?.trim() ? `${product.categoryName.trim()} — ` : '';
  const rawDesc = `Buy ${product.name.trim()} (${catBit}৳${price}${materialBit}) online in Bangladesh at STYLEORA. Fast nationwide delivery with Cash on Delivery, bKash & Nagad.`;
  const seoDescription =
    rawDesc.length <= 160 ? rawDesc : `${rawDesc.slice(0, 157).trim()}…`;

  return { seoTitle, seoDescription };
}
