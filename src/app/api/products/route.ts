import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  filterProducts,
  getStoreDb,
  persistStoreDb,
  slugify,
  syncProductToSupabaseIfConfigured,
} from '@/lib/server/store';
import { getAuthenticatedUser, hasRole } from '@/lib/server/auth';
import { STANDARD_COLORS } from '@/lib/bangladesh';
import type { AudienceType, Product, ProductVariant } from '@/types/fashion';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const db = getStoreDb();
  const sp = req.nextUrl.searchParams;
  const includeUnpublished = sp.get('includeUnpublished') === 'true';

  let allowUnpublished = false;
  if (includeUnpublished) {
    const user = await getAuthenticatedUser(req);
    allowUnpublished = hasRole(user, ['super_admin', 'admin']);
  }

  const minPrice = sp.get('minPrice') ? Number(sp.get('minPrice')) : undefined;
  const maxPrice = sp.get('maxPrice') ? Number(sp.get('maxPrice')) : undefined;

  const products = filterProducts(db.products, {
    collection: sp.get('collection') || undefined,
    category: sp.get('category') || undefined,
    audience: sp.get('audience') || undefined,
    size: sp.get('size') || undefined,
    color: sp.get('color') || undefined,
    q: sp.get('q') || undefined,
    minPrice,
    maxPrice,
    onlyDiscounted: sp.get('discounted') === 'true',
    sort: sp.get('sort') || (sp.get('q') ? 'relevance' : 'bestseller'),
    includeUnpublished: allowUnpublished,
  });

  return NextResponse.json({
    products,
    total: products.length,
  });
}

const createProductSchema = z.object({
  name: z.string().min(2).max(160),
  nameBn: z.string().optional().default(''),
  sku: z.string().min(2).max(60),
  slug: z.string().optional(),
  shortDescription: z.string().min(4).max(400),
  description: z.string().min(4).max(4000),
  mainImageUrl: z.string().min(1),
  galleryUrls: z.array(z.string()).optional().default([]),
  categoryId: z.number().int().positive(),
  subcategory: z.string().optional().default(''),
  audience: z.enum(['men', 'women', 'kids', 'boys', 'girls', 'unisex']),
  gender: z.enum(['men', 'women', 'boys', 'girls', 'unisex']),
  originalPrice: z.number().positive(),
  discountedPrice: z.number().positive().nullable().optional().default(null),
  material: z.string().optional().default('100% Cotton'),
  brand: z.string().optional().default('STYLEORA'),
  tags: z.array(z.string()).optional().default([]),
  isFeatured: z.boolean().optional().default(false),
  isNewArrival: z.boolean().optional().default(true),
  isBestSeller: z.boolean().optional().default(false),
  isTrending: z.boolean().optional().default(false),
  isPublished: z.boolean().optional().default(true),
  seoTitle: z.string().optional().default(''),
  seoDescription: z.string().optional().default(''),
  variants: z
    .array(
      z.object({
        sku: z.string().min(1),
        size: z.string().min(1),
        color: z.string().min(1),
        colorHex: z.string().optional(),
        priceAdjustment: z.number().optional().default(0),
        stockQuantity: z.number().int().min(0),
        lowStockThreshold: z.number().int().min(0).optional().default(5),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin'])) {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid product payload.' }, { status: 400 });
  }

  const db = getStoreDb();
  const data = parsed.data;
  const cat = db.categories.find((c) => c.id === data.categoryId) || db.categories[0];

  const baseSlug = slugify(data.slug || data.name);
  let finalSlug = baseSlug || `product-${Date.now()}`;
  if (db.products.some((p) => p.slug === finalSlug)) {
    finalSlug = `${finalSlug}-${++db.seq.product}`;
  } else {
    ++db.seq.product;
  }

  const productId = db.seq.product;
  const discountedPrice =
    data.discountedPrice !== null && data.discountedPrice < data.originalPrice
      ? Math.round(data.discountedPrice)
      : null;
  const discountPercentage =
    discountedPrice !== null
      ? Math.round(((data.originalPrice - discountedPrice) / data.originalPrice) * 100)
      : 0;

  const variants: ProductVariant[] = data.variants.map((v) => {
    const colorMatch = STANDARD_COLORS.find((c) => c.name.toLowerCase() === v.color.toLowerCase());
    return {
      id: ++db.seq.variant,
      productId,
      sku: v.sku.trim().toUpperCase(),
      size: v.size.trim().toUpperCase(),
      color: v.color.trim(),
      colorHex: v.colorHex || colorMatch?.hex || '#141413',
      priceAdjustment: v.priceAdjustment || 0,
      stockQuantity: v.stockQuantity,
      lowStockThreshold: v.lowStockThreshold ?? 5,
      isActive: true,
    };
  });

  const allUrls = [data.mainImageUrl, ...data.galleryUrls.filter((u) => u && u !== data.mainImageUrl)];
  const now = new Date().toISOString();

  const product: Product = {
    id: productId,
    sku: data.sku.trim().toUpperCase(),
    name: data.name.trim(),
    nameBn: data.nameBn.trim() || data.name.trim(),
    slug: finalSlug,
    shortDescription: data.shortDescription.trim(),
    description: data.description.trim(),
    mainImageUrl: data.mainImageUrl.trim(),
    galleryImages: allUrls.map((url, idx) => ({
      id: ++db.seq.image,
      productId,
      imageUrl: url,
      altText: `${data.name.trim()} view ${idx + 1}`,
      sortOrder: idx,
    })),
    categoryId: cat.id,
    categoryName: cat.name,
    categorySlug: cat.slug,
    subcategory: data.subcategory.trim() || cat.name,
    audience: data.audience as AudienceType,
    gender: data.gender,
    originalPrice: Math.round(data.originalPrice),
    discountedPrice,
    discountPercentage,
    material: data.material.trim(),
    brand: data.brand.trim(),
    tags: data.tags,
    isFeatured: data.isFeatured,
    isNewArrival: data.isNewArrival,
    isBestSeller: data.isBestSeller,
    isTrending: data.isTrending,
    isPublished: data.isPublished,
    seoTitle: data.seoTitle || `${data.name.trim()} | STYLEORA Bangladesh`,
    seoDescription: data.seoDescription || data.shortDescription.trim(),
    ratingAvg: 5,
    reviewCount: 0,
    soldCount: 0,
    variants,
    createdAt: now,
  };

  db.products.unshift(product);
  await syncProductToSupabaseIfConfigured(product);
  persistStoreDb();
  return NextResponse.json({ product }, { status: 201 });
}
