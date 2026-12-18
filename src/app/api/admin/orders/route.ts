import { NextRequest, NextResponse } from 'next/server';
import {
  assignDeliveryStaffToOrder,
  autoAssignDeliveryStaffForOrder,
  getStoreDb,
  persistStoreDb,
  updateOrderStatusInternal,
} from '@/lib/server/store';
import { dispatchWebhookEvent } from '@/lib/server/integrations';
import { getAuthenticatedUser, hasRole } from '@/lib/server/auth';
import type { OrderStatus, PaymentStatus } from '@/types/fashion';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin', 'delivery_manager'])) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const orderId = Number(body.orderId);
  const db = getStoreDb();
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  if (body.action === 'update_status') {
    const nextStatus = String(body.status || '') as OrderStatus;
    const validStatuses: OrderStatus[] = [
      'pending',
      'confirmed',
      'processing',
      'packed',
      'ready_for_shipment',
      'shipped',
      'out_for_delivery',
      'delivered',
      'cancelled',
      'returned',
      'refunded',
    ];
    if (!validStatuses.includes(nextStatus)) {
      return NextResponse.json({ error: 'Invalid order status.' }, { status: 400 });
    }
    if (nextStatus === 'cancelled' && order.status !== 'cancelled') {
      for (const item of order.items) {
        const prod = db.products.find((p) => p.id === item.productId);
        const variant = prod?.variants.find((v) => v.id === item.variantId);
        if (variant) variant.stockQuantity += item.quantity;
      }
      if (typeof body.note === 'string') order.cancelReason = body.note;
    }

    const validPaymentStatuses: PaymentStatus[] = ['pending', 'paid', 'failed', 'refunded'];
    const rawPayStatus = typeof body.paymentStatus === 'string' ? (body.paymentStatus as PaymentStatus) : undefined;
    const safePaymentStatus = rawPayStatus && validPaymentStatuses.includes(rawPayStatus) ? rawPayStatus : undefined;

    const updated = updateOrderStatusInternal({
      orderId: order.id,
      status: nextStatus,
      note: typeof body.note === 'string' ? body.note : undefined,
      actorId: user!.id,
      paymentStatus: safePaymentStatus,
    });
    persistStoreDb();
    if (updated) {
      void dispatchWebhookEvent('order.status_changed', {
        orderId: updated.id,
        orderNumber: updated.orderNumber,
        status: updated.status,
        paymentStatus: updated.paymentStatus,
      });
    }
    return NextResponse.json({ order: updated });
  }

  if (body.action === 'assign_delivery') {
    if (body.mode === 'auto') {
      const assignment = autoAssignDeliveryStaffForOrder(order, user!.id);
      if (!assignment) {
        return NextResponse.json({ error: 'No available active delivery staff found.' }, { status: 409 });
      }
      persistStoreDb();
      return NextResponse.json({ order });
    }
    const staffId = Number(body.staffId);
    const assignment = assignDeliveryStaffToOrder(order.id, staffId, 'manual', user!.id);
    if (!assignment) {
      return NextResponse.json({ error: 'Delivery staff member not found.' }, { status: 404 });
    }
    persistStoreDb();
    return NextResponse.json({ order });
  }

  if (body.action === 'approve_return') {
    const returnId = Number(body.returnId);
    const status = String(body.returnStatus || 'approved') as
      | 'approved'
      | 'picked_up'
      | 'completed'
      | 'rejected';
    const ret = db.returnRequests.find((r) => r.id === returnId);
    if (!ret) return NextResponse.json({ error: 'Return request not found.' }, { status: 404 });
    ret.status = status;
    ret.adminNote = String(body.adminNote || '');
    if (status === 'completed' && ret.resolutionType === 'refund') {
      updateOrderStatusInternal({
        orderId: order.id,
        status: 'refunded',
        paymentStatus: 'refunded',
        note: `Refund processed for return request #${ret.id}`,
        actorId: user!.id,
      });
    }
    persistStoreDb();
    return NextResponse.json({ returnRequest: ret, order });
  }

  return NextResponse.json({ error: 'Unsupported order management action.' }, { status: 400 });
}
