import { NextRequest, NextResponse } from 'next/server';
import {
  getStoreDb,
  resolveShippingZoneForDistrict,
  validateAndComputeCoupon,
} from '@/lib/server/store';
import { getAuthenticatedUser } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  let body: {
    code?: string;
    district?: string;
    customerEmail?: string;
    items?: Array<{ productId: number; variantId: number; quantity: number }>;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const db = getStoreDb();
  const user = await getAuthenticatedUser(req);
  const resolvedItems: Array<{
    product: (typeof db.products)[number];
    variant: (typeof db.products)[number]['variants'][number];
    quantity: number;
  }> = [];

  for (const row of body.items || []) {
    const product = db.products.find((p) => p.id === Number(row.productId) && p.isPublished);
    const variant = product?.variants.find((v) => v.id === Number(row.variantId) && v.isActive);
    if (product && variant) {
      resolvedItems.push({
        product,
        variant,
        quantity: Math.max(1, Math.floor(Number(row.quantity || 1))),
      });
    }
  }

  const subtotalBdt = resolvedItems.reduce((sum, row) => {
    const unit = (row.product.discountedPrice ?? row.product.originalPrice) + row.variant.priceAdjustment;
    return sum + unit * row.quantity;
  }, 0);

  const zone = resolveShippingZoneForDistrict(body.district || 'Dhaka');
  const baseDelivery =
    zone.freeShippingMinBdt > 0 && subtotalBdt >= zone.freeShippingMinBdt ? 0 : zone.chargeBdt;

  const evalRes = validateAndComputeCoupon({
    code: body.code || '',
    items: resolvedItems,
    subtotalBdt,
    deliveryChargeBdt: baseDelivery,
    userId: user?.id || null,
    customerEmail: body.customerEmail || user?.email || '',
  });

  if (!evalRes.valid) {
    return NextResponse.json(
      { valid: false, error: evalRes.reason || 'Coupon cannot be applied.' },
      { status: 400 }
    );
  }

  return NextResponse.json({
    valid: true,
    code: evalRes.coupon?.code,
    title: evalRes.coupon?.title,
    discountBdt: evalRes.discountBdt,
    deliveryChargeBdt: evalRes.deliveryChargeAfterBdt,
  });
}
