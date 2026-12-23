import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  const base = getSiteUrl();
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
