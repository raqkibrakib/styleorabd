import type { MetadataRoute } from 'next';
import { getStoreDb } from '@/lib/server/store';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://styleora.bd';
  const db = getStoreDb();

  const staticRoutes = [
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
    '/track-order',
    '/about',
    '/contact',
    '/faq',
    '/privacy-policy',
    '/return-policy',
    '/shipping-policy',
    '/terms',
  ].map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date(),
  }));

  const productRoutes = db.products
    .filter((p) => p.isPublished)
    .map((p) => ({
      url: `${base}/products/${p.slug}`,
      lastModified: new Date(p.createdAt),
    }));

  return [...staticRoutes, ...productRoutes];
}
