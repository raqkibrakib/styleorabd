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
  truncateMetaDescription,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';

const TOP_LEVEL_COLLECTION_SLUGS = new Set([
  'new-arrivals',
  'best-sellers',
  'trending',
  'men',
  'women',
  'kids',
  'boys',
  'girls',
  't-shirts',
  'shirts',
  'jeans-pants',
  'hoodies-jackets',
  'panjabi',
]);

const COLLECTION_META: Record<string, { title: string; subtitle: string }> = {
  'new-arrivals': {
    title: 'New Arrivals',
    subtitle: 'Fresh off the Dhaka atelier cutting table — breathable linens, shirts, and seasonal essentials.',
  },
  'best-sellers': {
    title: 'Best Sellers',
    subtitle: 'Our highest-rated, most reordered silhouettes loved by shoppers across Bangladesh.',
  },
  trending: {
    title: 'Trending Now',
    subtitle: 'Most sought-after streetwear, monochrome tunics, and festive Panjabis this week.',
  },
  men: {
    title: "Men's Collection",
    subtitle: 'Tailored Oxford shirts, heritage cotton-silk Panjabis, selvedge denim, and heavyweight tees.',
  },
  women: {
    title: "Women's Collection",
    subtitle: 'Contemporary modest linens, tailored studio blazers, and effortless co-ord sets.',
  },
  kids: {
    title: "Kids' Collection",
    subtitle: '100% organic GOTS-certified cotton outfits crafted gently for ages 2Y to 6Y.',
  },
  boys: {
    title: "Boys' Collection",
    subtitle: 'Durable organic denim, breathable summer co-ords, and everyday cotton playwear (2Y–6Y).',
  },
  girls: {
    title: "Girls' Collection",
    subtitle: 'Soft pastel jersey sets, embroidered skirts, and playful cotton essentials (2Y–6Y).',
  },
  't-shirts': {
    title: 'T-Shirts Collection',
    subtitle: '220 GSM extra-long staple cotton crewneck tees engineered for tropical comfort.',
  },
  shirts: {
    title: 'Shirts Collection',
    subtitle: 'Crisp enzyme-washed Oxford and relaxed linen button-downs for office and evening wear.',
  },
  'jeans-pants': {
    title: 'Jeans & Pants',
    subtitle: 'Stretch selvedge denim, tapered chinos, and wide-leg pleated trousers.',
  },
  'hoodies-jackets': {
    title: 'Hoodies & Jackets',
    subtitle: '420 GSM French terry hoodies and structured 13oz indigo denim outerwear.',
  },
  panjabi: {
    title: 'Panjabi Collection',
    subtitle: 'Hand-embroidered Dhaka loom cotton-silk Panjabis crafted for Eid and celebrations.',
  },
  offers: {
    title: 'Special Offers',
    subtitle: 'Seasonal markdowns and curated wardrobe essentials with instant savings.',
  },
};

function getCollectionPath(slug: string): string {
  return TOP_LEVEL_COLLECTION_SLUGS.has(slug) ? `/${slug}` : `/collections/${slug}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const meta = COLLECTION_META[slug] || {
    title: `${slug.replace(/-/g, ' ')} Collection`,
    subtitle: 'Shop curated fashion online across Bangladesh on STYLEORA.',
  };
  const siteUrl = getSiteUrl();
  const title = `${meta.title} | STYLEORA Bangladesh`;
  const description = truncateMetaDescription(meta.subtitle);
  const canonicalUrl = absoluteUrl(getCollectionPath(slug), siteUrl);

  const slugLabel = slug.replace(/-/g, ' ');
  return {
    title,
    description,
    keywords: [
      meta.title,
      `${slugLabel} Bangladesh`,
      `${slugLabel} online Dhaka`,
      `buy ${slugLabel} BD`,
      'STYLEORA',
      'fashion store Bangladesh',
      'bKash Nagad COD fashion',
      'অনলাইন ফ্যাশন বাংলাদেশ',
    ],
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: 'STYLEORA',
      type: 'website',
      images: [{ url: absoluteUrl('/images/hero_cartoon_women.jpg', siteUrl), alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [absoluteUrl('/images/hero_cartoon_women.jpg', siteUrl)],
    },
  };
}

export default async function CollectionSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = getStoreDb();
  const meta = COLLECTION_META[slug] || {
    title: slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    subtitle: 'Shop curated fashion silhouettes delivered across all 64 districts of Bangladesh.',
  };
  const products = filterProducts(db.products, { collection: slug });
  const siteUrl = getSiteUrl();
  const path = getCollectionPath(slug);

  return (
    <>
      <JsonLd data={buildItemListJsonLd(meta.title, products, siteUrl)} />
      <JsonLd
        data={buildBreadcrumbJsonLd(
          [
            { name: 'Home', path: '/' },
            { name: meta.title, path },
          ],
          siteUrl
        )}
      />
      <CatalogBrowser
        title={meta.title}
        subtitle={meta.subtitle}
        initialProducts={products}
        categories={db.categories.filter((c) => c.isActive)}
        lockedCollection={slug}
      />
    </>
  );
}
