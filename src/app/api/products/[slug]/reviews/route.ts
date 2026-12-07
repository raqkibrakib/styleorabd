import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getStoreDb } from '@/lib/server/store';
import { getAuthenticatedUser } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

const reviewSchema = z.object({
  reviewerName: z.string().min(2).max(80).optional(),
  rating: z.number().int().min(1).max(5),
  title: z.string().min(2).max(120),
  comment: z.string().min(4).max(1500),
  imageUrls: z.array(z.string().max(2500000)).max(3).optional().default([]),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Please sign in to submit a product review.' }, { status: 401 });
  }

  const { slug } = await context.params;
  const db = getStoreDb();
  const product = db.products.find((p) => p.slug === slug || String(p.id) === slug);
  if (!product) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid review.' }, { status: 400 });
  }

  const matchingOrder = db.orders.find(
    (o) =>
      o.status === 'delivered' &&
      (o.userId === user.id || o.customerEmail.toLowerCase() === user.email.toLowerCase()) &&
      o.items.some((item) => item.productId === product.id)
  );

  const sanitizedPhotos = parsed.data.imageUrls
    .map((u) => u.trim())
    .filter((u) => u.startsWith('/') || u.startsWith('http://') || u.startsWith('https://') || u.startsWith('data:image/'))
    .slice(0, 3);

  const review = {
    id: ++db.seq.review,
    productId: product.id,
    productName: product.name,
    userId: user.id,
    orderId: matchingOrder?.id ?? null,
    reviewerName: parsed.data.reviewerName?.trim() || user.fullName,
    rating: parsed.data.rating,
    title: parsed.data.title.trim(),
    comment: parsed.data.comment.trim(),
    imageUrls: sanitizedPhotos,
    isVerifiedPurchase: Boolean(matchingOrder),
    isApproved: true,
    createdAt: new Date().toISOString(),
  };

  db.reviews.unshift(review);

  const productReviews = db.reviews.filter((r) => r.productId === product.id && r.isApproved);
  product.reviewCount = productReviews.length;
  product.ratingAvg = Number(
    (productReviews.reduce((s, r) => s + r.rating, 0) / Math.max(1, productReviews.length)).toFixed(2)
  );

  return NextResponse.json({ review }, { status: 201 });
}
