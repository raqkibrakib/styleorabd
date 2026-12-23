import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser, hasRole } from '@/lib/server/auth';
import { getStoreDb } from '@/lib/server/store';
import { getSiteUrl } from '@/lib/seo';
import { buildIndexNowPayload, sanitizeIndexNowKey } from '@/lib/seo-integrations';

export const dynamic = 'force-dynamic';

const CORE_STATIC_PATHS = [
  '/',
  '/shop',
  '/new-arrivals',
  '/best-sellers',
  '/trending',
  '/men',
  '/women',
  '/kids',
  '/boys',
  '/girls',
  '/t-shirts',
  '/shirts',
  '/jeans-pants',
  '/hoodies-jackets',
  '/panjabi',
  '/collections/offers',
  '/track-order',
  '/about',
  '/contact',
  '/faq',
  '/privacy-policy',
  '/return-policy',
  '/shipping-policy',
  '/terms',
];

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin'])) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 403 });
  }

  const key = sanitizeIndexNowKey(process.env.INDEXNOW_KEY);
  if (!key) {
    return NextResponse.json(
      { error: 'INDEXNOW_KEY environment variable is not configured.' },
      { status: 400 }
    );
  }

  const siteUrl = getSiteUrl();
  if (/localhost|127\.0\.0\.1/i.test(siteUrl)) {
    return NextResponse.json(
      { error: 'IndexNow can only ping a live public HTTPS domain, not localhost.' },
      { status: 400 }
    );
  }

  const db = getStoreDb();
  const productPaths = db.products
    .filter((p) => p.isPublished && p.slug)
    .map((p) => `/products/${p.slug}`);

  const payload = buildIndexNowPayload(siteUrl, key, [...CORE_STATIC_PATHS, ...productPaths]);

  try {
    const response = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok && response.status !== 202) {
      const errorText = await response.text().catch(() => '');
      return NextResponse.json(
        {
          error: `IndexNow returned HTTP ${response.status}.`,
          detail: errorText.slice(0, 200),
          submittedCount: payload.urlList.length,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      status: response.status,
      submittedCount: payload.urlList.length,
      host: payload.host,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Failed to reach IndexNow API.',
      },
      { status: 502 }
    );
  }
}
