import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getStoreDb } from '@/lib/server/store';
import { ProductDetailClient } from '@/components/ProductDetailClient';
import { JsonLd } from '@/components/JsonLd';
import {
  absoluteUrl,
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  getSiteUrl,
  truncateMetaDescription,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const db = getStoreDb();
  const product = db.products.find((p) => p.slug === slug && p.isPublished);
  if (!product) {
    return {
      title: 'Product Not Found | STYLEORA',
      robots: { index: false, follow: false },
    };
  }
  const siteUrl = getSiteUrl();
  const title = product.seoTitle || `${product.name} | STYLEORA Bangladesh`;
  const description = truncateMetaDescription(
    product.seoDescription || product.shortDescription || product.description || product.name
  );
  const canonicalUrl = absoluteUrl(`/products/${product.slug}`, siteUrl);
  const imageUrl = absoluteUrl(product.mainImageUrl, siteUrl);

  const productKeywords = Array.from(
    new Set(
      [
        product.name,
        product.categoryName,
        product.audience ? `${product.audience} fashion Bangladesh` : '',
        product.material || '',
        `${product.name} price in Bangladesh`,
        `buy ${product.name} Dhaka`,
        product.brand || 'STYLEORA',
        'STYLEORA Bangladesh',
        'Cash on Delivery Bangladesh',
      ]
        .map((k) => k.trim())
        .filter(Boolean)
    )
  );

  return {
    title,
    description,
    keywords: productKeywords,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: 'STYLEORA',
      type: 'website',
      images: [{ url: imageUrl, alt: product.name }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = getStoreDb();
  const product = db.products.find((p) => p.slug === slug && p.isPublished);
  if (!product) notFound();

  const reviews = db.reviews
    .filter((r) => r.productId === product.id && r.isApproved)
    .sort((a, b) => b.id - a.id);

  const publishedCatalog = db.products.filter((p) => p.isPublished);
  const related = publishedCatalog
    .filter(
      (p) =>
        p.id !== product.id &&
        (p.categoryId === product.categoryId || p.audience === product.audience)
    )
    .slice(0, 4);

  const siteUrl = getSiteUrl();
  const productJsonLd = buildProductJsonLd(product, reviews, siteUrl);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: 'Home', path: '/' },
      { name: product.categoryName || 'Shop', path: product.categorySlug ? `/${product.categorySlug}` : '/shop' },
      { name: product.name, path: `/products/${product.slug}` },
    ],
    siteUrl
  );

  return (
    <>
      <JsonLd data={productJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <ProductDetailClient
        product={product}
        initialReviews={reviews}
        relatedProducts={related}
        allCatalog={publishedCatalog}
      />
    </>
  );
}
