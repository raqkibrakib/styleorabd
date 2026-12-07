import { NextRequest, NextResponse } from 'next/server';
import { getStoreDb, updateOrderStatusInternal } from '@/lib/server/store';
import { verifyExternalGatewayTransaction } from '@/lib/server/payments';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const provider = sp.get('provider') as 'bkash' | 'nagad' | 'sslcommerz' | null;
  const orderNumber = sp.get('order') || '';
  const paymentID = sp.get('paymentID') || '';
  const status = sp.get('status') || '';

  if (!provider || !orderNumber) {
    return NextResponse.redirect(new URL('/track-order?payment=invalid', req.url));
  }

  const db = getStoreDb();
  const order = db.orders.find((o) => o.orderNumber === orderNumber);
  if (!order) {
    return NextResponse.redirect(new URL('/track-order?payment=not_found', req.url));
  }

  if (provider === 'bkash' && status && status !== 'success') {
    if (order.payment) order.payment.status = 'failed';
    order.paymentStatus = 'failed';
    return NextResponse.redirect(
      new URL(
        `/track-order?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(order.trackingToken)}&payment=failed`,
        req.url
      )
    );
  }

  const verification = await verifyExternalGatewayTransaction({
    provider,
    transactionId: paymentID || order.payment?.transactionId || '',
    expectedAmountBdt: order.totalBdt,
  });

  if (verification.verified) {
    updateOrderStatusInternal({
      orderId: order.id,
      status: 'confirmed',
      note: `Online payment verified via ${provider.toUpperCase()}`,
      paymentStatus: 'paid',
    });
    return NextResponse.redirect(
      new URL(
        `/track-order?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(order.trackingToken)}&payment=success`,
        req.url
      )
    );
  }

  return NextResponse.redirect(
    new URL(
      `/track-order?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(order.trackingToken)}&payment=failed`,
      req.url
    )
  );
}

export async function POST(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const provider = sp.get('provider') as 'bkash' | 'nagad' | 'sslcommerz' | null;
  const orderNumber = sp.get('order') || '';

  const form = await req.formData().catch(() => null);
  const valId = (form?.get('val_id') as string) || sp.get('val_id') || '';
  const tranId = (form?.get('tran_id') as string) || orderNumber;

  const db = getStoreDb();
  const order = db.orders.find((o) => o.orderNumber === tranId || o.orderNumber === orderNumber);
  if (!order || !provider) {
    return NextResponse.json({ error: 'Order or provider not found.' }, { status: 404 });
  }

  const verification = await verifyExternalGatewayTransaction({
    provider,
    transactionId: order.payment?.transactionId || '',
    valId,
    expectedAmountBdt: order.totalBdt,
  });

  if (!verification.verified) {
    order.paymentStatus = 'failed';
    if (order.payment) order.payment.status = 'failed';
    return NextResponse.redirect(
      new URL(
        `/track-order?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(order.trackingToken)}&payment=failed`,
        req.url
      )
    );
  }

  updateOrderStatusInternal({
    orderId: order.id,
    status: 'confirmed',
    note: `SSLCommerz / Gateway verified (${valId || provider})`,
    paymentStatus: 'paid',
  });

  return NextResponse.redirect(
    new URL(
      `/track-order?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(order.trackingToken)}&payment=success`,
      req.url
    )
  );
}
