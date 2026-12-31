import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  Address,
  ApiKeyRecord,
  Banner,
  Category,
  Coupon,
  CourierIntegrationConfig,
  CustomerMessage,
  DeliveryAssignment,
  DeliveryStaff,
  NewsletterSubscriber,
  NotificationItem,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductReview,
  ProductVariant,
  ProfileUser,
  ReturnRequest,
  ShippingZone,
  SiteAnalyticsState,
  SmtpDeliveryLog,
  SmtpIntegrationConfig,
  StoreSettings,
  UserRole,
  WebhookDeliveryLog,
  WebhookEndpoint,
} from '@/types/fashion';
import { createAdminSupabaseClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { searchAndRankProducts } from '@/lib/product-search';
import { createEmptyAnalyticsState } from '@/lib/analytics';

export interface LocalAuthRecord {
  userId: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  fullName: string;
  phone: string;
}

export interface StoreDatabase {
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  shippingZones: ShippingZone[];
  coupons: Coupon[];
  couponUsages: Array<{ couponId: number; userId: string | null; email: string; orderId: number }>;
  orders: Order[];
  deliveryStaff: DeliveryStaff[];
  reviews: ProductReview[];
  banners: Banner[];
  notifications: NotificationItem[];
  newsletterSubscribers: NewsletterSubscriber[];
  customerMessages: CustomerMessage[];
  returnRequests: ReturnRequest[];
  profiles: ProfileUser[];
  addresses: Address[];
  wishlists: Map<string, number[]>;
  carts: Map<string, Array<{ productId: number; variantId: number; quantity: number }>>;
  localCredentials: Map<string, LocalAuthRecord>;
  adminClaimed: boolean;
  adminPinHash: string | null;
  apiKeys: ApiKeyRecord[];
  webhooks: WebhookEndpoint[];
  webhookLogs: WebhookDeliveryLog[];
  courierIntegrations: CourierIntegrationConfig[];
  smtpConfig: SmtpIntegrationConfig;
  smtpLogs: SmtpDeliveryLog[];
  siteAnalytics: SiteAnalyticsState;
  seq: {
    category: number;
    product: number;
    variant: number;
    image: number;
    order: number;
    orderItem: number;
    history: number;
    payment: number;
    staff: number;
    assignment: number;
    review: number;
    banner: number;
    notification: number;
    coupon: number;
    zone: number;
    address: number;
    returnReq: number;
    subscriber: number;
    customerMessage: number;
    apiKey: number;
    webhook: number;
    webhookLog: number;
    smtpLog: number;
  };
}

declare global {
  var __styleoraStoreDb: StoreDatabase | undefined;
}

function calcDiscountPct(orig: number, disc: number | null): number {
  if (disc === null || disc <= 0 || orig <= 0 || disc >= orig) return 0;
  return Math.round(((orig - disc) / orig) * 100);
}

function buildInitialSeed(): StoreDatabase {
  const now = new Date().toISOString();

  const categories: Category[] = [
    { id: 1, parentId: null, name: 'Men', nameBn: 'পুরুষদের কালেকশন', slug: 'men', description: 'Tailored menswear, shirts, panjabis, and everyday essentials.', imageUrl: '/images/prod_men_shirt_olive.jpg', audience: 'men', sortOrder: 1, isActive: true },
    { id: 2, parentId: null, name: 'Women', nameBn: 'নারীদের কালেকশন', slug: 'women', description: 'Contemporary silhouettes, linen dresses, and atelier co-ords.', imageUrl: '/images/prod_women_kurta_rosewood.jpg', audience: 'women', sortOrder: 2, isActive: true },
    { id: 3, parentId: null, name: 'Kids', nameBn: 'বাচ্চাদের কালেকশন', slug: 'kids', description: 'Breathable organic cotton outfits for ages 2Y to 6Y.', imageUrl: '/images/prod_kids_festive_set.jpg', audience: 'kids', sortOrder: 3, isActive: true },
    { id: 4, parentId: 3, name: 'Boys', nameBn: 'ছেলেদের পোশাক', slug: 'boys', description: 'Durable cotton tees, shirts, and denim for boys.', imageUrl: '/images/prod_kids_festive_set.jpg', audience: 'boys', sortOrder: 4, isActive: true },
    { id: 5, parentId: 3, name: 'Girls', nameBn: 'মেয়েদের পোশাক', slug: 'girls', description: 'Soft pastel co-ords, frocks, and casual denim for girls.', imageUrl: '/images/fashion_kids_collection.jpg', audience: 'girls', sortOrder: 5, isActive: true },
    { id: 6, parentId: null, name: 'T-Shirts', nameBn: 'টি-শার্ট', slug: 't-shirts', description: 'Heavyweight 220 GSM combed cotton tees.', imageUrl: '/images/prod_men_hoodie_charcoal.jpg', audience: 'all', sortOrder: 6, isActive: true },
    { id: 7, parentId: 1, name: 'Shirts', nameBn: 'শার্ট', slug: 'shirts', description: 'Oxford button-downs and relaxed linen shirts.', imageUrl: '/images/prod_men_shirt_olive.jpg', audience: 'men', sortOrder: 7, isActive: true },
    { id: 8, parentId: null, name: 'Jeans & Pants', nameBn: 'জিন্স ও প্যান্ট', slug: 'jeans-pants', description: 'Selvedge denim, tailored chinos, and pleated trousers.', imageUrl: '/images/prod_women_linen_ivory.jpg', audience: 'all', sortOrder: 8, isActive: true },
    { id: 9, parentId: null, name: 'Hoodies & Jackets', nameBn: 'হুডি ও জ্যাকেট', slug: 'hoodies-jackets', description: 'Washed fleece hoodies and structured denim jackets.', imageUrl: '/images/prod_men_hoodie_charcoal.jpg', audience: 'all', sortOrder: 9, isActive: true },
    { id: 10, parentId: 1, name: 'Panjabi', nameBn: 'পাঞ্জাবি', slug: 'panjabi', description: 'Hand-embroidered cotton-silk Panjabis for festive occasions.', imageUrl: '/images/prod_panjabi_noir.jpg', audience: 'men', sortOrder: 10, isActive: true },
  ];

  let nextVariantId = 1;
  let nextImageId = 1;

  const makeVariants = (
    productId: number,
    skuPrefix: string,
    sizes: string[],
    colors: Array<{ name: string; hex: string }>,
    stockEach = 18
  ): ProductVariant[] => {
    const out: ProductVariant[] = [];
    for (const color of colors) {
      for (const size of sizes) {
        const id = nextVariantId++;
        out.push({
          id,
          productId,
          sku: `${skuPrefix}-${color.name.slice(0, 3).toUpperCase()}-${size}`,
          size,
          color: color.name,
          colorHex: color.hex,
          priceAdjustment: 0,
          stockQuantity: stockEach,
          lowStockThreshold: 5,
          isActive: true,
        });
      }
    }
    return out;
  };

  const makeProduct = (p: Omit<Product, 'galleryImages' | 'discountPercentage'> & { extraImages?: string[] }): Product => {
    const imgs = [p.mainImageUrl, ...(p.extraImages || [])];
    return {
      ...p,
      discountPercentage: calcDiscountPct(p.originalPrice, p.discountedPrice),
      galleryImages: imgs.map((url, idx) => ({
        id: nextImageId++,
        productId: p.id,
        imageUrl: url,
        altText: `${p.name} view ${idx + 1}`,
        sortOrder: idx,
      })),
    };
  };

  const products: Product[] = [
    makeProduct({
      id: 1,
      sku: 'STY-PNJ-001',
      name: 'Noir Artisanal Cotton-Silk Panjabi',
      nameBn: 'নয়ের কটন-সিল্ক আর্টিসানাল পাঞ্জাবি',
      slug: 'noir-artisanal-cotton-silk-panjabi',
      shortDescription: 'Hand-embroidered collar & placket on breathable Dhaka loom cotton-silk.',
      description: 'Crafted for Eid, weddings, and evening gatherings across Bangladesh. Woven from 70% long-staple cotton and 30% mulberry silk with delicate geometric zari embroidery along the mandarin collar and cuffs.',
      mainImageUrl: '/images/prod_panjabi_noir.jpg',
      extraImages: ['/images/fashion_panjabi_festive.jpg'],
      categoryId: 10,
      categoryName: 'Panjabi',
      categorySlug: 'panjabi',
      subcategory: 'Festive Panjabi',
      audience: 'men',
      gender: 'men',
      originalPrice: 3850,
      discountedPrice: 3250,
      material: '70% Combed Cotton, 30% Mulberry Silk',
      brand: 'STYLEORA Heritage',
      tags: ['Panjabi', 'Eid', 'Embroidery', 'Menswear'],
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Noir Artisanal Cotton-Silk Panjabi | STYLEORA Bangladesh',
      seoDescription: 'Shop hand-embroidered Noir Cotton-Silk Panjabi in Dhaka & Bangladesh with express delivery.',
      ratingAvg: 4.9,
      reviewCount: 42,
      soldCount: 184,
      variants: makeVariants(1, 'PNJ01', ['S', 'M', 'L', 'XL', 'XXL'], [
        { name: 'Black', hex: '#141413' },
        { name: 'White', hex: '#FAF9F6' },
        { name: 'Beige', hex: '#D6CBB8' },
      ], 16),
      createdAt: now,
    }),
    makeProduct({
      id: 2,
      sku: 'STY-SHT-002',
      name: 'Atelier Olive Oxford Tailored Shirt',
      nameBn: 'অলিভ অক্সফোর্ড টেইলর্ড শার্ট',
      slug: 'atelier-olive-oxford-tailored-shirt',
      shortDescription: 'Crisp enzyme-washed Oxford cotton shirt engineered for humid tropical days.',
      description: 'Designed for effortless Dhaka office-to-dinner wear. Features mother-of-pearl buttons, single-needle side seams, and a breathable 155 GSM Oxford weave that softens with every wash.',
      mainImageUrl: '/images/prod_men_shirt_olive.jpg',
      extraImages: ['/images/prod_panjabi_noir.jpg'],
      categoryId: 7,
      categoryName: 'Shirts',
      categorySlug: 'shirts',
      subcategory: 'Casual & Formal Shirts',
      audience: 'men',
      gender: 'men',
      originalPrice: 2250,
      discountedPrice: 1890,
      material: '100% Giza Organic Cotton Oxford',
      brand: 'STYLEORA Atelier',
      tags: ['Shirt', 'Oxford', 'Office Wear', 'Men'],
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: false,
      isPublished: true,
      seoTitle: 'Atelier Olive Oxford Tailored Shirt | STYLEORA',
      seoDescription: 'Buy breathable 100% cotton Oxford shirts online in Bangladesh.',
      ratingAvg: 4.8,
      reviewCount: 31,
      soldCount: 152,
      variants: makeVariants(2, 'SHT02', ['XS', 'S', 'M', 'L', 'XL', 'XXL'], [
        { name: 'Green', hex: '#4B5320' },
        { name: 'White', hex: '#FAF9F6' },
        { name: 'Blue', hex: '#1D4ED8' },
      ], 22),
      createdAt: now,
    }),
    makeProduct({
      id: 3,
      sku: 'STY-WMN-003',
      name: 'Alabaster Belted Linen Dress & Trouser Set',
      nameBn: 'অ্যালাবাস্টার লিনেন ড্রেস ও ট্রাউজার সেট',
      slug: 'alabaster-belted-linen-dress-set',
      shortDescription: 'Architectural sleeveless longline tunic paired with wide-leg linen trousers.',
      description: 'An elevated modest-contemporary two-piece tailored from pre-shrunk European flax linen blend. Features concealed side pockets, adjustable waist sash, and ultra-breathable drape suited for Bangladesh summers.',
      mainImageUrl: '/images/prod_women_linen_ivory.jpg',
      extraImages: ['/images/hero_fashion_campaign.jpg'],
      categoryId: 2,
      categoryName: 'Women',
      categorySlug: 'women',
      subcategory: 'Co-ord Sets & Dresses',
      audience: 'women',
      gender: 'women',
      originalPrice: 4200,
      discountedPrice: 3590,
      material: '65% Linen, 35% Viscose',
      brand: 'STYLEORA Femme',
      tags: ['Women', 'Linen', 'Co-ord', 'Modest Wear'],
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Alabaster Belted Linen Dress Set | STYLEORA Women',
      seoDescription: 'Contemporary linen co-ord dress and trouser set for women in Bangladesh.',
      ratingAvg: 4.95,
      reviewCount: 58,
      soldCount: 210,
      variants: makeVariants(3, 'WMN03', ['XS', 'S', 'M', 'L', 'XL'], [
        { name: 'White', hex: '#FAF9F6' },
        { name: 'Beige', hex: '#D6CBB8' },
        { name: 'Black', hex: '#141413' },
      ], 14),
      createdAt: now,
    }),
    makeProduct({
      id: 4,
      sku: 'STY-OUT-004',
      name: 'Heavyweight Indigo Selvedge Denim Jacket',
      nameBn: 'ইন্ডিগো সেলভেজ ডেনিম জ্যাকেট',
      slug: 'heavyweight-indigo-selvedge-denim-jacket',
      shortDescription: 'Structured 13oz raw indigo denim jacket with brushed antique brass hardware.',
      description: 'Built to develop unique character over years of wear. Cut in a relaxed boxy silhouette ideal for layering over heavyweight tees and hoodies.',
      mainImageUrl: '/images/fashion_outerwear_denim.jpg',
      extraImages: ['/images/prod_men_hoodie_charcoal.jpg'],
      categoryId: 9,
      categoryName: 'Hoodies & Jackets',
      categorySlug: 'hoodies-jackets',
      subcategory: 'Denim Jackets',
      audience: 'men',
      gender: 'unisex',
      originalPrice: 3600,
      discountedPrice: 2990,
      material: '100% Ring-Spun 13oz Denim',
      brand: 'STYLEORA Studio',
      tags: ['Denim', 'Jacket', 'Outerwear', 'Streetwear'],
      isFeatured: true,
      isNewArrival: false,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Heavyweight Indigo Selvedge Denim Jacket | STYLEORA',
      seoDescription: 'Structured indigo denim jacket delivered anywhere in Bangladesh.',
      ratingAvg: 4.85,
      reviewCount: 27,
      soldCount: 118,
      variants: makeVariants(4, 'JKT04', ['S', 'M', 'L', 'XL', 'XXL'], [
        { name: 'Blue', hex: '#1E3A8A' },
        { name: 'Black', hex: '#141413' },
      ], 15),
      createdAt: now,
    }),
    makeProduct({
      id: 5,
      sku: 'STY-HOD-005',
      name: 'Washed Charcoal 420GSM Boxy Hoodie',
      nameBn: 'ওয়াশড চারকোল ৪২০ জিএসএম বক্সি হুডি',
      slug: 'washed-charcoal-420gsm-boxy-hoodie',
      shortDescription: 'Double-lined hood, drop-shoulder streetwear cut, and enzyme-washed fleece.',
      description: 'Our signature heavyweight winter fleece crafted in Savar with 100% brushed French terry cotton. Pre-washed for zero shrinkage and a soft vintage hand-feel.',
      mainImageUrl: '/images/prod_men_hoodie_charcoal.jpg',
      extraImages: ['/images/fashion_outerwear_denim.jpg'],
      categoryId: 9,
      categoryName: 'Hoodies & Jackets',
      categorySlug: 'hoodies-jackets',
      subcategory: 'Hoodies',
      audience: 'men',
      gender: 'unisex',
      originalPrice: 2450,
      discountedPrice: 1950,
      material: '100% Combed French Terry (420 GSM)',
      brand: 'STYLEORA Studio',
      tags: ['Hoodie', 'Winter', 'Streetwear', 'Fleece'],
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Washed Charcoal 420GSM Boxy Hoodie | STYLEORA',
      seoDescription: 'Heavyweight cotton fleece hoodie for men & women in Bangladesh.',
      ratingAvg: 4.9,
      reviewCount: 49,
      soldCount: 245,
      variants: makeVariants(5, 'HOD05', ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'], [
        { name: 'Black', hex: '#141413' },
        { name: 'Beige', hex: '#D6CBB8' },
        { name: 'Green', hex: '#2F4F3E' },
      ], 20),
      createdAt: now,
    }),
    makeProduct({
      id: 6,
      sku: 'STY-JNS-006',
      name: 'Tapered Raw Indigo Selvedge Jeans',
      nameBn: 'টেপার্ড র ইন্ডিগো সেলভেজ জিন্স',
      slug: 'tapered-raw-indigo-selvedge-jeans',
      shortDescription: 'Stretch-comfort 12oz selvedge denim with clean tapered ankle profile.',
      description: 'Precision-cut everyday denim with 2% elastane recovery so knees never bag out. Finished with reinforced copper rivets and chain-stitched hems.',
      mainImageUrl: '/images/prod_men_shirt_olive.jpg',
      extraImages: ['/images/fashion_outerwear_denim.jpg'],
      categoryId: 8,
      categoryName: 'Jeans & Pants',
      categorySlug: 'jeans-pants',
      subcategory: 'Denim Jeans',
      audience: 'men',
      gender: 'men',
      originalPrice: 2650,
      discountedPrice: 2190,
      material: '98% Cotton, 2% Elastane Selvedge Denim',
      brand: 'STYLEORA Denim',
      tags: ['Jeans', 'Denim', 'Pants', 'Menswear'],
      isFeatured: true,
      isNewArrival: false,
      isBestSeller: true,
      isTrending: false,
      isPublished: true,
      seoTitle: 'Tapered Raw Indigo Selvedge Jeans | STYLEORA',
      seoDescription: 'Premium stretch selvedge denim jeans in Bangladesh.',
      ratingAvg: 4.75,
      reviewCount: 36,
      soldCount: 166,
      variants: makeVariants(6, 'JNS06', ['S', 'M', 'L', 'XL', 'XXL'], [
        { name: 'Blue', hex: '#1D4ED8' },
        { name: 'Black', hex: '#141413' },
      ], 18),
      createdAt: now,
    }),
    makeProduct({
      id: 7,
      sku: 'STY-TEE-007',
      name: 'Supima Minimalist Crewneck T-Shirt',
      nameBn: 'সুপিমা মিনিমালিস্ট ক্রুনেক টি-শার্ট',
      slug: 'supima-minimalist-crewneck-tshirt',
      shortDescription: 'Silky 220 GSM interlock cotton tee that holds its collar shape all day.',
      description: 'The foundation of a modern wardrobe. Knit from extra-long staple cotton with a dense ribbed collar and breathable relaxed fit.',
      mainImageUrl: '/images/prod_men_hoodie_charcoal.jpg',
      extraImages: ['/images/prod_men_shirt_olive.jpg'],
      categoryId: 6,
      categoryName: 'T-Shirts',
      categorySlug: 't-shirts',
      subcategory: 'Essential Tees',
      audience: 'unisex',
      gender: 'unisex',
      originalPrice: 990,
      discountedPrice: 790,
      material: '100% Extra-Long Staple Cotton (220 GSM)',
      brand: 'STYLEORA Basics',
      tags: ['T-Shirt', 'Basics', 'Cotton', 'Unisex'],
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Supima Minimalist Crewneck T-Shirt | STYLEORA',
      seoDescription: '220 GSM breathable cotton crewneck t-shirt online in Bangladesh.',
      ratingAvg: 4.85,
      reviewCount: 74,
      soldCount: 390,
      variants: makeVariants(7, 'TEE07', ['XS', 'S', 'M', 'L', 'XL', 'XXL'], [
        { name: 'Black', hex: '#141413' },
        { name: 'White', hex: '#FAF9F6' },
        { name: 'Beige', hex: '#D6CBB8' },
        { name: 'Green', hex: '#2F4F3E' },
      ], 35),
      createdAt: now,
    }),
    makeProduct({
      id: 8,
      sku: 'STY-WMN-008',
      name: 'Tailored Ivory Studio Blazer & Trouser',
      nameBn: 'টেইলর্ড আইভরি স্টুডিও ব্লেজার সেট',
      slug: 'tailored-ivory-studio-blazer-trouser',
      shortDescription: 'Single-breasted relaxed linen blazer with matching high-rise pleated trousers.',
      description: 'Sophisticated warm-weather tailoring. Fully breathable Bemberg lining with structured shoulders and fluid drape.',
      mainImageUrl: '/images/hero_fashion_campaign.jpg',
      extraImages: ['/images/prod_women_linen_ivory.jpg'],
      categoryId: 2,
      categoryName: 'Women',
      categorySlug: 'women',
      subcategory: 'Blazers & Suits',
      audience: 'women',
      gender: 'women',
      originalPrice: 5400,
      discountedPrice: 4650,
      material: '75% European Linen, 25% Cotton',
      brand: 'STYLEORA Femme',
      tags: ['Women', 'Blazer', 'Suit', 'Formal'],
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: false,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Tailored Ivory Studio Blazer & Trouser | STYLEORA',
      seoDescription: 'Minimalist tailored linen blazer suit for women in Bangladesh.',
      ratingAvg: 4.9,
      reviewCount: 19,
      soldCount: 74,
      variants: makeVariants(8, 'WMN08', ['XS', 'S', 'M', 'L', 'XL'], [
        { name: 'Beige', hex: '#D6CBB8' },
        { name: 'Black', hex: '#141413' },
      ], 10),
      createdAt: now,
    }),
    makeProduct({
      id: 9,
      sku: 'STY-KID-009',
      name: 'Junior Organic Denim Overall & Tee Set',
      nameBn: 'কিডস অর্গানিক ডেনিম ওভারঅল ও টি-শার্ট',
      slug: 'junior-organic-denim-overall-tee-set',
      shortDescription: 'Soft stone-washed cotton denim dungarees paired with a breathable cream tee.',
      description: 'Designed for active play without rough seams. Features adjustable brass buckles, snap gussets on smaller sizes, and 100% GOTS-certified organic cotton.',
      mainImageUrl: '/images/fashion_kids_collection.jpg',
      categoryId: 3,
      categoryName: 'Kids',
      categorySlug: 'kids',
      subcategory: 'Playwear Sets',
      audience: 'kids',
      gender: 'unisex',
      originalPrice: 1750,
      discountedPrice: 1450,
      material: '100% Organic Cotton Denim & Jersey',
      brand: 'STYLEORA Junior',
      tags: ['Kids', 'Denim', 'Organic Cotton', 'Playwear'],
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Junior Organic Denim Overall & Tee Set | STYLEORA Kids',
      seoDescription: 'Comfortable organic cotton kids fashion in Bangladesh (sizes 2Y-6Y).',
      ratingAvg: 4.95,
      reviewCount: 38,
      soldCount: 164,
      variants: makeVariants(9, 'KID09', ['2Y', '3Y', '4Y', '5Y', '6Y'], [
        { name: 'Blue', hex: '#1D4ED8' },
        { name: 'Beige', hex: '#D6CBB8' },
      ], 14),
      createdAt: now,
    }),
    makeProduct({
      id: 10,
      sku: 'STY-BOY-010',
      name: 'Boys Ribbed Sage Summer Co-ord Set',
      nameBn: 'ছেলেদের রিবড সেজ সামার কো-অর্ড',
      slug: 'boys-ribbed-sage-summer-coord-set',
      shortDescription: 'Ultra-soft ribbed cotton tee and elastic-waist shorts in earthy tones.',
      description: 'Keep boys cool and comfortable during hot Dhaka afternoons. Tagless neckline and breathable waffle-rib knit.',
      mainImageUrl: '/images/fashion_kids_collection.jpg',
      categoryId: 4,
      categoryName: 'Boys',
      categorySlug: 'boys',
      subcategory: 'Summer Sets',
      audience: 'boys',
      gender: 'boys',
      originalPrice: 1350,
      discountedPrice: 1120,
      material: '100% Combed Ribbed Cotton',
      brand: 'STYLEORA Junior',
      tags: ['Boys', 'Kids', 'Summer', 'Co-ord'],
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Boys Ribbed Sage Summer Co-ord Set | STYLEORA Kids',
      seoDescription: 'Breathable cotton boys summer co-ord set in sizes 2Y to 6Y.',
      ratingAvg: 4.8,
      reviewCount: 22,
      soldCount: 95,
      variants: makeVariants(10, 'BOY10', ['2Y', '3Y', '4Y', '5Y', '6Y'], [
        { name: 'Green', hex: '#2F4F3E' },
        { name: 'Red', hex: '#9F1239' },
      ], 16),
      createdAt: now,
    }),
    makeProduct({
      id: 11,
      sku: 'STY-GRL-011',
      name: 'Girls Lilac Blossom Cotton Skort Set',
      nameBn: 'মেয়েদের লাইলাক ব্লসম কটন স্কার্ট সেট',
      slug: 'girls-lilac-blossom-cotton-skort-set',
      shortDescription: 'Gentle pastel lavender jersey top with matching pleated flared skirt.',
      description: 'Crafted from hypoallergenic cotton jersey with delicate micro-floral embroidery and soft elasticated waistband.',
      mainImageUrl: '/images/fashion_kids_collection.jpg',
      categoryId: 5,
      categoryName: 'Girls',
      categorySlug: 'girls',
      subcategory: 'Dresses & Skirts',
      audience: 'girls',
      gender: 'girls',
      originalPrice: 1450,
      discountedPrice: 1190,
      material: '100% Soft Combed Cotton',
      brand: 'STYLEORA Junior',
      tags: ['Girls', 'Kids', 'Pastel', 'Skirt Set'],
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: false,
      isPublished: true,
      seoTitle: 'Girls Lilac Blossom Cotton Skort Set | STYLEORA Kids',
      seoDescription: 'Soft cotton outfits for girls aged 2Y to 6Y in Bangladesh.',
      ratingAvg: 4.9,
      reviewCount: 29,
      soldCount: 121,
      variants: makeVariants(11, 'GRL11', ['2Y', '3Y', '4Y', '5Y', '6Y'], [
        { name: 'Pink', hex: '#DB2777' },
        { name: 'White', hex: '#FAF9F6' },
      ], 15),
      createdAt: now,
    }),
    makeProduct({
      id: 12,
      sku: 'STY-WMN-012',
      name: 'Charcoal Architectural Tunic & Culottes',
      nameBn: 'চারকোল আর্কিটেকচারাল টিউনিক ও কুলটস',
      slug: 'charcoal-architectural-tunic-culottes',
      shortDescription: 'Clean side-slit linen tunic paired with wide tailored charcoal culottes.',
      description: 'Effortless monochrome elegance from morning studio meetings to evening dinners. Wrinkle-resistant cotton-linen blend.',
      mainImageUrl: '/images/hero_fashion_campaign.jpg',
      extraImages: ['/images/prod_women_linen_ivory.jpg'],
      categoryId: 8,
      categoryName: 'Jeans & Pants',
      categorySlug: 'jeans-pants',
      subcategory: 'Women Trousers',
      audience: 'women',
      gender: 'women',
      originalPrice: 3900,
      discountedPrice: null,
      material: '60% Linen, 40% Tencel',
      brand: 'STYLEORA Femme',
      tags: ['Women', 'Tunic', 'Trousers', 'Monochrome'],
      isFeatured: true,
      isNewArrival: false,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Charcoal Architectural Tunic & Culottes | STYLEORA Women',
      seoDescription: 'Tailored women tunic and culottes set across Bangladesh.',
      ratingAvg: 4.85,
      reviewCount: 24,
      soldCount: 89,
      variants: makeVariants(12, 'WMN12', ['XS', 'S', 'M', 'L', 'XL'], [
        { name: 'Black', hex: '#141413' },
        { name: 'Beige', hex: '#D6CBB8' },
      ], 12),
      createdAt: now,
    }),
    makeProduct({
      id: 13,
      sku: 'STY-WMN-013',
      name: 'Rosewood Satin Midi Kurta & Palazzo Set',
      nameBn: 'রোজউড সাটিন কুর্তা ও পালাজ্জো সেট',
      slug: 'rosewood-satin-midi-kurta-palazzo',
      shortDescription: 'Flowy satin-cotton kurta with delicate cuff piping and wide palazzo trousers.',
      description: 'Breathable festive-casual women ensemble tailored for Dhaka day events and dinner outings. Soft crease-resistant satin-blend finish.',
      mainImageUrl: '/images/prod_women_kurta_rosewood.jpg',
      extraImages: ['/images/prod_women_linen_ivory.jpg'],
      categoryId: 2,
      categoryName: 'Women',
      categorySlug: 'women',
      subcategory: 'Kurti & Sets',
      audience: 'women',
      gender: 'women',
      originalPrice: 3400,
      discountedPrice: 2690,
      material: '70% Cotton, 30% Mulberry Viscose',
      brand: 'STYLEORA Femme',
      tags: ['Women', 'Kurti', 'Festive', 'Palazzo'],
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Rosewood Satin Midi Kurta & Palazzo Set | STYLEORA',
      seoDescription: 'Contemporary women kurta & palazzo set in Bangladesh.',
      ratingAvg: 4.9,
      reviewCount: 33,
      soldCount: 142,
      variants: makeVariants(13, 'WMN13', ['XS', 'S', 'M', 'L', 'XL'], [
        { name: 'Pink', hex: '#D70F64' },
        { name: 'White', hex: '#FAF9F6' },
      ], 16),
      createdAt: now,
    }),
    makeProduct({
      id: 14,
      sku: 'STY-SHT-014',
      name: 'Dhaka Breeze Striped Cuban Collar Shirt',
      nameBn: 'ঢাকা ব্রিজ স্ট্রাইপড কিউবান শার্ট',
      slug: 'dhaka-breeze-striped-cuban-shirt',
      shortDescription: 'Relaxed camp-collar linen-cotton summer shirt for weekend & coastal wear.',
      description: 'Featherweight 145 GSM open-weave cotton-linen keeps airflow high in tropical weather. Pairs smoothly with chinos or relaxed denim.',
      mainImageUrl: '/images/prod_men_shirt_olive.jpg',
      categoryId: 7,
      categoryName: 'Shirts',
      categorySlug: 'shirts',
      subcategory: 'Summer Shirts',
      audience: 'men',
      gender: 'men',
      originalPrice: 1850,
      discountedPrice: 1490,
      material: '55% Linen, 45% Organic Cotton',
      brand: 'STYLEORA Atelier',
      tags: ['Shirt', 'Summer', 'Men', 'Linen'],
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Dhaka Breeze Striped Cuban Collar Shirt | STYLEORA',
      seoDescription: 'Lightweight summer Cuban collar shirt for men in Bangladesh.',
      ratingAvg: 4.8,
      reviewCount: 28,
      soldCount: 134,
      variants: makeVariants(14, 'SHT14', ['S', 'M', 'L', 'XL', 'XXL'], [
        { name: 'Blue', hex: '#1D4ED8' },
        { name: 'White', hex: '#FAF9F6' },
      ], 20),
      createdAt: now,
    }),
    makeProduct({
      id: 15,
      sku: 'STY-LTD-015',
      name: 'Gulshan Heritage Jamdani Capsule Co-ord',
      nameBn: 'গুলশান হেরিটেজ জামদানি ক্যাপসুল সেট',
      slug: 'gulshan-heritage-jamdani-capsule-coord',
      shortDescription: 'Small-batch Dhaka woven motif capsule with matching belt & scarf accent.',
      description: 'Numbered limited edition run celebrating Bangladeshi handloom artistry in a crisp contemporary silhouette.',
      mainImageUrl: '/images/prod_women_kurta_rosewood.jpg',
      extraImages: ['/images/prod_panjabi_noir.jpg'],
      categoryId: 10,
      categoryName: 'Panjabi',
      categorySlug: 'panjabi',
      subcategory: 'Limited Capsule',
      audience: 'unisex',
      gender: 'unisex',
      originalPrice: 4800,
      discountedPrice: 3890,
      material: '80% Muslin Cotton, 20% Silk',
      brand: 'STYLEORA Heritage',
      tags: ['Limited', 'Jamdani', 'Heritage', 'Festive'],
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Gulshan Heritage Jamdani Capsule Co-ord | STYLEORA',
      seoDescription: 'Limited edition Jamdani capsule collection in Bangladesh.',
      ratingAvg: 5.0,
      reviewCount: 18,
      soldCount: 92,
      variants: makeVariants(15, 'LTD15', ['S', 'M', 'L', 'XL'], [
        { name: 'Pink', hex: '#D70F64' },
        { name: 'Black', hex: '#141413' },
      ], 9),
      createdAt: now,
    }),
    makeProduct({
      id: 16,
      sku: 'STY-TEE-016',
      name: 'Banani Oversized Drop-Shoulder Graphic Tee',
      nameBn: 'বনানী ওভারসাইজড গ্রাফিক টি-শার্ট',
      slug: 'banani-oversized-drop-shoulder-tee',
      shortDescription: '240 GSM heavy jersey boxy streetwear tee with crisp puff-print back motif.',
      description: 'Street-ready relaxed cut engineered for comfort. Pre-shrunk combed cotton with thick rib-knit neckline.',
      mainImageUrl: '/images/prod_men_hoodie_charcoal.jpg',
      categoryId: 6,
      categoryName: 'T-Shirts',
      categorySlug: 't-shirts',
      subcategory: 'Graphic Tees',
      audience: 'unisex',
      gender: 'unisex',
      originalPrice: 1190,
      discountedPrice: 890,
      material: '100% Combed Heavy Jersey (240 GSM)',
      brand: 'STYLEORA Studio',
      tags: ['T-Shirt', 'Oversized', 'Streetwear', 'Youth'],
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Banani Oversized Drop-Shoulder Graphic Tee | STYLEORA',
      seoDescription: 'Heavyweight oversized streetwear t-shirts in Bangladesh.',
      ratingAvg: 4.85,
      reviewCount: 41,
      soldCount: 228,
      variants: makeVariants(16, 'TEE16', ['XS', 'S', 'M', 'L', 'XL', 'XXL'], [
        { name: 'Pink', hex: '#D70F64' },
        { name: 'Black', hex: '#141413' },
        { name: 'White', hex: '#FAF9F6' },
      ], 26),
      createdAt: now,
    }),
    makeProduct({
      id: 17,
      sku: 'STY-JNS-017',
      name: 'Executive Sand Stretch Chino Trousers',
      nameBn: 'স্যান্ড স্ট্রেচ চিনো ট্রাউজার',
      slug: 'executive-sand-stretch-chino-trousers',
      shortDescription: 'Slim-tapered brushed twill chinos built for smart office & daily comfort.',
      description: 'Soft-touch peached cotton twill with 2% stretch, deep coin pocket, and neat ankle finish.',
      mainImageUrl: '/images/prod_men_hoodie_charcoal.jpg',
      categoryId: 8,
      categoryName: 'Jeans & Pants',
      categorySlug: 'jeans-pants',
      subcategory: 'Chinos',
      audience: 'men',
      gender: 'men',
      originalPrice: 2100,
      discountedPrice: 1690,
      material: '98% Cotton Twill, 2% Elastane',
      brand: 'STYLEORA Atelier',
      tags: ['Chinos', 'Pants', 'Office', 'Men'],
      isFeatured: false,
      isNewArrival: false,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Executive Sand Stretch Chino Trousers | STYLEORA',
      seoDescription: 'Smart stretch chino trousers for men in Bangladesh.',
      ratingAvg: 4.8,
      reviewCount: 34,
      soldCount: 175,
      variants: makeVariants(17, 'CHN17', ['S', 'M', 'L', 'XL', 'XXL'], [
        { name: 'Beige', hex: '#D6CBB8' },
        { name: 'Navy', hex: '#1E293B' },
        { name: 'Black', hex: '#141413' },
      ], 20),
      createdAt: now,
    }),
    makeProduct({
      id: 18,
      sku: 'STY-TEE-018',
      name: 'Dhaka Polo Pique Breathable Collar Tee',
      nameBn: 'ক্লাসিক পিকে কলার পোলো শার্ট',
      slug: 'dhaka-polo-pique-breathable-tee',
      shortDescription: 'Honeycomb pique knit polo with contrast tipped collar for smart casual days.',
      description: 'Light, crisp honeycomb weave designed to stay cool outdoors while keeping a polished collar shape.',
      mainImageUrl: '/images/prod_men_shirt_olive.jpg',
      categoryId: 6,
      categoryName: 'T-Shirts',
      categorySlug: 't-shirts',
      subcategory: 'Polo Shirts',
      audience: 'men',
      gender: 'men',
      originalPrice: 1350,
      discountedPrice: 990,
      material: '100% Breathable Pique Cotton',
      brand: 'STYLEORA Basics',
      tags: ['Polo', 'T-Shirt', 'Men', 'Casual'],
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Dhaka Polo Pique Breathable Collar Tee | STYLEORA',
      seoDescription: 'Classic pique cotton polo shirts delivered across Bangladesh.',
      ratingAvg: 4.75,
      reviewCount: 44,
      soldCount: 215,
      variants: makeVariants(18, 'PLO18', ['S', 'M', 'L', 'XL', 'XXL'], [
        { name: 'Pink', hex: '#D70F64' },
        { name: 'Navy', hex: '#1E293B' },
        { name: 'White', hex: '#FAF9F6' },
      ], 24),
      createdAt: now,
    }),
    makeProduct({
      id: 19,
      sku: 'STY-WMN-019',
      name: 'Monsoon Breeze Floral Lawn Long Kurti',
      nameBn: 'ফ্লোরাল লন লং কুর্তি',
      slug: 'monsoon-breeze-floral-lawn-kurti',
      shortDescription: 'Soft printed Swiss lawn cotton kurti with breathable side slits.',
      description: 'Designed for daily university, office, and casual gatherings across Bangladesh with colorfast digital prints.',
      mainImageUrl: '/images/prod_women_kurta_rosewood.jpg',
      extraImages: ['/images/prod_women_linen_ivory.jpg'],
      categoryId: 2,
      categoryName: 'Women',
      categorySlug: 'women',
      subcategory: 'Kurtis',
      audience: 'women',
      gender: 'women',
      originalPrice: 1950,
      discountedPrice: 1490,
      material: '100% Combed Swiss Lawn Cotton',
      brand: 'STYLEORA Femme',
      tags: ['Women', 'Kurti', 'Cotton', 'Daily'],
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Monsoon Breeze Floral Lawn Long Kurti | STYLEORA',
      seoDescription: 'Soft cotton lawn kurti for women across Bangladesh.',
      ratingAvg: 4.9,
      reviewCount: 39,
      soldCount: 198,
      variants: makeVariants(19, 'KRT19', ['XS', 'S', 'M', 'L', 'XL'], [
        { name: 'Pink', hex: '#DB2777' },
        { name: 'Beige', hex: '#D6CBB8' },
      ], 18),
      createdAt: now,
    }),
    makeProduct({
      id: 20,
      sku: 'STY-BOY-020',
      name: 'Junior Festive Cotton Panjabi & Pajama Set',
      nameBn: 'ছোটদের ফেস্টিভ কটন পাঞ্জাবি সেট',
      slug: 'junior-festive-cotton-panjabi-set',
      shortDescription: 'Soft breathable cotton Panjabi with matching elastic pajama for ages 2Y–6Y.',
      description: 'Festive charm without stiff fabrics. Smooth seams, wooden-look buttons, and airy cotton perfect for kids.',
      mainImageUrl: '/images/prod_kids_festive_set.jpg',
      extraImages: ['/images/prod_panjabi_noir.jpg'],
      categoryId: 4,
      categoryName: 'Boys',
      categorySlug: 'boys',
      subcategory: 'Kids Panjabi',
      audience: 'boys',
      gender: 'boys',
      originalPrice: 1650,
      discountedPrice: 1290,
      material: '100% Organic Loom Cotton',
      brand: 'STYLEORA Junior',
      tags: ['Kids', 'Boys', 'Panjabi', 'Eid'],
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Junior Festive Cotton Panjabi Set | STYLEORA Kids',
      seoDescription: 'Comfortable festive cotton Panjabi set for boys in Bangladesh.',
      ratingAvg: 4.95,
      reviewCount: 27,
      soldCount: 138,
      variants: makeVariants(20, 'JPN20', ['2Y', '3Y', '4Y', '5Y', '6Y'], [
        { name: 'White', hex: '#FAF9F6' },
        { name: 'Blue', hex: '#1D4ED8' },
      ], 15),
      createdAt: now,
    }),
    makeProduct({
      id: 21,
      sku: 'STY-WMN-021',
      name: 'Gulshan Silk-Blend Three-Piece Palazzo Set',
      nameBn: 'গুলশান সিল্ক-ব্লেন্ড থ্রি-পিস পালাজ্জো সেট',
      slug: 'gulshan-silk-blend-palazzo-set',
      shortDescription: 'Flowing embroidered kameez with wide-leg palazzo and printed chiffon dupatta.',
      description: 'Graceful three-piece modest ensemble tailored for evening invitations and festive gatherings in Dhaka.',
      mainImageUrl: '/images/prod_women_linen_ivory.jpg',
      extraImages: ['/images/prod_women_kurta_rosewood.jpg'],
      categoryId: 2,
      categoryName: 'Women',
      categorySlug: 'women',
      subcategory: 'Three-Piece',
      audience: 'women',
      gender: 'women',
      originalPrice: 4290,
      discountedPrice: 3490,
      material: '70% Muslin Cotton, 30% Silk Blend',
      brand: 'STYLEORA Femme',
      tags: ['Women', 'Three-Piece', 'Festive', 'Modest'],
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Gulshan Silk-Blend Three-Piece Palazzo Set | STYLEORA',
      seoDescription: 'Embroidered women three-piece set across Bangladesh.',
      ratingAvg: 4.92,
      reviewCount: 46,
      soldCount: 164,
      variants: makeVariants(21, 'WMN21', ['S', 'M', 'L', 'XL'], [
        { name: 'Pink', hex: '#D70F64' },
        { name: 'Beige', hex: '#D6CBB8' },
      ], 16),
      createdAt: now,
    }),
    makeProduct({
      id: 22,
      sku: 'STY-MEN-022',
      name: 'Baridhara Linen Mandarin Collar Casual Shirt',
      nameBn: 'বারিধারা লিনেন ম্যান্ডারিন কলার শার্ট',
      slug: 'baridhara-linen-mandarin-shirt',
      shortDescription: 'Lightweight washed European flax shirt with concealed placket and roll-tab sleeves.',
      description: 'Effortless summer sophistication designed for humid Bangladesh afternoons and rooftop dinners.',
      mainImageUrl: '/images/prod_men_shirt_olive.jpg',
      categoryId: 7,
      categoryName: 'Shirts',
      categorySlug: 'shirts',
      subcategory: 'Linen Shirts',
      audience: 'men',
      gender: 'men',
      originalPrice: 2450,
      discountedPrice: 1890,
      material: '100% Washed Flax Linen',
      brand: 'STYLEORA Atelier',
      tags: ['Men', 'Shirt', 'Linen', 'Summer'],
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: false,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Baridhara Linen Mandarin Collar Casual Shirt | STYLEORA',
      seoDescription: 'Breathable linen mandarin shirts for men in Bangladesh.',
      ratingAvg: 4.84,
      reviewCount: 29,
      soldCount: 152,
      variants: makeVariants(22, 'SHT22', ['S', 'M', 'L', 'XL', 'XXL'], [
        { name: 'White', hex: '#FAF9F6' },
        { name: 'Olive', hex: '#4B5320' },
        { name: 'Navy', hex: '#1E293B' },
      ], 21),
      createdAt: now,
    }),
    makeProduct({
      id: 23,
      sku: 'STY-GRL-023',
      name: 'Pastel Blooms Cotton Party Frock & Bolero',
      nameBn: 'মেয়েদের প্যাস্টেল ব্লুম কটন ফ্রক সেট',
      slug: 'pastel-blooms-cotton-party-frock',
      shortDescription: 'Ultra-soft organic poplin flared dress with detachable knit bolero for 2Y–6Y.',
      description: 'Breathable cotton lining prevents itching while scalloped embroidery brings festive charm for birthdays.',
      mainImageUrl: '/images/fashion_kids_collection.jpg',
      categoryId: 5,
      categoryName: 'Girls',
      categorySlug: 'girls',
      subcategory: 'Girls Dresses',
      audience: 'girls',
      gender: 'girls',
      originalPrice: 1790,
      discountedPrice: 1390,
      material: '100% GOTS Organic Cotton Poplin',
      brand: 'STYLEORA Junior',
      tags: ['Kids', 'Girls', 'Frock', 'Organic'],
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Pastel Blooms Cotton Party Frock | STYLEORA Kids',
      seoDescription: 'Soft organic cotton girls dress delivered across Bangladesh.',
      ratingAvg: 4.94,
      reviewCount: 22,
      soldCount: 118,
      variants: makeVariants(23, 'GRL23', ['2Y', '3Y', '4Y', '5Y', '6Y'], [
        { name: 'Pink', hex: '#DB2777' },
        { name: 'White', hex: '#FAF9F6' },
      ], 14),
      createdAt: now,
    }),
    makeProduct({
      id: 24,
      sku: 'STY-JKT-024',
      name: 'Mirpur Utility Cropped Bomber & Cargo Overshirt',
      nameBn: 'মিরপুর ইউটিলিটি ক্রপড বম্বার ওভারশার্ট',
      slug: 'mirpur-utility-cropped-bomber-overshirt',
      shortDescription: 'Heavy 320 GSM cotton-twill utility jacket with matte snaps and chest pockets.',
      description: 'Ideal evening windbreaker for Dhaka winters and AC studios, pairing cleanly with relaxed denim.',
      mainImageUrl: '/images/fashion_outerwear_denim.jpg',
      extraImages: ['/images/prod_men_hoodie_charcoal.jpg'],
      categoryId: 9,
      categoryName: 'Hoodies & Jackets',
      categorySlug: 'hoodies-jackets',
      subcategory: 'Bomber Jackets',
      audience: 'unisex',
      gender: 'unisex',
      originalPrice: 3650,
      discountedPrice: 2890,
      material: '100% Heavy Brushed Cotton Twill',
      brand: 'STYLEORA Studio',
      tags: ['Jacket', 'Outerwear', 'Streetwear', 'Unisex'],
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: false,
      isTrending: true,
      isPublished: true,
      seoTitle: 'Mirpur Utility Cropped Bomber Overshirt | STYLEORA',
      seoDescription: 'Cotton twill utility bomber jacket in Bangladesh.',
      ratingAvg: 4.88,
      reviewCount: 31,
      soldCount: 141,
      variants: makeVariants(24, 'JKT24', ['S', 'M', 'L', 'XL'], [
        { name: 'Black', hex: '#141413' },
        { name: 'Olive', hex: '#4B5320' },
        { name: 'Charcoal', hex: '#374151' },
      ], 13),
      createdAt: now,
    }),
  ];

  // Mark one variant low stock to showcase inventory alert in Admin
  if (products[0].variants[0]) {
    products[0].variants[0].stockQuantity = 3;
  }

  const shippingZones: ShippingZone[] = [
    {
      id: 1,
      code: 'INSIDE_DHAKA',
      name: 'Inside Dhaka Metro',
      nameBn: 'ঢাকা মেট্রো',
      zoneType: 'inside_dhaka',
      districts: ['Dhaka'],
      chargeBdt: 70,
      freeShippingMinBdt: 3000,
      estimatedDays: '24-48 hours',
      isActive: true,
    },
    {
      id: 2,
      code: 'DHAKA_SUBURBS',
      name: 'Dhaka Suburbs (Gazipur, Narayanganj, Savar)',
      nameBn: 'ঢাকা উপশহর',
      zoneType: 'custom',
      districts: ['Gazipur', 'Narayanganj', 'Savar'],
      chargeBdt: 100,
      freeShippingMinBdt: 3500,
      estimatedDays: '2-3 business days',
      isActive: true,
    },
    {
      id: 3,
      code: 'OUTSIDE_DHAKA',
      name: 'Outside Dhaka (All 64 Districts)',
      nameBn: 'ঢাকার বাইরে (সারাদেশ)',
      zoneType: 'outside_dhaka',
      districts: ['Chattogram', 'Sylhet', 'Rajshahi', 'Khulna', 'Barishal', 'Rangpur', 'Mymensingh', 'Cumilla'],
      chargeBdt: 130,
      freeShippingMinBdt: 4500,
      estimatedDays: '3-5 business days',
      isActive: true,
    },
  ];

  const coupons: Coupon[] = [
    {
      id: 1,
      code: 'STYLE15',
      title: '15% off on orders above ৳2,000',
      titleBn: '২,০০০৳+ অর্ডারে ১৫% ছাড়',
      discountType: 'percentage',
      discountValue: 15,
      minPurchaseBdt: 2000,
      maxDiscountBdt: 800,
      firstOrderOnly: false,
      categoryId: null,
      productId: null,
      startsAt: null,
      expiresAt: null,
      usageLimit: 2000,
      perCustomerLimit: 5,
      usedCount: 14,
      isActive: true,
    },
    {
      id: 2,
      code: 'WELCOME500',
      title: '৳500 off on your first STYLEORA order',
      titleBn: 'প্রথম অর্ডারে ৫০০৳ ছাড়',
      discountType: 'fixed',
      discountValue: 500,
      minPurchaseBdt: 2500,
      maxDiscountBdt: 500,
      firstOrderOnly: true,
      categoryId: null,
      productId: null,
      startsAt: null,
      expiresAt: null,
      usageLimit: 1000,
      perCustomerLimit: 1,
      usedCount: 8,
      isActive: true,
    },
    {
      id: 3,
      code: 'DHAKAFREE',
      title: 'Free delivery on orders above ৳1,500',
      titleBn: '১,৫০০৳+ অর্ডারে ফ্রি ডেলিভারি',
      discountType: 'free_shipping',
      discountValue: 0,
      minPurchaseBdt: 1500,
      maxDiscountBdt: 150,
      firstOrderOnly: false,
      categoryId: null,
      productId: null,
      startsAt: null,
      expiresAt: null,
      usageLimit: 3000,
      perCustomerLimit: 5,
      usedCount: 22,
      isActive: true,
    },
  ];

  const deliveryStaff: DeliveryStaff[] = [
    {
      id: 1,
      userId: 'staff-kamrul-uid',
      fullName: 'Kamrul Hasan',
      phone: '+8801711223344',
      email: 'kamrul.delivery@styleora.bd',
      vehicleType: 'Motorbike',
      nidNumber: '1994261882910',
      assignedZone: 'Dhaka North (Banani / Gulshan / Uttara)',
      isAvailable: true,
      status: 'active',
      activeDeliveriesCount: 1,
      totalDeliveries: 184,
      onTimeRate: 98.9,
    },
    {
      id: 2,
      userId: 'staff-mehedi-uid',
      fullName: 'Mehedi Rahman',
      phone: '+8801819223344',
      email: 'mehedi.delivery@styleora.bd',
      vehicleType: 'Covered Van / Bike',
      nidNumber: '1996261445512',
      assignedZone: 'Dhaka South (Dhanmondi / Mirpur / Motijheel)',
      isAvailable: true,
      status: 'active',
      activeDeliveriesCount: 0,
      totalDeliveries: 142,
      onTimeRate: 97.8,
    },
  ];

  const orders: Order[] = [
    {
      id: 1,
      orderNumber: 'STY-BD-1001',
      trackingToken: 'trk-demo-1001',
      userId: 'customer-demo-uid',
      customerName: 'Nusrat Jahan',
      customerPhone: '+8801711556677',
      customerEmail: 'nusrat@example.com',
      district: 'Dhaka',
      area: 'Banani',
      deliveryAddress: 'House 19, Road 11, Banani, Dhaka 1213',
      deliveryInstructions: 'Call on arrival at reception',
      shippingZoneId: 1,
      shippingZoneName: 'Inside Dhaka Metro',
      paymentMethod: 'cod',
      paymentStatus: 'paid',
      subtotalBdt: 3590,
      discountBdt: 0,
      couponCode: '',
      deliveryChargeBdt: 0,
      totalBdt: 3590,
      status: 'delivered',
      cancelReason: '',
      items: [
        {
          id: 1,
          orderId: 1,
          productId: 3,
          variantId: products[2].variants[0].id,
          sku: products[2].variants[0].sku,
          productName: products[2].name,
          productSlug: products[2].slug,
          imageUrl: products[2].mainImageUrl,
          size: products[2].variants[0].size,
          color: products[2].variants[0].color,
          unitPriceBdt: 3590,
          quantity: 1,
          lineTotalBdt: 3590,
        },
      ],
      history: [
        { id: 1, orderId: 1, status: 'pending', note: 'Order placed via Cash on Delivery', changedBy: null, createdAt: now },
        { id: 2, orderId: 1, status: 'confirmed', note: 'Confirmed by STYLEORA Desk', changedBy: null, createdAt: now },
        { id: 3, orderId: 1, status: 'packed', note: 'Quality checked & packed in atelier garment bag', changedBy: null, createdAt: now },
        { id: 4, orderId: 1, status: 'out_for_delivery', note: 'Assigned to Kamrul Hasan', changedBy: null, createdAt: now },
        { id: 5, orderId: 1, status: 'delivered', note: 'Delivered & COD collected', changedBy: null, createdAt: now },
      ],
      payment: {
        id: 1,
        orderId: 1,
        provider: 'cod',
        transactionId: 'COD-STY-BD-1001',
        amountBdt: 3590,
        currency: 'BDT',
        status: 'verified',
        isSandbox: false,
        verifiedAt: now,
        createdAt: now,
      },
      deliveryAssignment: {
        id: 1,
        orderId: 1,
        staffId: 1,
        staffName: 'Kamrul Hasan',
        staffPhone: '+8801711223344',
        vehicleType: 'Motorbike',
        assignmentMode: 'auto',
        status: 'delivered',
        courierProvider: 'STYLEORA Fleet',
        consignmentId: 'STY-FL-1001',
        proofNote: 'Handed over at reception',
        assignedAt: now,
        pickedUpAt: now,
        deliveredAt: now,
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 2,
      orderNumber: 'STY-BD-1002',
      trackingToken: 'trk-demo-1002',
      userId: 'customer-demo-uid',
      customerName: 'Tanvir Ahmed',
      customerPhone: '+8801722998877',
      customerEmail: 'tanvir@example.com',
      district: 'Dhaka',
      area: 'Gulshan 2',
      deliveryAddress: 'Apartment 5B, Road 71, Gulshan 2, Dhaka 1212',
      deliveryInstructions: 'Leave with security if unavailable',
      shippingZoneId: 1,
      shippingZoneName: 'Inside Dhaka Metro',
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      subtotalBdt: 3250,
      discountBdt: 488,
      couponCode: 'STYLE15',
      deliveryChargeBdt: 70,
      totalBdt: 2832,
      status: 'out_for_delivery',
      cancelReason: '',
      items: [
        {
          id: 2,
          orderId: 2,
          productId: 1,
          variantId: products[0].variants[1].id,
          sku: products[0].variants[1].sku,
          productName: products[0].name,
          productSlug: products[0].slug,
          imageUrl: products[0].mainImageUrl,
          size: products[0].variants[1].size,
          color: products[0].variants[1].color,
          unitPriceBdt: 3250,
          quantity: 1,
          lineTotalBdt: 3250,
        },
      ],
      history: [
        { id: 6, orderId: 2, status: 'pending', note: 'Order placed via Cash on Delivery', changedBy: null, createdAt: now },
        { id: 7, orderId: 2, status: 'confirmed', note: 'Confirmed by STYLEORA Desk', changedBy: null, createdAt: now },
        { id: 8, orderId: 2, status: 'ready_for_shipment', note: 'Packed and ready for dispatch', changedBy: null, createdAt: now },
        { id: 9, orderId: 2, status: 'out_for_delivery', note: 'Dispatched with Kamrul Hasan', changedBy: null, createdAt: now },
      ],
      payment: {
        id: 2,
        orderId: 2,
        provider: 'cod',
        transactionId: 'COD-STY-BD-1002',
        amountBdt: 2832,
        currency: 'BDT',
        status: 'pending',
        isSandbox: false,
        verifiedAt: null,
        createdAt: now,
      },
      deliveryAssignment: {
        id: 2,
        orderId: 2,
        staffId: 1,
        staffName: 'Kamrul Hasan',
        staffPhone: '+8801711223344',
        vehicleType: 'Motorbike',
        assignmentMode: 'auto',
        status: 'out_for_delivery',
        courierProvider: 'STYLEORA Fleet',
        consignmentId: 'STY-FL-1002',
        proofNote: '',
        assignedAt: now,
        pickedUpAt: now,
        deliveredAt: null,
      },
      createdAt: now,
      updatedAt: now,
    },
  ];

  const reviews: ProductReview[] = [
    {
      id: 1,
      productId: 1,
      productName: products[0].name,
      userId: 'customer-demo-uid',
      orderId: 1,
      reviewerName: 'Farhan Sadik',
      rating: 5,
      title: 'Impeccable stitching & fabric weight',
      comment: 'The cotton-silk drape feels luxurious even in Dhaka humidity. Embroidery around the collar is crisp and refined.',
      imageUrls: ['/images/fashion_panjabi_festive.jpg'],
      isVerifiedPurchase: true,
      isApproved: true,
      createdAt: now,
    },
    {
      id: 2,
      productId: 3,
      productName: products[2].name,
      userId: 'customer-demo-uid',
      orderId: 1,
      reviewerName: 'Nusrat Jahan',
      rating: 5,
      title: 'True to size and effortless silhouette',
      comment: 'Ordered size M to Banani and received within 24 hours. The linen is opaque and breathable.',
      imageUrls: ['/images/fashion_women_atelier.jpg'],
      isVerifiedPurchase: true,
      isApproved: true,
      createdAt: now,
    },
    {
      id: 3,
      productId: 9,
      productName: products[8].name,
      userId: null,
      orderId: null,
      reviewerName: 'Tasnim Rahman',
      rating: 5,
      title: 'Softest cotton for my 4-year-old',
      comment: 'No scratchy tags and the denim softens even more after washing. Great fit for size 4Y.',
      isVerifiedPurchase: true,
      isApproved: true,
      createdAt: now,
    },
  ];

  const banners: Banner[] = [
    {
      id: 1,
      placement: 'hero',
      title: 'Meet Your New Season',
      titleBn: 'নতুন ফ্যাশন সিজন',
      subtitle: 'FRESH LOOKS. BOLD YOU.',
      subtitleBn: 'নতুন লুক। প্রাণবন্ত আপনি।',
      ctaLabel: 'SHOP NEW IN',
      ctaLabelBn: 'নতুন কালেকশন দেখুন',
      ctaHref: '/new-arrivals',
      imageUrl: '/images/hero_cartoon_women.jpg',
      sortOrder: 1,
      isActive: true,
    },
    {
      id: 2,
      placement: 'hero',
      title: 'Eid & Festive Craft',
      titleBn: 'উৎসবের পাঞ্জাবি এডিট',
      subtitle: 'ARTISANAL COTTON-SILK · DHAKA ATELIER',
      subtitleBn: 'হাতের কাজের প্রিমিয়াম পাঞ্জাবি ও স্পেশাল কালেকশন',
      ctaLabel: 'EXPLORE PANJABI',
      ctaLabelBn: 'পাঞ্জাবি দেখুন',
      ctaHref: '/panjabi',
      imageUrl: '/images/hero_panjabi_editorial.jpg',
      sortOrder: 2,
      isActive: true,
    },
    {
      id: 3,
      placement: 'hero',
      title: 'Urban Dhaka Streetwear',
      titleBn: 'আধুনিক স্ট্রিটওয়্যার',
      subtitle: '420 GSM HOODIES · OXFORD SHIRTS · DENIM',
      subtitleBn: '২৪–৪৮ ঘণ্টায় এক্সপ্রেস ডেলিভারি সারা ঢাকায়',
      ctaLabel: 'SHOP STREETWEAR',
      ctaLabelBn: 'সব পোশাক দেখুন',
      ctaHref: '/shop',
      imageUrl: '/images/hero_cartoon_streetwear.jpg',
      sortOrder: 3,
      isActive: true,
    },
    {
      id: 4,
      placement: 'promotional',
      title: 'UP TO 60% OFF',
      titleBn: '৬০% পর্যন্ত ছাড়',
      subtitle: 'LIMITED TIME ONLY · Code STYLE15',
      subtitleBn: 'সীমিত সময়ের অফার · কোড STYLE15',
      ctaLabel: 'SHOP THE SALE',
      ctaLabelBn: 'অফার দেখুন',
      ctaHref: '/shop?discounted=true',
      imageUrl: '/images/fashion_panjabi_festive.jpg',
      sortOrder: 4,
      isActive: true,
    },
  ];

  const settings: StoreSettings = {
    brandName: 'STYLEORA',
    tagline: 'Contemporary Fashion Crafted for Bangladesh',
    taglineBn: 'বাংলাদেশের জন্য আধুনিক ফ্যাশন',
    defaultLang: 'bn',
    supportEmail: 'care@styleora.bd',
    supportPhone: '+880 1700-000000',
    whatsappNumber: '8801700000000',
    messengerHandle: 'styleora.bd',
    storeAddress: '100% Online Fashion Store · Dispatch Hub: Dhaka (Delivery Across All 64 Districts)',
    storeAddressBn: '১০০% অনলাইন ফ্যাশন শপ · ডিসপ্যাচ হাব: ঢাকা (সারাদেশের ৬৪ জেলায় হোম ডেলিভারি)',
    storeHours: 'Online Orders 24/7 · Live Message Support: 9:00 AM – 11:00 PM',
    storeHoursBn: 'অনলাইন অর্ডার ২৪/৭ · লাইভ মেসেজ সাপোর্ট: সকাল ৯টা – রাত ১১টা',
    storeLat: 23.7937,
    storeLng: 90.4066,
    storeMapLabel: 'STYLEORA Online Store — 64-District Bangladesh Delivery',
    storeMapLabelBn: 'স্টাইলোরা অনলাইন শপ — ৬৪ জেলায় হোম ডেলিভারি নেটওয়ার্ক',
    announcementEnabled: true,
    announcementText: 'Complimentary Express Delivery inside Dhaka on orders over ৳3,000 · Use code STYLE15 for 15% off',
    announcementTextBn: '৩,০০০৳+ অর্ডারে ঢাকায় ফ্রি এক্সপ্রেস ডেলিভারি · STYLE15 কোডে ১৫% ছাড়',
    homeGridLimit: 24,
    showSeasonalCarousel: true,
    showOutfitInspiration: true,
    showJustDropped: true,
    showLimitedEdition: true,
    showTrustStrip: true,
    showStoreMapSection: true,
    codEnabled: true,
    bkashEnabled: true,
    nagadEnabled: true,
    rocketEnabled: true,
    upayEnabled: true,
    sslcommerzEnabled: true,
    bkashNumber: '01581187800',
    nagadNumber: '01700000000',
    rocketNumber: '01700000000',
    upayNumber: '01700000000',
    autoAssignDelivery: true,
    seoTitle: 'STYLEORA — Modern Fashion Store in Bangladesh',
    seoDescription: 'Shop contemporary menswear, womenswear, kids outfits, and heritage Panjabi across Bangladesh with bKash, Nagad, SSLCommerz & Cash on Delivery.',
    seoKeywords: 'STYLEORA, fashion store Bangladesh, online clothing shop Dhaka, Panjabi Bangladesh, menswear Dhaka, womenswear Bangladesh, kids wear Bangladesh, t-shirt Bangladesh, shirt Dhaka, jeans pants Bangladesh, hoodie jacket Bangladesh, cash on delivery fashion BD, অনলাইন ফ্যাশন শপ বাংলাদেশ, পাঞ্জাবি ঢাকা, ছেলেদের পোশাক, মেয়েদের পোশাক, বাচ্চাদের পোশাক, স্টাইলোরা',
    googleVerificationCode: '',
    bingVerificationCode: '',
    yandexVerificationCode: '',
    gaMeasurementId: '',
    gtmId: '',
    metaPixelId: '',
    robotsIndexEnabled: true,
  };

  return {
    settings,
    categories,
    products,
    shippingZones,
    coupons,
    couponUsages: [],
    orders,
    deliveryStaff,
    reviews,
    banners,
    notifications: [
      {
        id: 1,
        userId: null,
        targetRole: 'admin',
        title: 'Low Stock Alert: Noir Panjabi (Black / S)',
        message: 'Variant PNJ01-BLA-S has 3 units remaining in Dhaka Central Atelier.',
        type: 'inventory',
        relatedOrderId: null,
        isRead: false,
        createdAt: now,
      },
    ],
    newsletterSubscribers: [
      { id: 1, email: 'editorial@styleora.bd', status: 'subscribed', subscribedAt: now },
    ],
    customerMessages: [],
    returnRequests: [],
    profiles: [
      {
        id: 'staff-kamrul-uid',
        email: 'kamrul.delivery@styleora.bd',
        fullName: 'Kamrul Hasan',
        phone: '+8801711223344',
        avatarUrl: '',
        preferredLang: 'en',
        role: 'delivery_staff',
        status: 'active',
        createdAt: now,
      },
      {
        id: 'staff-mehedi-uid',
        email: 'mehedi.delivery@styleora.bd',
        fullName: 'Mehedi Rahman',
        phone: '+8801819223344',
        avatarUrl: '',
        preferredLang: 'en',
        role: 'delivery_staff',
        status: 'active',
        createdAt: now,
      },
    ],
    addresses: [],
    wishlists: new Map(),
    carts: new Map(),
    localCredentials: new Map(),
    adminClaimed: false,
    adminPinHash: null,
    apiKeys: [],
    webhooks: [],
    webhookLogs: [],
    courierIntegrations: [
      {
        provider: 'steadfast',
        displayName: 'Steadfast Courier BD',
        enabled: true,
        sandbox: true,
        merchantCode: 'STY-STEADFAST-DHAKA',
        pickupHub: 'Banani Online Dispatch Hub',
        autoSyncOnShip: true,
      },
      {
        provider: 'pathao',
        displayName: 'Pathao Courier API',
        enabled: false,
        sandbox: true,
        merchantCode: 'STY-PATHAO-01',
        pickupHub: 'Gulshan 2 Hub',
        autoSyncOnShip: false,
      },
      {
        provider: 'redx',
        displayName: 'RedX Logistics API',
        enabled: false,
        sandbox: true,
        merchantCode: 'STY-REDX-01',
        pickupHub: 'Dhanmondi 27 Hub',
        autoSyncOnShip: false,
      },
    ],
    smtpConfig: {
      enabled: false,
      provider: 'custom',
      host: '',
      port: 587,
      secure: false,
      username: '',
      passwordEncrypted: null,
      fromName: 'STYLEORA',
      fromEmail: '',
      adminAlertEmail: 'support@styleora.com.bd',
      notifyOnOrder: true,
      notifyOnMessage: true,
      lastTestedAt: null,
      lastTestStatus: null,
      lastTestMessage: null,
      updatedAt: null,
    },
    smtpLogs: [],
    siteAnalytics: createEmptyAnalyticsState(),
    seq: {
      category: 10,
      product: 24,
      variant: nextVariantId,
      image: nextImageId,
      order: 2,
      orderItem: 2,
      history: 9,
      payment: 2,
      staff: 2,
      assignment: 2,
      review: 3,
      banner: banners.length,
      notification: 1,
      coupon: 3,
      zone: 3,
      address: 0,
      returnReq: 0,
      subscriber: 1,
      customerMessage: 0,
      apiKey: 0,
      webhook: 0,
      webhookLog: 0,
      smtpLog: 0,
    },
  };
}

const DATA_DIR = path.join(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'styleora-store.json');

interface SerializedStoreDatabase extends Omit<StoreDatabase, 'wishlists' | 'carts' | 'localCredentials'> {
  wishlists: Array<[string, number[]]>;
  carts: Array<[string, Array<{ productId: number; variantId: number; quantity: number }>]>;
  localCredentials: Array<[string, LocalAuthRecord]>;
}

function hydrateFromDisk(): StoreDatabase | null {
  try {
    if (!fs.existsSync(DATA_FILE)) return null;
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    if (!raw.trim()) return null;
    const parsed = JSON.parse(raw) as Partial<SerializedStoreDatabase>;
    const seed = buildInitialSeed();
    const migratedBanners = Array.isArray(parsed.banners)
      ? parsed.banners.map((b) => {
          if (b.placement !== 'hero') return b;
          if (b.imageUrl === '/images/fashion_women_atelier.jpg') {
            return { ...b, imageUrl: '/images/hero_cartoon_women.jpg' };
          }
          if (
            b.imageUrl === '/images/fashion_panjabi_festive.jpg' ||
            b.imageUrl === '/images/hero_men_panjabi.jpg' ||
            b.imageUrl === '/images/hero_cartoon_panjabi.jpg'
          ) {
            return { ...b, imageUrl: '/images/hero_panjabi_editorial.jpg' };
          }
          if (
            b.imageUrl === '/images/fashion_men_tailored.jpg' ||
            b.imageUrl === '/images/hero_men_streetwear.jpg'
          ) {
            return { ...b, imageUrl: '/images/hero_cartoon_streetwear.jpg' };
          }
          return b;
        })
      : seed.banners;
    const legacyProductImgs = new Set([
      '/images/fashion_panjabi_festive.jpg',
      '/images/fashion_men_tailored.jpg',
      '/images/fashion_women_atelier.jpg',
      '/images/fashion_outerwear_denim.jpg',
      '/images/fashion_kids_collection.jpg',
      '/images/hero_fashion_campaign.jpg',
    ]);
    const seedCategoryBySlug = new Map(seed.categories.map((c) => [c.slug, c]));
    const migratedCategories = Array.isArray(parsed.categories)
      ? parsed.categories.map((c) => {
          const seedCat = seedCategoryBySlug.get(c.slug);
          if (seedCat && (!c.imageUrl || legacyProductImgs.has(c.imageUrl))) {
            return { ...c, imageUrl: seedCat.imageUrl };
          }
          return c;
        })
      : seed.categories;
    const seedProductBySlug = new Map(seed.products.map((p) => [p.slug, p]));
    const migratedProducts = Array.isArray(parsed.products)
      ? parsed.products.map((p) => {
          const seedProd = seedProductBySlug.get(p.slug);
          if (seedProd && (!p.mainImageUrl || legacyProductImgs.has(p.mainImageUrl))) {
            return {
              ...p,
              mainImageUrl: seedProd.mainImageUrl,
              galleryImages: seedProd.galleryImages.map((g, idx) => ({
                ...g,
                id: p.galleryImages?.[idx]?.id ?? g.id,
                productId: p.id,
              })),
            };
          }
          return p;
        })
      : seed.products;
    return {
      ...seed,
      ...parsed,
      categories: migratedCategories,
      products: migratedProducts,
      banners: migratedBanners,
      settings: { ...seed.settings, ...(parsed.settings || {}) },
      wishlists: new Map(Array.isArray(parsed.wishlists) ? parsed.wishlists : []),
      carts: new Map(Array.isArray(parsed.carts) ? parsed.carts : []),
      localCredentials: new Map(
        Array.isArray(parsed.localCredentials) ? parsed.localCredentials : []
      ),
      apiKeys: Array.isArray(parsed.apiKeys) ? parsed.apiKeys : seed.apiKeys,
      webhooks: Array.isArray(parsed.webhooks) ? parsed.webhooks : seed.webhooks,
      webhookLogs: Array.isArray(parsed.webhookLogs) ? parsed.webhookLogs : seed.webhookLogs,
      courierIntegrations: Array.isArray(parsed.courierIntegrations)
        ? parsed.courierIntegrations
        : seed.courierIntegrations,
      smtpConfig: parsed.smtpConfig
        ? { ...seed.smtpConfig, ...parsed.smtpConfig }
        : seed.smtpConfig,
      smtpLogs: Array.isArray(parsed.smtpLogs) ? parsed.smtpLogs : seed.smtpLogs,
      siteAnalytics:
        parsed.siteAnalytics && typeof parsed.siteAnalytics === 'object' && parsed.siteAnalytics.daily
          ? {
              totalPageViews: Number(parsed.siteAnalytics.totalPageViews) || 0,
              totalProductViews: Number(parsed.siteAnalytics.totalProductViews) || 0,
              daily: parsed.siteAnalytics.daily,
              updatedAt: parsed.siteAnalytics.updatedAt || null,
            }
          : seed.siteAnalytics,
      seq: { ...seed.seq, ...(parsed.seq || {}) },
    };
  } catch (err) {
    console.warn('Could not load persisted store file, using seed:', err);
    return null;
  }
}

export function persistStoreDb(): void {
  try {
    const db = globalThis.__styleoraStoreDb;
    if (!db) return;
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const serialized: SerializedStoreDatabase = {
      ...db,
      wishlists: Array.from(db.wishlists.entries()),
      carts: Array.from(db.carts.entries()),
      localCredentials: Array.from(db.localCredentials.entries()),
    };
    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(serialized), 'utf8');
    fs.renameSync(tmpFile, DATA_FILE);
  } catch (err) {
    console.warn('Disk persistence skipped:', err instanceof Error ? err.message : err);
  }
}

