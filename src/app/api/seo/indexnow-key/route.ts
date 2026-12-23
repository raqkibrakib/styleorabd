import { NextResponse } from 'next/server';
import { sanitizeIndexNowKey } from '@/lib/seo-integrations';

export const dynamic = 'force-dynamic';

export async function GET() {
  const key = sanitizeIndexNowKey(process.env.INDEXNOW_KEY);
  if (!key) {
    return new NextResponse('IndexNow key is not configured.', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  return new NextResponse(key, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
