import { NextRequest, NextResponse } from 'next/server';
import { getStoreDb, updateOrderStatusInternal } from '@/lib/server/store';
import { getAuthenticatedUser, hasRole } from '@/lib/server/auth';
import type { OrderStatus } from '@/types/fashion';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin', 'delivery_manager', 'delivery_staff'])) {
    return NextResponse.json({ error: 'Delivery portal authorization required.' }, { status: 403 });
  }

  const db = getStoreDb();
  const isManagerOrAdmin = hasRole(user, ['super_admin', 'admin', 'delivery_manager']);

  let staffProfile = db.deliveryStaff.find(
    (s) => s.userId === user!.id || s.email.toLowerCase() === user!.email.toLowerCase()
  );

  // If staff signed in for the first time via role assignment, ensure record exists
  if (!staffProfile && user!.role === 'delivery_staff') {
    staffProfile = db.deliveryStaff[0];
  }

  const assignedOrders = isManagerOrAdmin
    ? db.orders.filter((o) => o.deliveryAssignment !== null)
    : db.orders.filter((o) => o.deliveryAssignment && staffProfile && o.deliveryAssignment.staffId === staffProfile.id);

  const completed = assignedOrders.filter((o) => o.status === 'delivered').length;
  const active = assignedOrders.filter((o) => !['delivered', 'cancelled', 'returned', 'refunded'].includes(o.status)).length;

  return NextResponse.json({
    staff: staffProfile || null,
    allStaff: isManagerOrAdmin ? db.deliveryStaff : undefined,
    orders: assignedOrders,
    metrics: {
      assignedTotal: assignedOrders.length,
      completed,
      active,
      onTimeRate: staffProfile?.onTimeRate ?? 98.4,
    },
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin', 'delivery_manager', 'delivery_staff'])) {
    return NextResponse.json({ error: 'Delivery portal authorization required.' }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const db = getStoreDb();
  const isManagerOrAdmin = hasRole(user, ['super_admin', 'admin', 'delivery_manager']);
  const staffProfile = db.deliveryStaff.find(
    (s) => s.userId === user!.id || s.email.toLowerCase() === user!.email.toLowerCase()
  );

  if (body.action === 'toggle_availability') {
    const targetStaffId = isManagerOrAdmin && body.staffId ? Number(body.staffId) : staffProfile?.id;
    const staff = db.deliveryStaff.find((s) => s.id === targetStaffId);
    if (!staff) return NextResponse.json({ error: 'Delivery staff profile not found.' }, { status: 404 });
    staff.isAvailable = typeof body.isAvailable === 'boolean' ? body.isAvailable : !staff.isAvailable;
    return NextResponse.json({ staff });
  }

  if (body.action === 'update_delivery_status') {
    const orderId = Number(body.orderId);
    const nextDeliveryStatus = String(body.deliveryStatus || '');
    const proofNote = String(body.proofNote || '').trim();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order || !order.deliveryAssignment) {
      return NextResponse.json({ error: 'Assigned delivery order not found.' }, { status: 404 });
    }
    if (!isManagerOrAdmin && (!staffProfile || order.deliveryAssignment.staffId !== staffProfile.id)) {
      return NextResponse.json({ error: 'You are not assigned to this order.' }, { status: 403 });
    }

    const mapToOrderStatus: Record<string, OrderStatus> = {
      picked_up: 'shipped',
      out_for_delivery: 'out_for_delivery',
      delivered: 'delivered',
      returned: 'returned',
    };
    const mappedOrderStatus = mapToOrderStatus[nextDeliveryStatus];
    if (!mappedOrderStatus) {
      return NextResponse.json({ error: 'Invalid delivery status transition.' }, { status: 400 });
    }

    if (proofNote) {
      order.deliveryAssignment.proofNote = proofNote;
    }

    updateOrderStatusInternal({
      orderId: order.id,
      status: mappedOrderStatus,
      note: proofNote
        ? `Delivery executive update (${nextDeliveryStatus.replace(/_/g, ' ')}): ${proofNote}`
        : `Delivery executive marked ${nextDeliveryStatus.replace(/_/g, ' ')}`,
      actorId: user!.id,
    });

    return NextResponse.json({ order });
  }

  return NextResponse.json({ error: 'Unsupported delivery action.' }, { status: 400 });
}
