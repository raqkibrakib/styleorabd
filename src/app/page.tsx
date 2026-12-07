import React from 'react';
import { getStoreDb } from '@/lib/server/store';
import { HomeClient } from '@/components/HomeClient';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const db = getStoreDb();
  const products = db.products.filter((p) => p.isPublished);
  const categories = db.categories.filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  const banners = db.banners.filter((b) => b.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  const reviews = db.reviews.filter((r) => r.isApproved);

  return (
    <HomeClient
      initialProducts={products}
      initialCategories={categories}
      initialBanners={banners}
      initialReviews={reviews}
    />
  );
}