export function getStoreStorageStats(): {
  driver: 'disk-json';
  filePath: string;
  exists: boolean;
  sizeBytes: number;
  updatedAt: string | null;
  counts: {
    products: number;
    orders: number;
    customers: number;
    apiKeys: number;
    webhooks: number;
  };
} {
  const db = globalThis.__styleoraStoreDb;
  const counts = {
    products: db?.products?.length ?? 0,
    orders: db?.orders?.length ?? 0,
    customers: db?.profiles?.filter((p) => p.role === 'customer').length ?? 0,
    apiKeys: db?.apiKeys?.filter((k) => k.isActive).length ?? 0,
    webhooks: db?.webhooks?.filter((w) => w.isActive).length ?? 0,
  };
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return {
        driver: 'disk-json',
        filePath: '.data/styleora-store.json',
        exists: false,
        sizeBytes: 0,
        updatedAt: null,
        counts,
      };
    }
    const stat = fs.statSync(DATA_FILE);
    return {
      driver: 'disk-json',
      filePath: '.data/styleora-store.json',
      exists: true,
      sizeBytes: stat.size,
      updatedAt: stat.mtime.toISOString(),
      counts,
    };
  } catch {
    return {
      driver: 'disk-json',
      filePath: '.data/styleora-store.json',
      exists: false,
      sizeBytes: 0,
      updatedAt: null,
      counts,
    };
  }
}

