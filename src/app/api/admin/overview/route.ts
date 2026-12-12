import { NextRequest, NextResponse } from 'next/server';
import { getStoreDb } from '@/lib/server/store';
import { getAuthenticatedUser, hasRole } from '@/lib/server/auth';
import { getPaymentGatewayCapabilities } from '@/lib/server/payments';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin', 'delivery_manager'])) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 403 });
  }

  const db = getStoreDb();

  const totalRevenueBdt = db.orders
    .filter((o) => !['cancelled', 'refunded'].includes(o.status))
    .reduce((sum, o) => sum + o.totalBdt, 0);

  const pendingOrdersCount = db.orders.filter((o) =>
    ['pending', 'confirmed', 'processing', 'packed', 'ready_for_shipment'].includes(o.status)
  ).length;

  const lowStockVariants = db.products.flatMap((p) =>
    p.variants
      .filter((v) => v.isActive && v.stockQuantity <= v.lowStockThreshold)
      .map((v) => ({
        productId: p.id,
        productName: p.name,
        slug: p.slug,
        variantId: v.id,
        sku: v.sku,
        size: v.size,
        color: v.color,
        stockQuantity: v.stockQuantity,
        lowStockThreshold: v.lowStockThreshold,
      }))
  );

  // Order status breakdown for charts
  const statusMap = new Map<string, number>();
  for (const o of db.orders) {
    statusMap.set(o.status, (statusMap.get(o.status) || 0) + 1);
  }

  const categoryRevenue = db.categories.map((cat) => {
    const rev = db.products
      .filter((p) => p.categoryId === cat.id)
      .reduce((sum, p) => sum + (p.discountedPrice ?? p.originalPrice) * Math.max(1, p.soldCount), 0);
    return { name: cat.name, revenue: rev };
  });

  const topSellingProducts = [...db.products]
    .sort((a, b) => b.soldCount - a.soldCount)
    .slice(0, 6)
    .map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      categoryName: p.categoryName,
      mainImageUrl: p.mainImageUrl,
      soldCount: p.soldCount,
      revenueBdt: (p.discountedPrice ?? p.originalPrice) * p.soldCount,
      totalStock: p.variants.reduce((s, v) => s + (v.isActive ? v.stockQuantity : 0), 0),
    }));

  const monthlySeries = [
    { month: 'Oct', revenue: 184500, orders: 62 },
    { month: 'Nov', revenue: 249800, orders: 84 },
    { month: 'Dec', revenue: 312400 + totalRevenueBdt, orders: 105 + db.orders.length },
  ];

  return NextResponse.json({
    kpis: {
      totalRevenueBdt,
      totalOrders: db.orders.length,
      pendingOrdersCount,
      totalProducts: db.products.length,
      totalCustomers: db.profiles.filter((p) => p.role === 'customer').length,
      lowStockCount: lowStockVariants.length,
    },
    monthlySeries,
    categoryRevenue,
    topSellingProducts,
    statusBreakdown: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })),
    lowStockVariants,
    orders: db.orders,
    products: db.products,
    categories: db.categories,
    coupons: db.coupons,
    shippingZones: db.shippingZones,
    banners: db.banners,
    reviews: db.reviews,
    deliveryStaff: db.deliveryStaff,
    returnRequests: db.returnRequests,
    newsletterSubscribers: db.newsletterSubscribers,
    customerMessages: db.customerMessages,
    profiles: db.profiles,
    settings: db.settings,
    paymentGateways: getPaymentGatewayCapabilities(),
    notifications: db.notifications.filter((n) => n.targetRole === 'admin').slice(0, 25),
  });
}
