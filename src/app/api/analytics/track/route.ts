import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getStoreDb, persistStoreDb } from '@/lib/server/store';
import {
  classifyDeviceType,
  classifyTrafficSource,
  getUtcDateKey,
  isBotUserAgent,
  normalizeAnalyticsPath,
  recordAnalyticsEvent,
  sanitizeSearchTerm,
} from '@/lib/analytics';

export const dynamic = 'force-dynamic';

// Simple in-memory rate limiter + debounced persistence to keep disk I/O light.
const RATE_WINDOW_MS = 60_000;
const MAX_EVENTS_PER_WINDOW = 60;
const PERSIST_DEBOUNCE_MS = 10_000;

const rateBuckets = new Map<string, { count: number; resetAt: number }>();
let pendingPersistTimer: ReturnType<typeof setTimeout> | null = null;

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(clientKey);
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets.entries()) {
        if (now >= v.resetAt) rateBuckets.delete(k);
      }
    }
    return false;
  }
  bucket.count += 1;
  return bucket.count > MAX_EVENTS_PER_WINDOW;
}

function schedulePersist() {
  if (pendingPersistTimer) return;
  pendingPersistTimer = setTimeout(() => {
    pendingPersistTimer = null;
    persistStoreDb();
  }, PERSIST_DEBOUNCE_MS);
  if (typeof pendingPersistTimer.unref === 'function') {
    pendingPersistTimer.unref();
  }
}

function buildDailyVisitorHash(req: NextRequest, clientId?: string): string {
  const dateKey = getUtcDateKey();
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '';
  const ua = req.headers.get('user-agent') || '';
  const safeClientId = typeof clientId === 'string' ? clientId.slice(0, 64) : '';
  const secret = process.env.SESSION_SECRET || 'styleora-analytics-salt';
  return crypto
    .createHmac('sha256', secret)
    .update(`${dateKey}|${safeClientId || forwarded}|${ua.slice(0, 80)}`)
    .digest('hex')
    .slice(0, 16);
}

export async function POST(req: NextRequest) {
  const ua = req.headers.get('user-agent') || '';
  if (isBotUserAgent(ua)) {
    return NextResponse.json({ ok: true, skipped: 'bot' });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const ipHint = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anon';
  const visitorHash = buildDailyVisitorHash(req, typeof body.clientId === 'string' ? body.clientId : '');
  if (isRateLimited(`${ipHint}:${visitorHash}`)) {
    return NextResponse.json({ ok: true, skipped: 'rate_limited' });
  }

  const type = body.type === 'search' ? 'search' : 'page_view';
  const rawPath = typeof body.path === 'string' ? body.path : '/';
  const path = type === 'search' ? '/search' : normalizeAnalyticsPath(rawPath);
  if (!path) {
    return NextResponse.json({ ok: true, skipped: 'ignored_path' });
  }

  const referrer = typeof body.referrer === 'string' ? body.referrer.slice(0, 300) : '';
  const utmSource = typeof body.utmSource === 'string' ? body.utmSource.slice(0, 80) : '';
  const currentHost = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
  const source = classifyTrafficSource(referrer, utmSource, currentHost);
  const device = classifyDeviceType(ua);

  const db = getStoreDb();
  const recorded = recordAnalyticsEvent(db.siteAnalytics, {
    type,
    path,
    visitorHash,
    source,
    device,
    productSlug: typeof body.productSlug === 'string' ? body.productSlug.slice(0, 100) : undefined,
    searchQuery: type === 'search' ? sanitizeSearchTerm(String(body.searchQuery || '')) : undefined,
  });

  if (recorded) {
    schedulePersist();
  }

  return NextResponse.json({ ok: true, recorded });
}
