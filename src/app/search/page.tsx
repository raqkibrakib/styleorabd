import React from 'react';
import { filterProducts, getStoreDb } from '@/lib/server/store';
import { CatalogBrowser } from '@/components/CatalogBrowser';

export const dynamic = 'force-dynamic';

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const q = sp.q || '';
  const db = getStoreDb();
  const products = filterProducts(db.products, {});

  return (
    <CatalogBrowser
      title={q ? `Search: “${q}”` : 'Search Collection'}
      subtitle="Filter by size, color, category, or price in BDT across STYLEORA apparel."
      initialProducts={products}
      categories={db.categories.filter((c) => c.isActive)}
      initialSearch={q}
      isSearchPage
    />
  );
}
