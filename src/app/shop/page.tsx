import React from 'react';
import { filterProducts, getStoreDb } from '@/lib/server/store';
import { CatalogBrowser } from '@/components/CatalogBrowser';

export const dynamic = 'force-dynamic';

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ discounted?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const db = getStoreDb();
  const products = filterProducts(db.products, { sort: 'bestseller' });

  return (
    <CatalogBrowser
      title="All Products"
      subtitle="Explore the complete STYLEORA wardrobe for men, women, and kids across Bangladesh."
      initialProducts={products}
      categories={db.categories.filter((c) => c.isActive)}
      initialDiscountOnly={sp.discounted === 'true'}
      initialSearch={sp.q || ''}
      collectionKey="all"
    />
  );
}
