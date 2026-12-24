import React from 'react';
import type { Metadata } from 'next';
import { filterProducts, getStoreDb } from '@/lib/server/store';
import { CatalogBrowser } from '@/components/CatalogBrowser';
import { JsonLd } from '@/components/JsonLd';
import {
  absoluteUrl,
  buildBreadcrumbJsonLd,
  buildItemListJsonLd,
  getSiteUrl,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  const title = 'Shop All Fashion | STYLEORA Bangladesh';
  const description =
    'Browse the complete STYLEORA collection for men, women, and kids across Bangladesh with 24–48H Dhaka delivery, bKash, Nagad & Cash on Delivery.';
  const canonicalUrl = absoluteUrl('/shop', siteUrl);
  const imageUrl = absoluteUrl('/images/hero_cartoon_women.jpg', siteUrl);

  return {
    title,
    description,
    keywords: [
      'STYLEORA shop',
      'online fashion Bangladesh',
      'buy clothes online Dhaka',
      'menswear womenswear kids wear BD',
      'Cash on Delivery fashion Bangladesh',
      'অনলাইন শপ বাংলাদেশ',
      'জামাকাপড় কিনুন ঢাকা',
      'স্টাইলোরা',
    ],
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: 'STYLEORA',
      type: 'website',
      images: [{ url: imageUrl, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ discounted?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const db = getStoreDb();
  const products = filterProducts(db.products, { sort: 'bestseller' });
  const siteUrl = getSiteUrl();

  return (
    <>
      <JsonLd data={buildItemListJsonLd('All Products', products, siteUrl)} />
      <JsonLd
        data={buildBreadcrumbJsonLd(
          [
            { name: 'Home', path: '/' },
            { name: 'Shop', path: '/shop' },
          ],
          siteUrl
        )}
      />
      <CatalogBrowser
        title="All Products"
        subtitle="Explore the complete STYLEORA wardrobe for men, women, and kids across Bangladesh."
        initialProducts={products}
        categories={db.categories.filter((c) => c.isActive)}
        initialDiscountOnly={sp.discounted === 'true'}
        initialSearch={sp.q || ''}
        collectionKey="all"
      />
    </>
  );
}
