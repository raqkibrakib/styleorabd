import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getStoreDb, syncNewsletterToSupabaseIfConfigured } from '@/lib/server/store';

export const dynamic = 'force-dynamic';

const schema = z.object({
  email: z.string().email(),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Please provide a valid email address.' }, { status: 400 });
  }

  const db = getStoreDb();
  const emailLower = parsed.data.email.trim().toLowerCase();
  const existing = db.newsletterSubscribers.find((s) => s.email === emailLower);
  if (existing) {
    existing.status = 'subscribed';
    return NextResponse.json({ subscribed: true, alreadySubscribed: true });
  }

  db.newsletterSubscribers.unshift({
    id: ++db.seq.subscriber,
    email: emailLower,
    status: 'subscribed',
    subscribedAt: new Date().toISOString(),
  });

  await syncNewsletterToSupabaseIfConfigured(emailLower);

  return NextResponse.json({ subscribed: true }, { status: 201 });
}
