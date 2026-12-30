import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  autoAssignDeliveryStaffForOrder,
  generateOrderNumber,
  getStoreDb,
  persistStoreDb,
  resolveShippingZoneForDistrict,
  syncOrderToSupabaseIfConfigured,
  validateAndComputeCoupon,
} from '@/lib/server/store';
import { dispatchWebhookEvent } from '@/lib/server/integrations';
import { sendOrderNotificationEmails } from '@/lib/server/smtp';
import { getAuthenticatedUser } from '@/lib/server/auth';
import { initiateGatewayPayment } from '@/lib/server/payments';
import { validateBangladeshPhone } from '@/lib/bangladesh';
import type { Order, OrderItem } from '@/types/fashion';

export const dynamic = 'force-dynamic';

const checkoutSchema = z.object({
  customerName: z.string().min(2).max(120),
  customerPhone: z.string().min(10).max(24),
  customerEmail: z.string().email().optional().or(z.literal('')),
  district: z.string().min(2).max(80),
  area: z.string().min(1).max(100),
  deliveryAddress: z.string().min(5).max(350),
  deliveryInstructions: z.string().max(300).optional().default(''),
  paymentMethod: z.enum(['cod', 'bkash', 'nagad', 'rocket', 'upay', 'sslcommerz']),
  paymentSenderPhone: z.string().max(24).optional().default(''),
  paymentTrxId: z.string().max(48).optional().default(''),
  couponCode: z.string().max(40).optional().default(''),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        variantId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Please complete all required checkout fields.' },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const phoneCheck = validateBangladeshPhone(data.customerPhone);
  if (!phoneCheck.valid) {
    return NextResponse.json({ error: phoneCheck.error }, { status: 400 });
  }

  const db = getStoreDb();
  const user = await getAuthenticatedUser(req);

  // Verify payment method toggle
  if (
    (data.paymentMethod === 'cod' && db.settings.codEnabled === false) ||
    (data.paymentMethod === 'bkash' && db.settings.bkashEnabled === false) ||
    (data.paymentMethod === 'nagad' && db.settings.nagadEnabled === false) ||
    (data.paymentMethod === 'rocket' && db.settings.rocketEnabled === false) ||
    (data.paymentMethod === 'upay' && db.settings.upayEnabled === false) ||
    (data.paymentMethod === 'sslcommerz' && db.settings.sslcommerzEnabled === false)
  ) {
    return NextResponse.json(
      { error: `${data.paymentMethod.toUpperCase()} is currently disabled in store settings.` },
      { status: 400 }
    );
  }

  // Resolve and verify every variant & stock before mutating
  const resolvedRows: Array<{
    product: (typeof db.products)[number];
    variant: (typeof db.products)[number]['variants'][number];
    quantity: number;
    unitPriceBdt: number;
  }> = [];

  for (const item of data.items) {
    const product = db.products.find((p) => p.id === item.productId && p.isPublished);
    if (!product) {
      return NextResponse.json({ error: 'One or more products are no longer available.' }, { status: 400 });
    }
    const variant = product.variants.find((v) => v.id === item.variantId && v.isActive);
    if (!variant) {
      return NextResponse.json(
        { error: `Selected size/color variant for ${product.name} is unavailable.` },
        { status: 400 }
      );
    }
    if (variant.stockQuantity < item.quantity) {
      return NextResponse.json(
        {
          error: `Only ${variant.stockQuantity} unit(s) left in stock for ${product.name} (${variant.color} / ${variant.size}).`,
        },
        { status: 409 }
      );
    }
    const unitPriceBdt = Math.round(
      (product.discountedPrice ?? product.originalPrice) + variant.priceAdjustment
    );
    resolvedRows.push({ product, variant, quantity: item.quantity, unitPriceBdt });
  }

  const subtotalBdt = resolvedRows.reduce((s, r) => s + r.unitPriceBdt * r.quantity, 0);
  const zone = resolveShippingZoneForDistrict(data.district);
  let deliveryChargeBdt =
    zone.freeShippingMinBdt > 0 && subtotalBdt >= zone.freeShippingMinBdt ? 0 : zone.chargeBdt;

  let discountBdt = 0;
  let appliedCouponCode = '';
  let appliedCouponId: number | null = null;

  if (data.couponCode.trim()) {
    const couponEval = validateAndComputeCoupon({
      code: data.couponCode,
      items: resolvedRows,
      subtotalBdt,
      deliveryChargeBdt,
      userId: user?.id || null,
      customerEmail: data.customerEmail || user?.email || '',
    });
    if (!couponEval.valid || !couponEval.coupon) {
      return NextResponse.json(
        { error: couponEval.reason || 'Coupon validation failed.' },
        { status: 400 }
      );
    }
    discountBdt = couponEval.discountBdt;
    deliveryChargeBdt = couponEval.deliveryChargeAfterBdt;
    appliedCouponCode = couponEval.coupon.code;
    appliedCouponId = couponEval.coupon.id;
  }

  const totalBdt = Math.max(0, subtotalBdt - discountBdt + deliveryChargeBdt);
  const orderNumber = generateOrderNumber();
  const trackingToken = `trk-${crypto.randomBytes(6).toString('hex')}`;

  // Initiate payment gateway or validate manual MFS submission BEFORE stock deduction or order commit
  const gatewayInit = await initiateGatewayPayment({
    method: data.paymentMethod,
    orderNumber,
    amountBdt: totalBdt,
    customerName: data.customerName.trim(),
    customerPhone: phoneCheck.normalized,
    customerEmail: data.customerEmail?.trim() || user?.email || 'guest@styleora.bd',
    siteOrigin: req.nextUrl.origin,
    senderPhone: data.paymentSenderPhone,
    trxId: data.paymentTrxId,
  });

  if (!gatewayInit.ok) {
    return NextResponse.json(
      { error: gatewayInit.error || 'Payment initiation failed.' },
      { status: gatewayInit.mode === 'manual' ? 400 : 400 }
    );
  }

  // Atomic in-process stock decrement & sold count increment
  const now = new Date().toISOString();
  const orderId = ++db.seq.order;

  const orderItems: OrderItem[] = resolvedRows.map((r) => {
    r.variant.stockQuantity -= r.quantity;
    r.product.soldCount += r.quantity;
    if (r.variant.stockQuantity <= r.variant.lowStockThreshold) {
      db.notifications.unshift({
        id: ++db.seq.notification,
        userId: null,
        targetRole: 'admin',
        title: `Low Stock Alert: ${r.product.name}`,
        message: `Variant ${r.variant.sku} (${r.variant.color} / ${r.variant.size}) now has ${r.variant.stockQuantity} units remaining.`,
        type: 'inventory',
        relatedOrderId: orderId,
        isRead: false,
        createdAt: now,
      });
    }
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

  if (appliedCouponId !== null) {
    const coupon = db.coupons.find((c) => c.id === appliedCouponId);
    if (coupon) coupon.usedCount += 1;
    db.couponUsages.push({
      couponId: appliedCouponId,
      userId: user?.id || null,
      email: (data.customerEmail || user?.email || '').toLowerCase(),
      orderId,
    });
  }

  const order: Order = {
    id: orderId,
    orderNumber,
    trackingToken,
    userId: user?.id || null,
    customerName: data.customerName.trim(),
    customerPhone: phoneCheck.normalized,
    customerEmail: data.customerEmail?.trim() || user?.email || '',
    district: data.district.trim(),
    area: data.area.trim(),
    deliveryAddress: data.deliveryAddress.trim(),
    deliveryInstructions: data.deliveryInstructions.trim(),
    shippingZoneId: zone.id,
    shippingZoneName: zone.name,
    paymentMethod: data.paymentMethod,
    paymentStatus: 'pending',
    subtotalBdt,
    discountBdt,
    couponCode: appliedCouponCode,
    deliveryChargeBdt,
    totalBdt,
    status: 'pending',
    cancelReason: '',
    items: orderItems,
    history: [
      {
        id: ++db.seq.history,
        orderId,
        status: 'pending',
        note:
          gatewayInit.mode === 'manual' && gatewayInit.transactionId
            ? `Order placed via ${data.paymentMethod.toUpperCase()} · TrxID ${gatewayInit.transactionId} (awaiting verification)`
            : `Order placed via ${data.paymentMethod.toUpperCase()}`,
        changedBy: user?.id || null,
        createdAt: now,
      },
    ],
    payment: {
      id: ++db.seq.payment,
      orderId,
      provider: data.paymentMethod,
      transactionId: gatewayInit.transactionId || `${data.paymentMethod.toUpperCase()}-${orderNumber}`,
      amountBdt: totalBdt,
      currency: 'BDT',
      status: gatewayInit.mode === 'gateway' ? 'initiated' : 'pending',
      isSandbox: Boolean(gatewayInit.isSandbox),
      senderNumber: gatewayInit.senderNumber,
      verifiedAt: null,
      createdAt: now,
    },
    deliveryAssignment: null,
    createdAt: now,
    updatedAt: now,
  };

  db.orders.unshift(order);

  if (db.settings.autoAssignDelivery) {
    autoAssignDeliveryStaffForOrder(order, user?.id || null);
  }

  if (user) {
    db.carts.delete(user.id);
    db.notifications.unshift({
      id: ++db.seq.notification,
      userId: user.id,
      targetRole: 'customer',
      title: `Order Confirmed: ${orderNumber}`,
      message: `Thank you for shopping with STYLEORA. Total payable: ৳${totalBdt.toLocaleString('en-US')}.`,
      type: 'order',
      relatedOrderId: orderId,
      isRead: false,
      createdAt: now,
    });
  }

  db.notifications.unshift({
    id: ++db.seq.notification,
    userId: null,
    targetRole: 'admin',
    title: `New Order ${orderNumber}`,
    message: `${order.customerName} (${order.district}) placed an order for ৳${totalBdt.toLocaleString('en-US')}.`,
    type: 'order',
    relatedOrderId: orderId,
    isRead: false,
    createdAt: now,
  });

  await syncOrderToSupabaseIfConfigured(order);
  persistStoreDb();
  void sendOrderNotificationEmails(order);
  void dispatchWebhookEvent('order.created', {
    orderId: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    district: order.district,
    area: order.area,
    totalBdt: order.totalBdt,
    paymentMethod: order.paymentMethod,
  });

  for (const r of resolvedRows) {
    if (r.variant.stockQuantity <= r.variant.lowStockThreshold) {
      void dispatchWebhookEvent('product.low_stock', {
        productId: r.product.id,
        sku: r.variant.sku,
        stockQuantity: r.variant.stockQuantity,
      });
    }
  }

  return NextResponse.json(
    {
      order,
      redirectUrl: gatewayInit.redirectUrl || null,
    },
    { status: 201 }
  );
}
