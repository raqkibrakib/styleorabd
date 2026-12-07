import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://styleora.bd';
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/delivery', '/api/'],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
