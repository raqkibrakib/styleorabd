import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo';
import { getStoreDb } from '@/lib/server/store';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const base = getSiteUrl();
  const indexingEnabled = getStoreDb().settings?.robotsIndexEnabled !== false;

  if (!indexingEnabled) {
    return {
      rules: [
        {
          userAgent: '*',
          disallow: '/',
        },
      ],
      host: base,
    };
  }

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin',
          '/delivery',
          '/api/',
          '/account',
          '/cart',
          '/checkout',
          '/login',
          '/register',
          '/forgot-password',
          '/auth',
        ],
      },
    ],
    host: base,
    sitemap: `${base}/sitemap.xml`,
  };
}
