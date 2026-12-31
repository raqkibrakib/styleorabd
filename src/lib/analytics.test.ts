import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSmartProductSeo,
  classifyDeviceType,
  classifyTrafficSource,
  createEmptyAnalyticsState,
  extractProductSlugFromPath,
  normalizeAnalyticsPath,
  recordAnalyticsEvent,
  sanitizeSearchTerm,
  summarizeSiteAnalytics,
} from './analytics';
import type { Order, Product } from '@/types/fashion';

test('normalizeAnalyticsPath allows public storefront routes and blocks private/admin paths', () => {
  assert.equal(normalizeAnalyticsPath('/shop/?sort=new#top'), '/shop');
  assert.equal(normalizeAnalyticsPath('/products/noir-panjabi/'), '/products/noir-panjabi');
  assert.equal(normalizeAnalyticsPath('/'), '/');
  assert.equal(normalizeAnalyticsPath('/admin'), null);
  assert.equal(normalizeAnalyticsPath('/admin/settings'), null);
  assert.equal(normalizeAnalyticsPath('/api/seo/audit'), null);
  assert.equal(normalizeAnalyticsPath('/delivery'), null);
  assert.equal(normalizeAnalyticsPath('/<script>alert(1)</script>'), null);
});

test('classifyTrafficSource detects organic, social, campaign, referral, and direct traffic', () => {
  assert.equal(classifyTrafficSource('https://www.google.com/search?q=panjabi', ''), 'organic');
  assert.equal(classifyTrafficSource('https://l.facebook.com/l.php?u=x', ''), 'social');
  assert.equal(classifyTrafficSource('https://example.com/blog', ''), 'referral');
  assert.equal(classifyTrafficSource('', 'newsletter'), 'campaign');
  assert.equal(classifyTrafficSource('', 'instagram_ads'), 'social');
  assert.equal(classifyTrafficSource('', ''), 'direct');
  assert.equal(classifyTrafficSource('https://styleorabd.vercel.app/shop', '', 'styleorabd.vercel.app'), 'direct');
});

test('classifyDeviceType distinguishes mobile, tablet, and desktop', () => {
  assert.equal(classifyDeviceType('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile'), 'mobile');
  assert.equal(classifyDeviceType('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)'), 'tablet');
  assert.equal(classifyDeviceType('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'desktop');
});

test('recordAnalyticsEvent and summarizeSiteAnalytics aggregate views, uniques, products, and searches', () => {
  const state = createEmptyAnalyticsState();
  const now = new Date('2026-12-31T10:00:00Z');

  assert.equal(
    recordAnalyticsEvent(state, {
      type: 'page_view',
      path: '/',
      visitorHash: 'v1',
      source: 'organic',
      device: 'mobile',
      now,
    }),
    true
  );
  assert.equal(
    recordAnalyticsEvent(state, {
      type: 'page_view',
      path: '/products/noir-panjabi',
      visitorHash: 'v1',
      source: 'organic',
      device: 'mobile',
      now,
    }),
    true
  );
  assert.equal(
    recordAnalyticsEvent(state, {
      type: 'page_view',
      path: '/products/noir-panjabi',
      visitorHash: 'v2',
      source: 'social',
      device: 'desktop',
      now,
    }),
    true
  );
  assert.equal(
    recordAnalyticsEvent(state, {
      type: 'search',
      path: '/search',
      visitorHash: 'v2',
      source: 'social',
      device: 'desktop',
      searchQuery: '  Black Panjabi <script> ',
      now,
    }),
    true
  );

  assert.equal(extractProductSlugFromPath('/products/noir-panjabi'), 'noir-panjabi');
  assert.equal(sanitizeSearchTerm('  Eid   Panjabi '), 'eid panjabi');

  const products = [
    {
      id: 1,
      slug: 'noir-panjabi',
      name: 'Noir Cotton-Silk Panjabi',
      soldCount: 12,
      mainImageUrl: '/images/prod_panjabi_noir.jpg',
    },
  ] as unknown as Product[];

  const orders = [
    { id: 1, status: 'delivered', createdAt: '2026-12-31T11:00:00Z' },
  ] as unknown as Order[];

  const summary = summarizeSiteAnalytics({ state, products, orders, rangeDays: 7, now });
  assert.equal(summary.totals.pageViews, 3);
  assert.equal(summary.totals.uniqueVisitors, 2);
  assert.equal(summary.totals.productViews, 2);
  assert.equal(summary.totals.ordersCount, 1);
  assert.equal(summary.totals.conversionRatePct, 50);
  assert.equal(summary.topProducts[0].name, 'Noir Cotton-Silk Panjabi');
  assert.equal(summary.topProducts[0].views, 2);
  assert.equal(summary.topSearches[0].count, 1);
  assert.equal(summary.series.length, 7);
});

test('buildSmartProductSeo stays within snippet-friendly lengths', () => {
  const result = buildSmartProductSeo({
    name: 'Noir Artisanal Cotton-Silk Panjabi',
    categoryName: 'Panjabi',
    material: 'Cotton-Silk',
    originalPrice: 3200,
    discountedPrice: 2850,
  });
  assert.ok(result.seoTitle.length >= 20 && result.seoTitle.length <= 65);
  assert.ok(result.seoDescription.length >= 100 && result.seoDescription.length <= 160);
  assert.ok(result.seoDescription.includes('৳2850'));
});
