import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser, hasRole } from '@/lib/server/auth';
import { getStoreDb } from '@/lib/server/store';
import { getSiteUrl } from '@/lib/seo';
import {
  computeSeoAudit,
  resolveEffectiveSeoConfig,
  sanitizeIndexNowKey,
} from '@/lib/seo-integrations';
import { summarizeSiteAnalytics } from '@/lib/analytics';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!hasRole(user, ['super_admin', 'admin'])) {
    return NextResponse.json({ error: 'Admin authorization required.' }, { status: 403 });
  }

  const rawRange = Number(req.nextUrl.searchParams.get('range') || 14);
  const rangeDays = [7, 14, 30].includes(rawRange) ? rawRange : 14;

  const db = getStoreDb();
  const siteUrl = getSiteUrl();
  const indexNowConfigured = Boolean(sanitizeIndexNowKey(process.env.INDEXNOW_KEY));
  const audit = computeSeoAudit({
    settings: db.settings,
    products: db.products,
    indexNowConfigured,
    siteUrl,
  });
  const effective = resolveEffectiveSeoConfig(db.settings);
  const analytics = summarizeSiteAnalytics({
    state: db.siteAnalytics,
    products: db.products,
    orders: db.orders,
    rangeDays,
  });

  const publishedProducts = db.products.filter((p) => p.isPublished).length;
  const activeCategories = db.categories.filter((c) => c.isActive).length;
  const totalSitemapUrls = 24 + publishedProducts;

  return NextResponse.json({
    siteUrl,
    indexNowConfigured,
    audit,
    analytics,
    sitemapStats: {
      totalUrls: totalSitemapUrls,
      staticPages: 24,
      productPages: publishedProducts,
      categories: activeCategories,
    },
    settings: {
      seoTitle: db.settings.seoTitle || '',
      seoDescription: db.settings.seoDescription || '',
      seoKeywords: db.settings.seoKeywords || '',
      googleVerificationCode: db.settings.googleVerificationCode || '',
      bingVerificationCode: db.settings.bingVerificationCode || '',
      yandexVerificationCode: db.settings.yandexVerificationCode || '',
      gaMeasurementId: db.settings.gaMeasurementId || '',
      gtmId: db.settings.gtmId || '',
      metaPixelId: db.settings.metaPixelId || '',
      robotsIndexEnabled: db.settings.robotsIndexEnabled !== false,
    },
    effective,
    endpoints: {
      sitemap: `${siteUrl}/sitemap.xml`,
      robots: `${siteUrl}/robots.txt`,
      manifest: `${siteUrl}/manifest.webmanifest`,
      ogImage: `${siteUrl}/opengraph-image`,
      twitterImage: `${siteUrl}/twitter-image`,
    },
  });
}

