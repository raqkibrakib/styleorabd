import type { MetadataRoute } from 'next';
import { getStoreDb } from '@/lib/server/store';
import { getSiteUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const db = getStoreDb();
  const now = new Date();

  const highPriority = new Set(['', '/shop', '/new-arrivals', '/best-sellers', '/trending']);
  const categoryPaths = new Set([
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
  ]);

  const staticPaths = [
    '',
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

  const staticRoutes: MetadataRoute.Sitemap = staticPaths.map((path) => ({
    url: `${base}${path}`,
    lastModified: now,
    changeFrequency: highPriority.has(path)
      ? 'daily'
      : categoryPaths.has(path)
      ? 'weekly'
      : 'monthly',
    priority: path === '' ? 1 : highPriority.has(path) ? 0.9 : categoryPaths.has(path) ? 0.85 : 0.5,
  }));

  const productRoutes: MetadataRoute.Sitemap = db.products
    .filter((p) => p.isPublished)
    .map((p) => ({
      url: `${base}/products/${p.slug}`,
      lastModified: new Date(p.createdAt || now),
      changeFrequency: 'weekly',
      priority: 0.8,
    }));

  return [...staticRoutes, ...productRoutes];
}
