import test from 'node:test';
import assert from 'node:assert/strict';
import type { Product } from '@/types/fashion';
import {
  buildOutfitsForVibe,
  calculateOutfitTotals,
  evaluateStyleQuiz,
  STYLE_QUIZ_QUESTIONS,
  STYLE_VIBES,
} from './outfit-studio';

function makeProduct(
  id: number,
  name: string,
  categorySlug: string,
  originalPrice: number,
  discountedPrice: number | null,
  color: string,
  tags: string[] = []
): Product {
  return {
    id,
    sku: `PROD-${id}`,
    name,
    nameBn: name,
    slug: `product-${id}`,
    shortDescription: name,
    description: name,
    mainImageUrl: '/images/fashion_men_tailored.jpg',
    galleryImages: [],
    categoryId: 1,
    categoryName: categorySlug,
    categorySlug,
    subcategory: categorySlug,
    audience: 'men',
    gender: 'men',
    originalPrice,
    discountedPrice,
    discountPercentage: discountedPrice
      ? Math.round(((originalPrice - discountedPrice) / originalPrice) * 100)
      : 0,
    material: 'Cotton',
    brand: 'STYLEORA',
    tags,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: false,
    isTrending: id % 2 === 0,
    isPublished: true,
    seoTitle: name,
    seoDescription: name,
    ratingAvg: 4.9,
    reviewCount: 12,
    soldCount: 24,
    variants: [
      {
        id: id * 10,
        productId: id,
        sku: `SKU-${id}`,
        size: 'M',
        color,
        colorHex: '#111827',
        priceAdjustment: 0,
        stockQuantity: 10,
        lowStockThreshold: 2,
        isActive: true,
      },
    ],
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

const sampleCatalog: Product[] = [
  makeProduct(1, 'Noir Artisanal Cotton-Silk Panjabi', 'panjabi', 3850, 3250, 'Black', ['festive', 'eid']),
  makeProduct(2, 'Olive Oxford Tailored Shirt', 'shirts', 2250, 1890, 'Olive', ['office']),
  makeProduct(3, 'Indigo Selvedge Denim Jacket', 'hoodies-jackets', 3600, 2990, 'Indigo', ['street']),
  makeProduct(4, 'Alabaster Linen Trouser Set', 'jeans-pants', 4200, 3590, 'Beige', ['linen', 'relaxed']),
  makeProduct(5, '220 GSM Heavyweight Boxy Tee', 't-shirts', 1200, 990, 'White', ['street', 'cotton']),
];

test('buildOutfitsForVibe returns non-empty combos with distinct primary and pairing items across all vibes', () => {
  for (const vibe of STYLE_VIBES) {
    const combos = buildOutfitsForVibe(sampleCatalog, vibe.id);
    assert.ok(combos.length >= 1, `Expected combos for vibe ${vibe.id}`);
    assert.notEqual(combos[0].primary.id, combos[0].pairing.id);
  }
});

test('calculateOutfitTotals accurately calculates sale total, original total, and savings', () => {
  const totals = calculateOutfitTotals([sampleCatalog[0], sampleCatalog[1]]);
  assert.equal(totals.saleTotal, 3250 + 1890);
  assert.equal(totals.originalTotal, 3850 + 2250);
  assert.equal(totals.savings, totals.originalTotal - totals.saleTotal);
});

test('evaluateStyleQuiz maps festive & streetwear quiz selections to matching personas and 3 product picks', () => {
  assert.equal(STYLE_QUIZ_QUESTIONS.length, 3);

  const festiveResult = evaluateStyleQuiz(
    { occasion: 'festive', fit: 'classic', palette: 'vibrant' },
    sampleCatalog
  );
  assert.equal(festiveResult.persona.vibe, 'festive');
  assert.equal(festiveResult.picks.length, 3);
  assert.equal(festiveResult.picks[0].categorySlug, 'panjabi');

  const streetResult = evaluateStyleQuiz(
    { occasion: 'streetwear', fit: 'relaxed', palette: 'noir' },
    sampleCatalog
  );
  assert.equal(streetResult.persona.vibe, 'streetwear');
  assert.equal(streetResult.picks.length, 3);
});
