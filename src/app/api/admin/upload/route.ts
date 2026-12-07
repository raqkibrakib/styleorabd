import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser, hasRole } from '@/lib/server/auth';
import { createAdminSupabaseClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const ALLOWED_BUCKETS = new Set([
  'product-images',
  'product-gallery',
  'category-images',
  'homepage-banners',
  'customer-avatars',
  'review-photos',
]);

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  const formData = await req.formData().catch(() => null);
  const file = formData?.get('file');
  const requestedBucket = String(formData?.get('bucket') || 'product-images').trim();
  const bucket = ALLOWED_BUCKETS.has(requestedBucket) ? requestedBucket : 'product-images';

  if (bucket === 'customer-avatars' || bucket === 'review-photos') {
    if (!user) {
      return NextResponse.json({ error: 'Authentication required to upload photo.' }, { status: 401 });
    }
  } else if (!hasRole(user, ['super_admin', 'admin'])) {
    return NextResponse.json({ error: 'Admin access required for store asset upload.' }, { status: 403 });
  }

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'No image file provided.' }, { status: 400 });
  }

  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json(
      { error: 'Only JPG, PNG, WEBP, or AVIF images are allowed.' },
      { status: 400 }
    );
  }

  const maxBytes = bucket === 'homepage-banners' ? 8 * 1024 * 1024 : 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    return NextResponse.json(
      { error: `Image must be ${Math.round(maxBytes / (1024 * 1024))} MB or smaller.` },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const rawExt = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const ext = rawExt || 'jpg';
  const folderPrefix = bucket === 'customer-avatars' && user ? `${user.id}/` : '';
  const fileName = `${folderPrefix}${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;

  if (isSupabaseAdminConfigured()) {
    const supa = createAdminSupabaseClient();
    if (supa) {
      let uploadRes = await supa.storage.from(bucket).upload(fileName, buffer, {
        contentType: file.type,
        upsert: false,
      });

      // Automatically create public bucket if missing on fresh Supabase project
      if (uploadRes.error && /not found|does not exist/i.test(uploadRes.error.message)) {
        await supa.storage.createBucket(bucket, {
          public: true,
          fileSizeLimit: maxBytes,
          allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
        });
        uploadRes = await supa.storage.from(bucket).upload(fileName, buffer, {
          contentType: file.type,
          upsert: false,
        });
      }

      if (!uploadRes.error) {
        const { data } = supa.storage.from(bucket).getPublicUrl(fileName);
        return NextResponse.json(
          {
            url: data.publicUrl,
            storage: 'supabase',
            bucket,
            path: fileName,
          },
          { status: 201 }
        );
      }
    }
  }

  // Fallback when Supabase keys are not configured yet (keeps local & preview flows working cleanly)
  const dataUrl = `data:${file.type};base64,${buffer.toString('base64')}`;
  return NextResponse.json(
    {
      url: dataUrl,
      storage: 'inline-preview',
      bucket,
      path: fileName,
    },
    { status: 201 }
  );
}