export function getStoreDb(): StoreDatabase {
  if (!globalThis.__styleoraStoreDb) {
    const loaded = hydrateFromDisk();
    globalThis.__styleoraStoreDb = loaded || buildInitialSeed();
    if (!loaded) {
      persistStoreDb();
    }
  }
  return globalThis.__styleoraStoreDb;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function filterProducts(
  all: Product[],
  opts: {
    collection?: string;
    category?: string;
    audience?: string;
    size?: string;
    color?: string;
    q?: string;
    minPrice?: number;
    maxPrice?: number;
    onlyDiscounted?: boolean;
    sort?: string;
    includeUnpublished?: boolean;
  }
): Product[] {
  let list = all.filter((p) => (opts.includeUnpublished ? true : p.isPublished));

  if (opts.collection) {
    const c = opts.collection.toLowerCase();
    if (c === 'new-arrivals') list = list.filter((p) => p.isNewArrival);
    else if (c === 'best-sellers') list = list.filter((p) => p.isBestSeller);
    else if (c === 'trending') list = list.filter((p) => p.isTrending);
    else if (c === 'offers' || c === 'discounts') list = list.filter((p) => p.discountPercentage > 0);
    else if (['men', 'women', 'kids', 'boys', 'girls'].includes(c)) {
      list = list.filter((p) => p.audience === c || p.gender === c || (c === 'kids' && (p.audience === 'boys' || p.audience === 'girls')));
    } else {
      list = list.filter((p) => p.categorySlug === c || p.tags.some((t) => slugify(t) === c));
    }
  }

  if (opts.category && opts.category !== 'all') {
    const cat = opts.category.toLowerCase();
    list = list.filter((p) => p.categorySlug === cat || p.categoryName.toLowerCase() === cat);
  }

  if (opts.audience && opts.audience !== 'all') {
    const aud = opts.audience.toLowerCase();
    list = list.filter((p) => p.audience === aud || p.gender === aud);
  }

  if (opts.size && opts.size !== 'all') {
    const sz = opts.size.toUpperCase();
    list = list.filter((p) => p.variants.some((v) => v.isActive && v.size.toUpperCase() === sz && v.stockQuantity > 0));
  }

  if (opts.color && opts.color !== 'all') {
    const col = opts.color.toLowerCase();
    list = list.filter((p) => p.variants.some((v) => v.isActive && v.color.toLowerCase() === col && v.stockQuantity > 0));
  }

  if (opts.onlyDiscounted) {
    list = list.filter((p) => p.discountPercentage > 0);
  }

  if (typeof opts.minPrice === 'number' && Number.isFinite(opts.minPrice)) {
    list = list.filter((p) => (p.discountedPrice ?? p.originalPrice) >= opts.minPrice!);
  }
  if (typeof opts.maxPrice === 'number' && Number.isFinite(opts.maxPrice) && opts.maxPrice > 0) {
    list = list.filter((p) => (p.discountedPrice ?? p.originalPrice) <= opts.maxPrice!);
  }

  const hasQuery = Boolean(opts.q && opts.q.trim());
  if (hasQuery && opts.q) {
    list = searchAndRankProducts(list, opts.q);
  }

  const effectiveSort = opts.sort || (hasQuery ? 'relevance' : 'bestseller');

  switch (effectiveSort) {
    case 'relevance':
      break;
    case 'price_asc':
      list.sort((a, b) => (a.discountedPrice ?? a.originalPrice) - (b.discountedPrice ?? b.originalPrice));
      break;
    case 'price_desc':
      list.sort((a, b) => (b.discountedPrice ?? b.originalPrice) - (a.discountedPrice ?? a.originalPrice));
      break;
    case 'newest':
      list.sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival) || b.id - a.id);
      break;
    case 'rating':
      list.sort((a, b) => b.ratingAvg - a.ratingAvg);
      break;
    case 'bestseller':
    default:
      list.sort((a, b) => b.soldCount - a.soldCount || Number(b.isFeatured) - Number(a.isFeatured));
      break;
  }

  return list;
}

