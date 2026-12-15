import assert from 'node:assert/strict';
import test from 'node:test';
import type { Product } from '@/types/fashion';
import {
  addRecentSearchItem,
  scoreProductSearch,
  searchAndRankProducts,
} from './product-search';

function makeProduct(overrides: Partial<Product>): Product {
  return {
    id: 1,
    sku: 'STY-001',
    name: 'Noir Artisanal Cotton-Silk Panjabi',
    nameBn: 'নয়ের কটন-সিল্ক আর্টিসানাল পাঞ্জাবি',
    slug: 'noir-cotton-silk-panjabi',
    shortDescription: 'Hand-embroidered cotton-silk festive Panjabi',
    description: 'Hand-embroidered cotton-silk Panjabi tailored in Dhaka.',
    mainImageUrl: '/images/fashion_panjabi_festive.jpg',
    galleryImages: [],
    categoryId: 10,
    categoryName: 'Panjabi',
    categorySlug: 'panjabi',
    subcategory: 'Festive Panjabi',
    audience: 'men',
    gender: 'men',
    originalPrice: 3650,
    discountedPrice: 2990,
    discountPercentage: 18,
    material: '70% Combed Cotton, 30% Mulberry Silk',
    brand: 'STYLEORA',
    tags: ['panjabi', 'eid', 'cotton-silk'],
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: true,
    isTrending: true,
    isPublished: true,
    seoTitle: '',
    seoDescription: '',
    ratingAvg: 4.9,
    reviewCount: 42,
    soldCount: 210,
    variants: [
      {
        id: 1,
        productId: 1,
        sku: 'STY-001-M-BLK',
        size: 'M',
        color: 'Black',
        colorHex: '#141413',
        priceAdjustment: 0,
        stockQuantity: 15,
        lowStockThreshold: 5,
        isActive: true,
      },
    ],
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const CATALOG: Product[] = [
  makeProduct({ id: 1 }),
  makeProduct({
    id: 2,
    sku: 'STY-002',
    name: 'Atelier Olive Oxford Tailored Shirt',
    nameBn: 'অলিভ অক্সফোর্ড টেইলর্ড শার্ট',
    slug: 'olive-oxford-shirt',
    categoryId: 7,
    categoryName: 'Shirts',
    categorySlug: 'shirts',
    material: '100% Giza Organic Cotton Oxford',
    tags: ['shirt', 'oxford', 'formal'],
    discountPercentage: 0,
    discountedPrice: null,
    isNewArrival: false,
    soldCount: 150,
    variants: [
      {
        id: 2,
        productId: 2,
        sku: 'STY-002-L-GRN',
        size: 'L',
        color: 'Green',
        colorHex: '#4B5320',
        priceAdjustment: 0,
        stockQuantity: 10,
        lowStockThreshold: 3,
        isActive: true,
      },
    ],
  }),
  makeProduct({
    id: 3,
    sku: 'STY-003',
    name: 'Supima Minimalist Crewneck T-Shirt',
    nameBn: 'সুপিমা মিনিমালিস্ট ক্রুনেক টি-শার্ট',
    slug: 'supima-crewneck-tshirt',
    categoryId: 6,
    categoryName: 'T-Shirts',
    categorySlug: 't-shirts',
    material: '100% Extra-Long Staple Cotton (220 GSM)',
    tags: ['t-shirt', 'tee', 'cotton'],
    audience: 'unisex',
    discountPercentage: 0,
    discountedPrice: null,
    soldCount: 300,
    variants: [
      {
        id: 3,
        productId: 3,
        sku: 'STY-003-M-WHT',
        size: 'M',
        color: 'White',
        colorHex: '#FAF9F6',
        priceAdjustment: 0,
        stockQuantity: 20,
        lowStockThreshold: 5,
        isActive: true,
      },
    ],
  }),
  makeProduct({
    id: 4,
    sku: 'STY-004',
    name: 'Alabaster Belted Linen Dress & Trouser Set',
    nameBn: 'অ্যালাবাস্টার লিনেন ড্রেস ও ট্রাউজার সেট',
    slug: 'alabaster-linen-dress',
    categoryId: 2,
    categoryName: 'Women',
    categorySlug: 'women',
    material: '65% Linen, 35% Viscose',
    audience: 'women',
    gender: 'women',
    tags: ['linen', 'women', 'dress'],
    soldCount: 95,
    variants: [
      {
        id: 4,
        productId: 4,
        sku: 'STY-004-S-WHT',
        size: 'S',
        color: 'White',
        colorHex: '#FAF9F6',
        priceAdjustment: 0,
        stockQuantity: 8,
        lowStockThreshold: 2,
        isActive: true,
      },
    ],
  }),
];

test('matches English, Bengali, and common spelling variants for Panjabi', () => {
  const byEn = searchAndRankProducts(CATALOG, 'panjabi');
  const bySpelling = searchAndRankProducts(CATALOG, 'punjabi');
  const byBn = searchAndRankProducts(CATALOG, 'পাঞ্জাবি');

  assert.equal(byEn[0]?.id, 1);
  assert.equal(bySpelling[0]?.id, 1);
  assert.equal(byBn[0]?.id, 1);
});

test('matches compact punctuation variants like tshirt -> T-Shirt', () => {
  const results = searchAndRankProducts(CATALOG, 'tshirt');
  assert.equal(results.length, 1);
  assert.equal(results[0]?.id, 3);
});

test('multi-word bilingual and color-aware queries narrow accurately', () => {
  const blackPanjabi = searchAndRankProducts(CATALOG, 'কালো পাঞ্জাবি');
  assert.equal(blackPanjabi.length, 1);
  assert.equal(blackPanjabi[0]?.id, 1);

  const whiteLinen = searchAndRankProducts(CATALOG, 'white linen');
  assert.equal(whiteLinen.length, 1);
  assert.equal(whiteLinen[0]?.id, 4);
});

test('handles 1-character ASCII typos cleanly and rejects unrelated queries', () => {
  const typoPanjabi = searchAndRankProducts(CATALOG, 'panjbi');
  assert.equal(typoPanjabi[0]?.id, 1);

  const typoShirt = searchAndRankProducts(CATALOG, 'shrit');
  assert.ok(typoShirt.some((p) => p.id === 2));

  const unrelated = searchAndRankProducts(CATALOG, 'refrigerator');
  assert.equal(unrelated.length, 0);
});

test('ranks exact/title matches higher than indirect description or synonym matches', () => {
  const descriptionMatchScore = scoreProductSearch(CATALOG[0], 'dhaka');
  const titleMatchScore = scoreProductSearch(CATALOG[1], 'shirt');
  assert.ok(titleMatchScore > descriptionMatchScore);
});

test('recent search history deduplicates case-insensitively and caps at 6 items', () => {
  let list: string[] = [];
  for (const term of ['Shirt', 'Panjabi', 'Linen', 'Jeans', 'Kids', 'Hoodie', 'Black Panjabi', 'panjabi']) {
    list = addRecentSearchItem(list, term);
  }
  assert.equal(list.length, 6);
  assert.equal(list[0], 'panjabi');
  assert.equal(list.filter((x) => x.toLowerCase() === 'panjabi').length, 1);
});
