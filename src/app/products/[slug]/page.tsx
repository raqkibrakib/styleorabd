import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getStoreDb } from '@/lib/server/store';
import { ProductDetailClient } from '@/components/ProductDetailClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const db = getStoreDb();
  const product = db.products.find((p) => p.slug === slug && p.isPublished);
  if (!product) return { title: 'Product Not Found | STYLEORA' };
  return {
    title: product.seoTitle || `${product.name} | STYLEORA Bangladesh`,
    description: product.seoDescription || product.shortDescription,
    openGraph: {
      title: product.seoTitle || product.name,
      description: product.shortDescription,
      images: [product.mainImageUrl],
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

  return (
    <ProductDetailClient
      product={product}
      initialReviews={reviews}
      relatedProducts={related}
      allCatalog={publishedCatalog}
    />
  );
}