export function resolveShippingZoneForDistrict(district: string): ShippingZone {
  const db = getStoreDb();
  const clean = district.trim().toLowerCase();
  const active = db.shippingZones.filter((z) => z.isActive);
  const direct = active.find((z) => z.districts.some((d) => d.toLowerCase() === clean));
  if (direct) return direct;
  if (clean === 'dhaka') {
    return active.find((z) => z.zoneType === 'inside_dhaka') || active[0];
  }
  return active.find((z) => z.zoneType === 'outside_dhaka') || active[active.length - 1];
}

export function validateAndComputeCoupon(params: {
  code: string;
  items: Array<{ product: Product; variant: ProductVariant; quantity: number }>;
  subtotalBdt: number;
  deliveryChargeBdt: number;
  userId: string | null;
  customerEmail: string;
}): {
  valid: boolean;
  coupon: Coupon | null;
  discountBdt: number;
  deliveryChargeAfterBdt: number;
  reason?: string;
} {
  const db = getStoreDb();
  const cleanCode = params.code.trim().toUpperCase();
  if (!cleanCode) {
    return {
      valid: false,
      coupon: null,
      discountBdt: 0,
      deliveryChargeAfterBdt: params.deliveryChargeBdt,
      reason: 'Enter a coupon code.',
    };
  }
  const coupon = db.coupons.find((c) => c.code.toUpperCase() === cleanCode);
  if (!coupon) {
    return {
      valid: false,
      coupon: null,
      discountBdt: 0,
      deliveryChargeAfterBdt: params.deliveryChargeBdt,
      reason: 'Coupon code not found.',
    };
  }
  if (!coupon.isActive) {
    return { valid: false, coupon, discountBdt: 0, deliveryChargeAfterBdt: params.deliveryChargeBdt, reason: 'Coupon is inactive.' };
  }
  const now = Date.now();
  if (coupon.startsAt && new Date(coupon.startsAt).getTime() > now) {
    return { valid: false, coupon, discountBdt: 0, deliveryChargeAfterBdt: params.deliveryChargeBdt, reason: 'Coupon promotion has not started yet.' };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < now) {
    return { valid: false, coupon, discountBdt: 0, deliveryChargeAfterBdt: params.deliveryChargeBdt, reason: 'Coupon has expired.' };
  }
  if (coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, coupon, discountBdt: 0, deliveryChargeAfterBdt: params.deliveryChargeBdt, reason: 'Coupon usage limit reached.' };
  }

  const emailLower = params.customerEmail.trim().toLowerCase();
  if (coupon.firstOrderOnly) {
    const hasPreviousOrder = db.orders.some(
      (o) =>
        o.status !== 'cancelled' &&
        ((params.userId && o.userId === params.userId) || (emailLower && o.customerEmail.toLowerCase() === emailLower))
    );
    if (hasPreviousOrder) {
      return {
        valid: false,
        coupon,
        discountBdt: 0,
        deliveryChargeAfterBdt: params.deliveryChargeBdt,
        reason: 'This coupon is valid only for first-time customers.',
      };
    }
  }

  if (coupon.perCustomerLimit > 0 && (params.userId || emailLower)) {
    const customerUses = db.couponUsages.filter(
      (u) =>
        u.couponId === coupon.id &&
        ((params.userId && u.userId === params.userId) || (emailLower && u.email.toLowerCase() === emailLower))
    ).length;
    if (customerUses >= coupon.perCustomerLimit) {
      return {
        valid: false,
        coupon,
        discountBdt: 0,
        deliveryChargeAfterBdt: params.deliveryChargeBdt,
        reason: 'You have reached the usage limit for this coupon.',
      };
    }
  }

  let eligibleSubtotal = params.subtotalBdt;
  if (coupon.productId) {
    eligibleSubtotal = params.items
      .filter((i) => i.product.id === coupon.productId)
      .reduce((s, i) => s + ((i.product.discountedPrice ?? i.product.originalPrice) + i.variant.priceAdjustment) * i.quantity, 0);
    if (eligibleSubtotal === 0) {
      return {
        valid: false,
        coupon,
        discountBdt: 0,
        deliveryChargeAfterBdt: params.deliveryChargeBdt,
        reason: 'Coupon applies only to a specific product not in your bag.',
      };
    }
  } else if (coupon.categoryId) {
    eligibleSubtotal = params.items
      .filter((i) => i.product.categoryId === coupon.categoryId)
      .reduce((s, i) => s + ((i.product.discountedPrice ?? i.product.originalPrice) + i.variant.priceAdjustment) * i.quantity, 0);
    if (eligibleSubtotal === 0) {
      return {
        valid: false,
        coupon,
        discountBdt: 0,
        deliveryChargeAfterBdt: params.deliveryChargeBdt,
        reason: 'Coupon applies to a different fashion category.',
      };
    }
  }

  if (params.subtotalBdt < coupon.minPurchaseBdt) {
    return {
      valid: false,
      coupon,
      discountBdt: 0,
      deliveryChargeAfterBdt: params.deliveryChargeBdt,
      reason: `Minimum order of ৳${coupon.minPurchaseBdt.toLocaleString('en-US')} required.`,
    };
  }

  if (coupon.discountType === 'free_shipping') {
    return {
      valid: true,
      coupon,
      discountBdt: 0,
      deliveryChargeAfterBdt: 0,
    };
  }

  let discountBdt = 0;
  if (coupon.discountType === 'fixed') {
    discountBdt = Math.min(eligibleSubtotal, Math.max(0, coupon.discountValue));
  } else {
    const raw = Math.round((eligibleSubtotal * coupon.discountValue) / 100);
    discountBdt = coupon.maxDiscountBdt > 0 ? Math.min(raw, coupon.maxDiscountBdt) : raw;
    discountBdt = Math.min(eligibleSubtotal, Math.max(0, discountBdt));
  }

  return {
    valid: true,
    coupon,
    discountBdt,
    deliveryChargeAfterBdt: params.deliveryChargeBdt,
  };
}

