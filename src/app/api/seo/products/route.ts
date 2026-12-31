import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser, hasRole } from '@/lib/server/auth';
import { getStoreDb, persistStoreDb } from '@/lib/server/store';
import { buildSmartProductSeo } from '@/lib/analytics';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin'])) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 403 });
  }

  const db = getStoreDb();
  const products = db.products.map((p) => ({
    id: p.id,
    name: p.name,
    nameBn: p.nameBn,
    slug: p.slug,
    categoryName: p.categoryName,
    material: p.material,
    mainImageUrl: p.mainImageUrl,
    originalPrice: p.originalPrice,
    discountedPrice: p.discountedPrice,
    isPublished: p.isPublished,
    seoTitle: p.seoTitle || '',
    seoDescription: p.seoDescription || '',
  }));

  return NextResponse.json({ products });
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin'])) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const db = getStoreDb();
  const action = String(body.action || 'update_one');

  if (action === 'auto_fill_missing') {
    let updatedCount = 0;
    for (const product of db.products) {
      const missingTitle = !product.seoTitle?.trim();
      const missingDesc = !product.seoDescription?.trim();
      if (!missingTitle && !missingDesc) continue;
      const smart = buildSmartProductSeo(product);
      if (missingTitle) product.seoTitle = smart.seoTitle;
      if (missingDesc) product.seoDescription = smart.seoDescription;
      updatedCount += 1;
    }
    if (updatedCount > 0) persistStoreDb();
    return NextResponse.json({ ok: true, updatedCount });
  }

  if (action === 'update_one') {
    const productId = Number(body.productId);
    const product = db.products.find((p) => p.id === productId);
    if (!product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }
    const seoTitle =
      typeof body.seoTitle === 'string'
        ? body.seoTitle.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120)
        : product.seoTitle;
    const seoDescription =
      typeof body.seoDescription === 'string'
        ? body.seoDescription.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 320)
        : product.seoDescription;

    product.seoTitle = seoTitle;
    product.seoDescription = seoDescription;
    persistStoreDb();

    return NextResponse.json({
      ok: true,
      product: {
        id: product.id,
        seoTitle: product.seoTitle,
        seoDescription: product.seoDescription,
      },
    });
  }

  return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
}
