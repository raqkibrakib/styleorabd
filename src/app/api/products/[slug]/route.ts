import { NextRequest, NextResponse } from 'next/server';
import { getStoreDb, persistStoreDb } from '@/lib/server/store';
import { getAuthenticatedUser, hasRole } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const db = getStoreDb();
  const product = db.products.find(
    (p) => p.slug === slug || String(p.id) === slug
  );

  if (!product) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  if (!product.isPublished) {
    const user = await getAuthenticatedUser(req);
    if (!hasRole(user, ['super_admin', 'admin'])) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }
  }

  const reviews = db.reviews
    .filter((r) => r.productId === product.id && r.isApproved)
    .sort((a, b) => b.id - a.id);

  const related = db.products
    .filter(
      (p) =>
        p.isPublished &&
        p.id !== product.id &&
        (p.categoryId === product.categoryId || p.audience === product.audience)
    )
    .slice(0, 4);

  return NextResponse.json({ product, reviews, related });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin'])) {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }

  const { slug } = await context.params;
  const db = getStoreDb();
  const product = db.products.find((p) => p.slug === slug || String(p.id) === slug);
  if (!product) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (typeof body.name === 'string' && body.name.trim()) product.name = body.name.trim();
  if (typeof body.nameBn === 'string') product.nameBn = body.nameBn.trim();
  if (typeof body.shortDescription === 'string') product.shortDescription = body.shortDescription.trim();
  if (typeof body.description === 'string') product.description = body.description.trim();
  if (typeof body.mainImageUrl === 'string' && body.mainImageUrl.trim()) {
    product.mainImageUrl = body.mainImageUrl.trim();
    if (product.galleryImages[0]) {
      product.galleryImages[0].imageUrl = product.mainImageUrl;
    } else {
      product.galleryImages.push({
        id: ++db.seq.image,
        productId: product.id,
        imageUrl: product.mainImageUrl,
        altText: product.name,
        sortOrder: 0,
      });
    }
  }
  if (typeof body.originalPrice === 'number' && body.originalPrice > 0) {
    product.originalPrice = Math.round(body.originalPrice);
  }
  if (body.discountedPrice === null) {
    product.discountedPrice = null;
  } else if (typeof body.discountedPrice === 'number' && body.discountedPrice > 0) {
    product.discountedPrice =
      body.discountedPrice < product.originalPrice ? Math.round(body.discountedPrice) : null;
  }
  product.discountPercentage =
    product.discountedPrice !== null && product.discountedPrice < product.originalPrice
      ? Math.round(((product.originalPrice - product.discountedPrice) / product.originalPrice) * 100)
      : 0;

  if (typeof body.categoryId === 'number') {
    const cat = db.categories.find((c) => c.id === body.categoryId);
    if (cat) {
      product.categoryId = cat.id;
      product.categoryName = cat.name;
      product.categorySlug = cat.slug;
    }
  }
  if (typeof body.material === 'string') product.material = body.material.trim();
  if (typeof body.brand === 'string') product.brand = body.brand.trim();
  if (typeof body.isFeatured === 'boolean') product.isFeatured = body.isFeatured;
  if (typeof body.isNewArrival === 'boolean') product.isNewArrival = body.isNewArrival;
  if (typeof body.isBestSeller === 'boolean') product.isBestSeller = body.isBestSeller;
  if (typeof body.isTrending === 'boolean') product.isTrending = body.isTrending;
  if (typeof body.isPublished === 'boolean') product.isPublished = body.isPublished;

  if (Array.isArray(body.variants)) {
    for (const patchVar of body.variants) {
      if (typeof patchVar === 'object' && patchVar !== null) {
        const pv = patchVar as Record<string, unknown>;
        const existing = product.variants.find((v) => v.id === Number(pv.id));
        if (existing) {
          if (typeof pv.stockQuantity === 'number' && pv.stockQuantity >= 0) {
            existing.stockQuantity = Math.floor(pv.stockQuantity);
          }
          if (typeof pv.isActive === 'boolean') existing.isActive = pv.isActive;
          if (typeof pv.sku === 'string' && pv.sku.trim()) existing.sku = pv.sku.trim().toUpperCase();
        } else if (typeof pv.size === 'string' && typeof pv.color === 'string') {
          product.variants.push({
            id: ++db.seq.variant,
            productId: product.id,
            sku:
              typeof pv.sku === 'string' && pv.sku.trim()
                ? pv.sku.trim().toUpperCase()
                : `${product.sku}-${pv.color.slice(0, 3).toUpperCase()}-${pv.size.toUpperCase()}`,
            size: pv.size.toUpperCase(),
            color: pv.color,
            colorHex: typeof pv.colorHex === 'string' ? pv.colorHex : '#141413',
            priceAdjustment: Number(pv.priceAdjustment || 0),
            stockQuantity: Math.max(0, Math.floor(Number(pv.stockQuantity || 0))),
            lowStockThreshold: 5,
            isActive: true,
          });
        }
      }
    }
  }

  persistStoreDb();
  return NextResponse.json({ product });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin'])) {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }

  const { slug } = await context.params;
  const db = getStoreDb();
  const idx = db.products.findIndex((p) => p.slug === slug || String(p.id) === slug);
  if (idx === -1) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  db.products.splice(idx, 1);
  persistStoreDb();
  return NextResponse.json({ deleted: true });
}