export function autoAssignDeliveryStaffForOrder(order: Order, assignedBy: string | null = null): DeliveryAssignment | null {
  const db = getStoreDb();
  const candidates = db.deliveryStaff
    .filter((s) => s.status === 'active' && s.isAvailable)
    .sort((a, b) => {
      const aZoneMatch = a.assignedZone.toLowerCase().includes(order.area.toLowerCase()) ||
        a.assignedZone.toLowerCase().includes(order.district.toLowerCase()) ? 0 : 1;
      const bZoneMatch = b.assignedZone.toLowerCase().includes(order.area.toLowerCase()) ||
        b.assignedZone.toLowerCase().includes(order.district.toLowerCase()) ? 0 : 1;
      if (aZoneMatch !== bZoneMatch) return aZoneMatch - bZoneMatch;
      return a.activeDeliveriesCount - b.activeDeliveriesCount || b.onTimeRate - a.onTimeRate;
    });

  const picked = candidates[0];
  if (!picked) return null;

  return assignDeliveryStaffToOrder(order.id, picked.id, 'auto', assignedBy);
}

export function assignDeliveryStaffToOrder(
  orderId: number,
  staffId: number,
  mode: 'auto' | 'manual',
  assignedBy: string | null = null
): DeliveryAssignment | null {
  const db = getStoreDb();
  const order = db.orders.find((o) => o.id === orderId);
  const staff = db.deliveryStaff.find((s) => s.id === staffId);
  if (!order || !staff) return null;

  const now = new Date().toISOString();
  if (order.deliveryAssignment && order.deliveryAssignment.staffId !== staff.id) {
    const prevStaff = db.deliveryStaff.find((s) => s.id === order.deliveryAssignment!.staffId);
    if (prevStaff) {
      prevStaff.activeDeliveriesCount = Math.max(0, prevStaff.activeDeliveriesCount - 1);
    }
  }

  const assignment: DeliveryAssignment = {
    id: order.deliveryAssignment?.id ?? ++db.seq.assignment,
    orderId: order.id,
    staffId: staff.id,
    staffName: staff.fullName,
    staffPhone: staff.phone,
    vehicleType: staff.vehicleType,
    assignmentMode: mode,
    status: 'assigned',
    courierProvider: 'STYLEORA Fleet',
    consignmentId: `STY-FL-${order.orderNumber.slice(-4)}`,
    proofNote: '',
    assignedAt: now,
    pickedUpAt: null,
    deliveredAt: null,
  };

  if (!order.deliveryAssignment || order.deliveryAssignment.staffId !== staff.id) {
    staff.activeDeliveriesCount += 1;
  }

  order.deliveryAssignment = assignment;
  order.updatedAt = now;
  order.history.push({
    id: ++db.seq.history,
    orderId: order.id,
    status: order.status,
    note: `Delivery assigned to ${staff.fullName} (${mode})`,
    changedBy: assignedBy,
    createdAt: now,
  });

  db.notifications.unshift({
    id: ++db.seq.notification,
    userId: staff.userId,
    targetRole: 'delivery_staff',
    title: `New Delivery Assignment: ${order.orderNumber}`,
    message: `Deliver to ${order.customerName} in ${order.area}, ${order.district}.`,
    type: 'delivery',
    relatedOrderId: order.id,
    isRead: false,
    createdAt: now,
  });

  return assignment;
}

