import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIndexNowPayload,
  computeSeoAudit,
  DEFAULT_SEO_KEYWORDS,
  parseSeoKeywords,
  sanitizeGa4Id,
  sanitizeGtmId,
  sanitizeIndexNowKey,
  sanitizeMetaPixelId,
  sanitizeSeoKeywords,
  sanitizeVerificationToken,
} from './seo-integrations';
import type { Product } from '@/types/fashion';

test('sanitizeVerificationToken accepts raw tokens and extracts meta content attribute', () => {
  assert.equal(
    sanitizeVerificationToken('<meta name="google-site-verification" content="abc123_XYZ-999" />'),
    'abc123_XYZ-999'
  );
  assert.equal(sanitizeVerificationToken('validToken_123456'), 'validToken_123456');
  assert.equal(sanitizeVerificationToken('"><script>alert(1)</script>'), '');
  assert.equal(sanitizeVerificationToken('short'), '');
});

test('analytics ID sanitizers accept only strictly valid formats', () => {
  assert.equal(sanitizeGa4Id('g-ab12cd34ef'), 'G-AB12CD34EF');
  assert.equal(sanitizeGa4Id('UA-12345-1'), '');
  assert.equal(sanitizeGa4Id('G-123;alert(1)'), '');

  assert.equal(sanitizeGtmId('gtm-abc1234'), 'GTM-ABC1234');
  assert.equal(sanitizeGtmId('BAD-123'), '');

  assert.equal(sanitizeMetaPixelId('123456789012345'), '123456789012345');
  assert.equal(sanitizeMetaPixelId('12345abc'), '');

  assert.equal(sanitizeIndexNowKey('styleora-indexnow-2026'), 'styleora-indexnow-2026');
  assert.equal(sanitizeIndexNowKey('bad key with spaces'), '');
});

test('computeSeoAudit calculates score and reports missing product SEO metadata', () => {
  const products = [
    { id: 1, name: 'A', slug: 'a', isPublished: true, seoTitle: 'Title A', seoDescription: 'Desc A' },
    { id: 2, name: 'B', slug: 'b', isPublished: true, seoTitle: '', seoDescription: 'Desc B' },
    { id: 3, name: 'C', slug: 'c', isPublished: false, seoTitle: '', seoDescription: '' },
  ] as unknown as Product[];

  const result = computeSeoAudit({
    settings: {
      seoTitle: 'STYLEORA — Contemporary Fashion Store in Bangladesh',
      seoDescription:
        'Shop seasonal menswear, womenswear, kids outfits, and hand-embroidered Panjabis across Bangladesh with bKash, Nagad & Cash on Delivery.',
      googleVerificationCode: 'googleToken123456',
      bingVerificationCode: 'bingToken123456',
      gaMeasurementId: 'G-STYLEORA123',
      robotsIndexEnabled: true,
    },
    products,
    indexNowConfigured: true,
    siteUrl: 'https://styleorabd.vercel.app',
  });

  assert.equal(result.publishedProductCount, 2);
  assert.equal(result.productsWithSeoCount, 1);
  assert.equal(result.missingSeoProducts.length, 1);
  assert.equal(result.missingSeoProducts[0].slug, 'b');
  assert.equal(result.score, 85);
});

test('buildIndexNowPayload deduplicates URLs and points keyLocation to /api/seo/indexnow-key', () => {
  const payload = buildIndexNowPayload('https://styleorabd.vercel.app/', 'my-key-123456', [
    '/',
    '/shop',
    'shop',
    '/panjabi',
  ]);
  assert.equal(payload.host, 'styleorabd.vercel.app');
  assert.equal(payload.keyLocation, 'https://styleorabd.vercel.app/api/seo/indexnow-key');
  assert.deepEqual(payload.urlList, [
    'https://styleorabd.vercel.app',
    'https://styleorabd.vercel.app/shop',
    'https://styleorabd.vercel.app/panjabi',
  ]);
});

test('parseSeoKeywords and sanitizeSeoKeywords deduplicate, strip angle brackets, and preserve Bangla', () => {
  assert.deepEqual(
    parseSeoKeywords('STYLEORA, styleora, পাঞ্জাবি ঢাকা, <script>fashion'),
    ['STYLEORA', 'পাঞ্জাবি ঢাকা', 'scriptfashion']
  );
  assert.equal(sanitizeSeoKeywords('  Panjabi Dhaka , panjabi dhaka , টি-শার্ট  '), 'Panjabi Dhaka, টি-শার্ট');
  assert.deepEqual(parseSeoKeywords('   '), DEFAULT_SEO_KEYWORDS);
});
