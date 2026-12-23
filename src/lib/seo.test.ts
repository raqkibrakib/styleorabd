import test from 'node:test';
import assert from 'node:assert/strict';
import {
  absoluteUrl,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildOrganizationJsonLd,
  buildProductJsonLd,
  buildWebSiteJsonLd,
  getSiteUrl,
  safeJsonLd,
  truncateMetaDescription,
} from './seo';
import type { Product, ProductReview } from '@/types/fashion';

const mockProduct = {
  id: 101,
  slug: 'dhaka-linen-panjabi',
  name: 'Dhaka Linen Panjabi',
  brand: 'STYLEORA',
  categorySlug: 'panjabi',
  categoryName: 'Panjabi',
  sku: 'STY-PAN-101',
  shortDescription: 'Breathable cotton-silk Panjabi crafted in Dhaka.',
  description: 'Hand-embroidered cotton-silk Panjabi for Eid and celebrations.',
  originalPrice: 3890,
  discountedPrice: 3290,
  mainImageUrl: '/images/fashion_panjabi_festive.jpg',
  galleryImages: [{ id: 1, imageUrl: '/images/fashion_panjabi_festive.jpg' }],
  ratingAvg: 4.9,
  reviewCount: 12,
  variants: [{ id: 1, isActive: true, stockQuantity: 8, sku: 'STY-PAN-101-L' }],
} as unknown as Product;

const mockReviews = [
  {
    id: 1,
    reviewerName: 'Arif Rahman',
    rating: 5,
    comment: 'Excellent fabric and stitch quality.',
    createdAt: '2026-12-01T10:00:00.000Z',
  },
] as unknown as ProductReview[];

test('getSiteUrl prefers explicit site URL, then Vercel production URL, then APP_URL, then live Vercel fallback', () => {
  const saved = {
    site: process.env.NEXT_PUBLIC_SITE_URL,
    vercel: process.env.VERCEL_PROJECT_PRODUCTION_URL,
    app: process.env.APP_URL,
  };
  try {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    delete process.env.APP_URL;
    assert.equal(getSiteUrl(), 'https://styleorabd.vercel.app');

    process.env.APP_URL = 'https://preview.example.com/';
    assert.equal(getSiteUrl(), 'https://preview.example.com');

    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'styleorabd.vercel.app';
    assert.equal(getSiteUrl(), 'https://styleorabd.vercel.app');

    process.env.NEXT_PUBLIC_SITE_URL = 'https://custom.styleora.example/';
    assert.equal(getSiteUrl(), 'https://custom.styleora.example');
  } finally {
    if (saved.site === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = saved.site;
    if (saved.vercel === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    else process.env.VERCEL_PROJECT_PRODUCTION_URL = saved.vercel;
    if (saved.app === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = saved.app;
  }
});

test('absoluteUrl handles relative and absolute URLs cleanly', () => {
  assert.equal(
    absoluteUrl('/shop', 'https://styleorabd.vercel.app/'),
    'https://styleorabd.vercel.app/shop'
  );
  assert.equal(
    absoluteUrl('https://cdn.example.com/a.jpg', 'https://styleorabd.vercel.app'),
    'https://cdn.example.com/a.jpg'
  );
});

test('safeJsonLd escapes opening angle brackets', () => {
  const out = safeJsonLd({ name: '</script><script>alert(1)</script>' });
  assert.equal(out.includes('<'), false);
  assert.ok(out.includes('\\u003c/script>'));
});

test('truncateMetaDescription stays within limit on word boundaries', () => {
  const longText =
    'Discover contemporary menswear, womenswear, kids outfits, denim, and hand-embroidered Panjabis across Bangladesh with fast nationwide delivery and easy returns.';
  const clipped = truncateMetaDescription(longText, 120);
  assert.ok(clipped.length <= 120);
  assert.ok(clipped.endsWith('…'));
});

test('buildOrganizationJsonLd and buildWebSiteJsonLd emit valid Schema.org types', () => {
  const org = buildOrganizationJsonLd('https://styleorabd.vercel.app');
  const site = buildWebSiteJsonLd('https://styleorabd.vercel.app');
  assert.equal(org['@type'], 'ClothingStore');
  assert.equal(org.currenciesAccepted, 'BDT');
  assert.equal(site['@type'], 'WebSite');
  assert.equal(site.potentialAction['@type'], 'SearchAction');
});

test('buildProductJsonLd includes BDT price, availability, rating, and review', () => {
  const schema = buildProductJsonLd(
    mockProduct,
    mockReviews,
    'https://styleorabd.vercel.app'
  ) as Record<string, unknown>;
  assert.equal(schema['@type'], 'Product');
  const offers = schema.offers as Record<string, unknown>;
  assert.equal(offers.priceCurrency, 'BDT');
  assert.equal(offers.price, '3290');
  assert.equal(offers.availability, 'https://schema.org/InStock');
  assert.deepEqual(schema.aggregateRating, {
    '@type': 'AggregateRating',
    ratingValue: '5',
    reviewCount: '12',
    bestRating: '5',
    worstRating: '1',
  });
});

test('buildBreadcrumbJsonLd and buildFaqJsonLd build indexed lists', () => {
  const bc = buildBreadcrumbJsonLd(
    [
      { name: 'Home', path: '/' },
      { name: 'Panjabi', path: '/panjabi' },
    ],
    'https://styleorabd.vercel.app'
  );
  assert.equal(bc.itemListElement.length, 2);
  assert.equal(bc.itemListElement[1].position, 2);

  const faq = buildFaqJsonLd([{ q: 'Fast delivery?', a: '24–48 hours inside Dhaka.' }]);
  assert.equal(faq['@type'], 'FAQPage');
  assert.equal(faq.mainEntity.length, 1);
});
