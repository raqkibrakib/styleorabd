import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

interface SyncedLocationEntry {
  lat: number;
  lng: number;
  accuracyMeters?: number;
  method: string;
  area?: string;
  district?: string;
  formattedAddress?: string;
  source?: 'gps' | 'search' | 'map-pin';
  createdAt: number;
}

const TOKEN_REGEX = /^[a-zA-Z0-9_-]{8,48}$/;
const ENTRY_TTL_MS = 5 * 60 * 1000;
const globalSyncState = globalThis as typeof globalThis & {
  __styleoraLocationSyncStore?: Map<string, SyncedLocationEntry>;
};
const syncStore =
  globalSyncState.__styleoraLocationSyncStore ??
  (globalSyncState.__styleoraLocationSyncStore = new Map<string, SyncedLocationEntry>());

function pruneExpired() {
  const now = Date.now();
  for (const [key, val] of syncStore.entries()) {
    if (now - val.createdAt > ENTRY_TTL_MS) {
      syncStore.delete(key);
    }
  }
  while (syncStore.size > 500) {
    const oldestKey = syncStore.keys().next().value;
    if (!oldestKey) break;
    syncStore.delete(oldestKey);
  }
}

const syncPostSchema = z.object({
  token: z.string().regex(TOKEN_REGEX),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyMeters: z.number().min(0).max(100000).optional(),
  method: z.string().trim().max(40).optional(),
  area: z.string().trim().max(120).optional(),
  district: z.string().trim().max(80).optional(),
  formattedAddress: z.string().trim().max(240).optional(),
  source: z.enum(['gps', 'search', 'map-pin']).optional(),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = syncPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid location sync payload' }, { status: 400 });
  }

  pruneExpired();
  const entry: SyncedLocationEntry = {
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    accuracyMeters: parsed.data.accuracyMeters,
    method: parsed.data.method || 'tab-wifi-gps',
    area: parsed.data.area,
    district: parsed.data.district,
    formattedAddress: parsed.data.formattedAddress,
    source: parsed.data.source,
    createdAt: Date.now(),
  };
  syncStore.set(parsed.data.token, entry);

  return NextResponse.json({ ok: true, synced: true });
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token') || '';
  if (!TOKEN_REGEX.test(token)) {
    return NextResponse.json({ error: 'Invalid sync token' }, { status: 400 });
  }

  pruneExpired();
  const entry = syncStore.get(token);
  if (!entry) {
    return NextResponse.json({ ok: true, pending: true });
  }

  return NextResponse.json({
    ok: true,
    pending: false,
    sync: {
      lat: entry.lat,
      lng: entry.lng,
      accuracyMeters: entry.accuracyMeters,
      method: entry.method,
      area: entry.area,
      district: entry.district,
      formattedAddress: entry.formattedAddress,
      source: entry.source,
    },
  });
}
