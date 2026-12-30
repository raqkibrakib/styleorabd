import { NextRequest, NextResponse } from 'next/server';
import { getStoreDb, persistStoreDb } from '@/lib/server/store';
import { dispatchWebhookEvent } from '@/lib/server/integrations';
import { sendCustomerMessageAlertEmail } from '@/lib/server/smtp';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const name = String(body.name || '').trim();
  const phone = String(body.phone || '').trim();
  const email = String(body.email || '').trim();
  const topic = String(body.topic || 'General Inquiry').trim();
  const message = String(body.message || '').trim();
  const deliveryArea = String(body.deliveryArea || '').trim();

  if (name.length < 2) {
    return NextResponse.json({ error: 'Please enter your name.' }, { status: 400 });
  }
  if (!phone && !email) {
    return NextResponse.json(
      { error: 'Please enter your mobile number or email.' },
      { status: 400 }
    );
  }
  if (message.length < 3) {
    return NextResponse.json({ error: 'Please write your message.' }, { status: 400 });
  }

  const db = getStoreDb();
  const now = new Date().toISOString();
  const nextId = ++db.seq.customerMessage;
  const entry = {
    id: nextId,
    name: name.slice(0, 100),
    phone: phone.slice(0, 30),
    email: email.slice(0, 120),
    topic: topic.slice(0, 100),
    message: message.slice(0, 1000),
    deliveryArea: deliveryArea.slice(0, 120),
    status: 'unread' as const,
    createdAt: now,
  };

  db.customerMessages.unshift(entry);
  db.notifications.unshift({
    id: ++db.seq.notification,
    userId: null,
    targetRole: 'admin',
    title: `New Customer Message from ${entry.name}`,
    message: `${entry.topic}: ${entry.message.slice(0, 120)}`,
    type: 'customer_message',
    relatedOrderId: null,
    isRead: false,
    createdAt: now,
  });

  persistStoreDb();
  void sendCustomerMessageAlertEmail(entry);
  void dispatchWebhookEvent('customer.message', entry);

  return NextResponse.json({ ok: true, customerMessage: entry }, { status: 201 });
}