export async function syncOrderToSupabaseIfConfigured(order: Order) {
  if (!isSupabaseAdminConfigured()) return;
  try {
    const supa = createAdminSupabaseClient();
    if (!supa) return;
    await supa.from('orders').upsert(
      {
        order_number: order.orderNumber,
        tracking_token: order.trackingToken,
        customer_name: order.customerName,
        customer_phone: order.customerPhone,
        customer_email: order.customerEmail,
        district: order.district,
        area: order.area,
        delivery_address: order.deliveryAddress,
        delivery_instructions: order.deliveryInstructions,
        shipping_zone_name: order.shippingZoneName,
        payment_method: order.paymentMethod,
        payment_status: order.paymentStatus,
        subtotal_bdt: order.subtotalBdt,
        discount_bdt: order.discountBdt,
        coupon_code: order.couponCode,
        delivery_charge_bdt: order.deliveryChargeBdt,
        total_bdt: order.totalBdt,
        status: order.status,
      },
      { onConflict: 'order_number' }
    );
  } catch (err) {
    console.warn('Supabase order sync skipped:', err instanceof Error ? err.message : err);
  }
}

export async function syncProductToSupabaseIfConfigured(product: Product) {
  if (!isSupabaseAdminConfigured()) return;
  try {
    const supa = createAdminSupabaseClient();
    if (!supa) return;
    const { data: upserted } = await supa
      .from('products')
      .upsert(
        {
          sku: product.sku,
          name: product.name,
          name_bn: product.nameBn,
          slug: product.slug,
          short_description: product.shortDescription,
          description: product.description,
          main_image_url: product.mainImageUrl,
          category_id: product.categoryId,
          subcategory: product.subcategory,
          audience: product.audience,
          gender: product.gender,
          original_price: product.originalPrice,
          discounted_price: product.discountedPrice,
          material: product.material,
          brand: product.brand,
          tags: product.tags,
          is_featured: product.isFeatured,
          is_new_arrival: product.isNewArrival,
          is_best_seller: product.isBestSeller,
          is_trending: product.isTrending,
          is_published: product.isPublished,
          seo_title: product.seoTitle,
          seo_description: product.seoDescription,
        },
        { onConflict: 'sku' }
      )
      .select('id')
      .single();

    if (upserted?.id && product.variants.length > 0) {
      await supa.from('product_variants').upsert(
        product.variants.map((v) => ({
          product_id: upserted.id,
          sku: v.sku,
          size: v.size,
          color: v.color,
          color_hex: v.colorHex,
          price_adjustment: v.priceAdjustment,
          stock_quantity: v.stockQuantity,
          is_active: v.isActive,
        })),
        { onConflict: 'sku' }
      );
    }
  } catch (err) {
    console.warn('Supabase product sync skipped:', err instanceof Error ? err.message : err);
  }
}

