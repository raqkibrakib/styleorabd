import { NextRequest, NextResponse } from 'next/server';
import { getStoreDb } from '@/lib/server/store';
import { getAuthenticatedUser, hashPassword, verifyPassword } from '@/lib/server/auth';
import { validateBangladeshPhone } from '@/lib/bangladesh';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const db = getStoreDb();
  const orders = db.orders.filter(
    (o) =>
      o.userId === user.id ||
      (o.customerEmail && o.customerEmail.toLowerCase() === user.email.toLowerCase())
  );
  const addresses = db.addresses.filter((a) => a.userId === user.id);
  const wishlistIds = db.wishlists.get(user.id) || [];
  const wishlistProducts = db.products.filter((p) => wishlistIds.includes(p.id) && p.isPublished);
  const reviews = db.reviews.filter((r) => r.userId === user.id);
  const returnRequests = db.returnRequests.filter((r) => r.userId === user.id);
  const notifications = db.notifications.filter((n) => n.userId === user.id);

  return NextResponse.json({
    user,
    orders,
    addresses,
    wishlistProducts,
    reviews,
    returnRequests,
    notifications,
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const db = getStoreDb();
  const profile = db.profiles.find((p) => p.id === user.id) || user;

  if (body.action === 'update_profile') {
    if (typeof body.fullName === 'string' && body.fullName.trim().length >= 2) {
      profile.fullName = body.fullName.trim();
    }
    if (typeof body.phone === 'string' && body.phone.trim()) {
      const check = validateBangladeshPhone(body.phone);
      if (!check.valid) return NextResponse.json({ error: check.error }, { status: 400 });
      profile.phone = check.normalized;
    }
    if (body.preferredLang === 'en' || body.preferredLang === 'bn') {
      profile.preferredLang = body.preferredLang;
    }
    return NextResponse.json({ user: profile });
  }

  if (body.action === 'change_password') {
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');
    if (newPassword.length < 8) {
      return NextResponse.json({ error: 'New password must be at least 8 characters.' }, { status: 400 });
    }
    const cred = db.localCredentials.get(user.email.toLowerCase());
    if (cred && !verifyPassword(currentPassword, cred.passwordHash)) {
      return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
    }
    if (cred) {
      cred.passwordHash = hashPassword(newPassword);
    } else {
      db.localCredentials.set(user.email.toLowerCase(), {
        userId: user.id,
        email: user.email.toLowerCase(),
        passwordHash: hashPassword(newPassword),
        role: user.role,
        fullName: user.fullName,
        phone: user.phone,
      });
    }
    return NextResponse.json({ updated: true });
  }

  if (body.action === 'toggle_wishlist') {
    const productId = Number(body.productId);
    const list = db.wishlists.get(user.id) || [];
    const exists = list.includes(productId);
    const next = exists ? list.filter((id) => id !== productId) : [...list, productId];
    db.wishlists.set(user.id, next);
    return NextResponse.json({ wishlistIds: next });
  }

  if (body.action === 'mark_notifications_read') {
    for (const n of db.notifications) {
      if (n.userId === user.id) n.isRead = true;
    }
    return NextResponse.json({ marked: true });
  }

  return NextResponse.json({ error: 'Unsupported account action.' }, { status: 400 });
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const db = getStoreDb();

  if (body.action === 'save_address') {
    const phoneCheck = validateBangladeshPhone(String(body.phone || ''));
    if (!phoneCheck.valid) {
      return NextResponse.json({ error: phoneCheck.error }, { status: 400 });
    }
    const isDefault = Boolean(body.isDefault);
    if (isDefault) {
      for (const a of db.addresses) {
        if (a.userId === user.id) a.isDefault = false;
      }
    }
    const address = {
      id: ++db.seq.address,
      userId: user.id,
      label: String(body.label || 'Home').trim(),
      recipientName: String(body.recipientName || user.fullName).trim(),
      phone: phoneCheck.normalized,
      district: String(body.district || 'Dhaka').trim(),
      area: String(body.area || 'Banani').trim(),
      addressLine: String(body.addressLine || '').trim(),
      postalCode: String(body.postalCode || '').trim(),
      instructions: String(body.instructions || '').trim(),
      isDefault,
    };
    if (address.addressLine.length < 5) {
      return NextResponse.json({ error: 'Enter a complete street/house address.' }, { status: 400 });
    }
    db.addresses.unshift(address);
    return NextResponse.json({ address }, { status: 201 });
  }

  if (body.action === 'delete_address') {
    const id = Number(body.addressId);
    const idx = db.addresses.findIndex((a) => a.id === id && a.userId === user.id);
    if (idx >= 0) db.addresses.splice(idx, 1);
    return NextResponse.json({ deleted: true });
  }

  if (body.action === 'request_return') {
    const orderNumber = String(body.orderNumber || '').trim().toUpperCase();
    const order = db.orders.find(
      (o) =>
        o.orderNumber.toUpperCase() === orderNumber &&
        (o.userId === user.id || o.customerEmail.toLowerCase() === user.email.toLowerCase())
    );
    if (!order) {
      return NextResponse.json({ error: 'Order not found on your account.' }, { status: 404 });
    }
    const reqItem = {
      id: ++db.seq.returnReq,
      orderId: order.id,
      userId: user.id,
      orderNumber: order.orderNumber,
      reason: String(body.reason || 'Size exchange or return request').trim(),
      resolutionType: (body.resolutionType === 'exchange' ? 'exchange' : 'refund') as 'refund' | 'exchange',
      status: 'requested' as const,
      adminNote: '',
      createdAt: new Date().toISOString(),
    };
    db.returnRequests.unshift(reqItem);
    db.notifications.unshift({
      id: ++db.seq.notification,
      userId: null,
      targetRole: 'admin',
      title: `Return / Exchange Request: ${order.orderNumber}`,
      message: `${user.fullName} requested a ${reqItem.resolutionType}: ${reqItem.reason}`,
      type: 'return',
      relatedOrderId: order.id,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({ returnRequest: reqItem }, { status: 201 });
  }

  return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
}
