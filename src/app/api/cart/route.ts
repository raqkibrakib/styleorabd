import { NextRequest, NextResponse } from 'next/server';
import { getStoreDb } from '@/lib/server/store';
import { getAuthenticatedUser } from '@/lib/server/auth';
import type { CartItem } from '@/types/fashion';

export const dynamic = 'force-dynamic';

function buildHydratedCart(
  rawItems: Array<{ productId: number; variantId: number; quantity: number }>
): CartItem[] {
  const db = getStoreDb();
  const out: CartItem[] = [];
  for (const row of rawItems) {
    const product = db.products.find((p) => p.id === row.productId && p.isPublished);
    if (!product) continue;
    const variant = product.variants.find((v) => v.id === row.variantId && v.isActive);
    if (!variant || variant.stockQuantity <= 0) continue;
    const basePrice = product.discountedPrice ?? product.originalPrice;
    const qty = Math.min(Math.max(1, Math.floor(row.quantity)), variant.stockQuantity);
    out.push({
      id: `${product.id}-${variant.id}`,
      productId: product.id,
      variantId: variant.id,
      productName: product.name,
      productNameBn: product.nameBn,
      productSlug: product.slug,
      imageUrl: product.mainImageUrl,
      sku: variant.sku,
      size: variant.size,
      color: variant.color,
      colorHex: variant.colorHex,
      unitPrice: Math.round(basePrice + variant.priceAdjustment),
      originalPrice: Math.round(product.originalPrice + variant.priceAdjustment),
      quantity: qty,
      maxStock: variant.stockQuantity,
    });
  }
  return out;
}

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ items: [] });
  }
  const db = getStoreDb();
  const raw = db.carts.get(user.id) || [];
  return NextResponse.json({ items: buildHydratedCart(raw) });
}

export async function POST(req: NextRequest) {
  let body: { items?: Array<{ productId: number; variantId: number; quantity: number }> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const normalized = Array.isArray(body.items)
    ? body.items
        .map((i) => ({
          productId: Number(i.productId),
          variantId: Number(i.variantId),
          quantity: Math.max(1, Math.floor(Number(i.quantity || 1))),
        }))
        .filter((i) => Number.isFinite(i.productId) && Number.isFinite(i.variantId))
    : [];

  const hydrated = buildHydratedCart(normalized);
  const user = await getAuthenticatedUser(req);
  if (user) {
    const db = getStoreDb();
    db.carts.set(
      user.id,
      hydrated.map((h) => ({ productId: h.productId, variantId: h.variantId, quantity: h.quantity }))
    );
  }

  return NextResponse.json({ items: hydrated });
}

export async function DELETE(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (user) {
    const db = getStoreDb();
    db.carts.delete(user.id);
  }
  return NextResponse.json({ items: [] });
}