export async function deleteProductFromSupabaseIfConfigured(sku: string) {
  if (!isSupabaseAdminConfigured()) return;
  try {
    const supa = createAdminSupabaseClient();
    if (!supa) return;
    await supa.from('products').delete().eq('sku', sku);
  } catch (err) {
    console.warn('Supabase product delete skipped:', err instanceof Error ? err.message : err);
  }
}

export async function syncNewsletterToSupabaseIfConfigured(email: string) {
  if (!isSupabaseAdminConfigured()) return;
  try {
    const supa = createAdminSupabaseClient();
    if (!supa) return;
    await supa
      .from('newsletter_subscribers')
      .upsert({ email, status: 'subscribed' }, { onConflict: 'email' });
  } catch (err) {
    console.warn('Supabase newsletter sync skipped:', err instanceof Error ? err.message : err);
  }
}

export function generateOrderNumber(): string {
  const rand = crypto.randomInt(10000, 99999);
  return `STY-BD-${rand}`;
}

export function updateOrderStatusInternal(params: {
  orderId: number;
  status: OrderStatus;
  note?: string;
  actorId?: string | null;
  paymentStatus?: PaymentStatus;
}): Order | null {
  const db = getStoreDb();
  const order = db.orders.find((o) => o.id === params.orderId);
  if (!order) return null;

  const now = new Date().toISOString();
  order.status = params.status;
  if (params.paymentStatus) {
    order.paymentStatus = params.paymentStatus;
    if (order.payment && params.paymentStatus === 'paid') {
      order.payment.status = 'verified';
      order.payment.verifiedAt = now;
    } else if (order.payment && params.paymentStatus === 'refunded') {
      order.payment.status = 'refunded';
    }
  }
  order.updatedAt = now;
  order.history.push({
    id: ++db.seq.history,
    orderId: order.id,
    status: params.status,
    note: params.note || `Status updated to ${params.status.replace(/_/g, ' ')}`,
    changedBy: params.actorId ?? null,
    createdAt: now,
  });

  if (order.deliveryAssignment) {
    if (params.status === 'shipped') {
      order.deliveryAssignment.status = 'picked_up';
      order.deliveryAssignment.pickedUpAt = now;
    } else if (params.status === 'out_for_delivery') {
      order.deliveryAssignment.status = 'out_for_delivery';
    } else if (params.status === 'delivered') {
      if (order.deliveryAssignment.status !== 'delivered') {
        const staff = db.deliveryStaff.find((s) => s.id === order.deliveryAssignment!.staffId);
        if (staff) {
          staff.activeDeliveriesCount = Math.max(0, staff.activeDeliveriesCount - 1);
          staff.totalDeliveries += 1;
        }
      }
      order.deliveryAssignment.status = 'delivered';
      order.deliveryAssignment.deliveredAt = now;
      if (order.paymentMethod === 'cod') {
        order.paymentStatus = 'paid';
        if (order.payment) {
          order.payment.status = 'verified';
          order.payment.verifiedAt = now;
        }
      }
    }
  }

  if (order.userId) {
    db.notifications.unshift({
      id: ++db.seq.notification,
      userId: order.userId,
      targetRole: 'customer',
      title: `Order ${order.orderNumber} — ${params.status.replace(/_/g, ' ')}`,
      message: params.note || `Your order status is now ${params.status.replace(/_/g, ' ')}.`,
      type: 'order',
      relatedOrderId: order.id,
      isRead: false,
      createdAt: now,
    });
  }

  return order;
}
