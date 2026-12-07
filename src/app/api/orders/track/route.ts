import { NextRequest, NextResponse } from 'next/server';
import { getStoreDb } from '@/lib/server/store';
import { getAuthenticatedUser, hasRole } from '@/lib/server/auth';
import { validateBangladeshPhone } from '@/lib/bangladesh';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const orderNumber = (sp.get('orderNumber') || sp.get('order') || '').trim().toUpperCase();
  const phone = (sp.get('phone') || '').trim();
  const email = (sp.get('email') || '').trim().toLowerCase();
  const token = (sp.get('token') || '').trim();

  if (!orderNumber) {
    return NextResponse.json({ error: 'Enter your Order Number (e.g. STY-BD-1002).' }, { status: 400 });
  }

  const db = getStoreDb();
  const order = db.orders.find((o) => o.orderNumber.toUpperCase() === orderNumber);
  if (!order) {
    return NextResponse.json({ error: 'No order found with this Order Number.' }, { status: 404 });
  }

  const user = await getAuthenticatedUser(req);
  const isStaff = hasRole(user, ['super_admin', 'admin', 'delivery_manager', 'delivery_staff']);
  const isOwner = Boolean(
    user &&
      ((order.userId && order.userId === user.id) ||
        (order.customerEmail && order.customerEmail.toLowerCase() === user.email.toLowerCase()))
  );

  const normalizedInputPhone = phone ? validateBangladeshPhone(phone).normalized : '';
  const phoneMatches = Boolean(normalizedInputPhone && order.customerPhone === normalizedInputPhone);
  const emailMatches = Boolean(email && order.customerEmail.toLowerCase() === email);
  const tokenMatches = Boolean(token && order.trackingToken === token);

  if (!isStaff && !isOwner && !phoneMatches && !emailMatches && !tokenMatches) {
    return NextResponse.json(
      { error: 'Please provide the phone number or email used when placing this order.' },
      { status: 403 }
    );
  }

  return NextResponse.json({ order });
}
