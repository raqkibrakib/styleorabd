import { NextRequest, NextResponse } from 'next/server';
import { filterProducts, getStoreDb } from '@/lib/server/store';
import { verifyExternalApiKey } from '@/lib/server/integrations';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const hasKeyHeader = Boolean(req.headers.get('x-api-key') || req.headers.get('authorization'));
  if (hasKeyHeader) {
    const authCheck = verifyExternalApiKey(req, 'read:catalog');
    if (!authCheck.authorized) {
      return NextResponse.json({ error: authCheck.error }, { status: 401 });
    }
  }

  const db = getStoreDb();
  const limit = Math.max(1, Math.min(100, Number(sp.get('limit') || 24)));
  const filtered = filterProducts(db.products, {
    category: sp.get('category') || undefined,
    q: sp.get('search') || sp.get('q') || undefined,
    audience: sp.get('audience') || undefined,
    onlyDiscounted: sp.get('discounted') === 'true',
  }).slice(0, limit);

  return NextResponse.json({
    apiVersion: 'v1',
    store: db.settings.brandName,
    currency: 'BDT',
    count: filtered.length,
    products: filtered.map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      nameBn: p.nameBn,
      slug: p.slug,
      category: p.categorySlug,
      audience: p.audience,
      priceBdt: p.discountedPrice ?? p.originalPrice,
      originalPriceBdt: p.originalPrice,
      discountPercentage: p.discountPercentage,
      imageUrl: p.mainImageUrl,
      inStock: p.variants.some((v) => v.isActive && v.stockQuantity > 0),
      variants: p.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        size: v.size,
        color: v.color,
        stockQuantity: v.stockQuantity,
      })),
    })),
  });
}
