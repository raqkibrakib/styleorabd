import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser, hasRole } from '@/lib/server/auth';
import { getStoreDb, persistStoreDb } from '@/lib/server/store';
import { createEmptyAnalyticsState } from '@/lib/analytics';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin'])) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (body.action === 'reset') {
    const db = getStoreDb();
    db.siteAnalytics = createEmptyAnalyticsState();
    persistStoreDb();
    return NextResponse.json({ ok: true, reset: true });
  }

  return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
}
