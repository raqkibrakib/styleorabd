import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  autoAssignDeliveryStaffForOrder,
  generateOrderNumber,
  getStoreDb,
  persistStoreDb,
  resolveShippingZoneForDistrict,
} from '@/lib/server/store';
import { dispatchWebhookEvent, verifyExternalApiKey } from '@/lib/server/integrations';
import { validateBangladeshPhone } from '@/lib/bangladesh';
import type { Order, OrderItem } from '@/types/fashion';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = verifyExternalApiKey(req, 'read:orders');
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  const db = getStoreDb();
  const limit = Math.max(1, Math.min(100, Number(req.nextUrl.searchParams.get('limit') || 25)));
  const orders = db.orders.slice(0, limit).map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    customerName: o.customerName,
    district: o.district,
    area: o.area,
    totalBdt: o.totalBdt,
    items: o.items,
    createdAt: o.createdAt,
  }));

  return NextResponse.json({
    apiVersion: 'v1',
    count: orders.length,
    orders,
  });
}

const externalOrderSchema = z.object({
  customerName: z.string().min(2).max(120),
  customerPhone: z.string().min(10).max(24),
  customerEmail: z.string().email().optional().or(z.literal('')),
  district: z.string().min(2).max(80),
  area: z.string().min(1).max(100),
  deliveryAddress: z.string().min(5).max(350),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        variantId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(25),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  const auth = verifyExternalApiKey(req, 'write:orders');
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = externalOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid external order payload.' },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const phoneCheck = validateBangladeshPhone(data.customerPhone);
  if (!phoneCheck.valid) {
    return NextResponse.json({ error: phoneCheck.error }, { status: 400 });
  }

  const db = getStoreDb();
  const rows: Array<{
    product: (typeof db.products)[number];
    variant: (typeof db.products)[number]['variants'][number];
    quantity: number;
    unitPriceBdt: number;
  }> = [];

  for (const item of data.items) {
    const product = db.products.find((p) => p.id === item.productId && p.isPublished);
    const variant = product?.variants.find((v) => v.id === item.variantId && v.isActive);
    if (!product || !variant) {
      return NextResponse.json({ error: 'Invalid product or variant ID.' }, { status: 400 });
    }
    if (variant.stockQuantity < item.quantity) {
      return NextResponse.json(
        { error: `Insufficient stock for ${variant.sku}` },
        { status: 409 }
      );
    }
    rows.push({
      product,
      variant,
      quantity: item.quantity,
      unitPriceBdt: Math.round((product.discountedPrice ?? product.originalPrice) + variant.priceAdjustment),
    });
  }

  const subtotalBdt = rows.reduce((sum, r) => sum + r.unitPriceBdt * r.quantity, 0);
  const zone = resolveShippingZoneForDistrict(data.district);
  const deliveryChargeBdt =
    zone.freeShippingMinBdt > 0 && subtotalBdt >= zone.freeShippingMinBdt ? 0 : zone.chargeBdt;
  const totalBdt = subtotalBdt + deliveryChargeBdt;
  const now = new Date().toISOString();
  const orderId = ++db.seq.order;
  const orderNumber = generateOrderNumber();

  const orderItems: OrderItem[] = rows.map((r) => {
    r.variant.stockQuantity -= r.quantity;
    r.product.soldCount += r.quantity;
    return {
      id: ++db.seq.orderItem,
      orderId,
      productId: r.product.id,
      variantId: r.variant.id,
      sku: r.variant.sku,
      productName: r.product.name,
      productSlug: r.product.slug,
      imageUrl: r.product.mainImageUrl,
      size: r.variant.size,
      color: r.variant.color,
      unitPriceBdt: r.unitPriceBdt,
      quantity: r.quantity,
      lineTotalBdt: r.unitPriceBdt * r.quantity,
    };
  });

  const order: Order = {
    id: orderId,
    orderNumber,
    trackingToken: `trk-${crypto.randomBytes(6).toString('hex')}`,
    userId: null,
    customerName: data.customerName.trim(),
    customerPhone: phoneCheck.normalized,
    customerEmail: data.customerEmail || '',
    district: data.district.trim(),
    area: data.area.trim(),
    deliveryAddress: data.deliveryAddress.trim(),
    deliveryInstructions: `API Order (${auth.record?.name || 'External POS'})`,
    shippingZoneId: zone.id,
    shippingZoneName: zone.name,
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    subtotalBdt,
    discountBdt: 0,
    couponCode: '',
    deliveryChargeBdt,
    totalBdt,
    status: 'confirmed',
    cancelReason: '',
    items: orderItems,
    history: [
      {
        id: ++db.seq.history,
        orderId,
        status: 'confirmed',
        note: `Created via REST API (${auth.record?.prefix || 'API'})`,
        changedBy: null,
        createdAt: now,
      },
    ],
    payment: {
      id: ++db.seq.payment,
      orderId,
      provider: 'cod',
      transactionId: `API-${orderNumber}`,
      amountBdt: totalBdt,
      currency: 'BDT',
      status: 'pending',
      isSandbox: false,
      verifiedAt: null,
      createdAt: now,
    },
    deliveryAssignment: null,
    createdAt: now,
    updatedAt: now,
  };

  db.orders.unshift(order);
  if (db.settings.autoAssignDelivery) {
    autoAssignDeliveryStaffForOrder(order, null);
  }
  persistStoreDb();
  void dispatchWebhookEvent('order.created', {
    orderId: order.id,
    orderNumber: order.orderNumber,
    totalBdt: order.totalBdt,
    district: order.district,
  });

  return NextResponse.json({ apiVersion: 'v1', order }, { status: 201 });
}
