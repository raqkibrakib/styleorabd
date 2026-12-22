import { NextResponse } from 'next/server';
import { getStoreDb } from '@/lib/server/store';
import { getPaymentGatewayCapabilities } from '@/lib/server/payments';
import { isAdminBootstrapAvailable } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = getStoreDb();
  return NextResponse.json({
    settings: db.settings,
    categories: db.categories.filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
    banners: db.banners.filter((b) => b.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
    coupons: db.coupons
      .filter((c) => c.isActive)
      .map((c) => ({
        id: c.id,
        code: c.code,
        title: c.title,
        titleBn: c.titleBn,
        discountType: c.discountType,
        discountValue: c.discountValue,
        minPurchaseBdt: c.minPurchaseBdt,
        maxDiscountBdt: c.maxDiscountBdt,
        expiresAt: c.expiresAt ?? null,
      })),
    shippingZones: db.shippingZones.filter((z) => z.isActive),
    paymentGateways: getPaymentGatewayCapabilities(),
    featuredReviews: db.reviews.filter((r) => r.isApproved).slice(0, 6),
    adminBootstrapAvailable: isAdminBootstrapAvailable(),
  });
}
