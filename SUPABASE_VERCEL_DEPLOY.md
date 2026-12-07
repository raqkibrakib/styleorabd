# STYLEORA — Next.js, Supabase & Vercel Deployment Guide

## 1. Create Supabase Project & Apply SQL Migrations

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and execute these migrations in order:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_and_storage.sql`
   - `supabase/migrations/003_seed_fashion.sql`
3. Verify tables, RLS policies, Realtime publication, and Storage buckets (`product-images`, `product-gallery`, `category-images`, `homepage-banners`, `customer-avatars`).
   - Note: `/api/admin/upload` also automatically provisions any missing public Storage bucket when uploading images with `SUPABASE_SERVICE_ROLE_KEY`.
4. In **Authentication -> Providers**, enable **Email** and **Google** and add `https://<your-vercel-domain>/auth/callback` to **Redirect URLs**.

## 2. Configure Super Admin

1. Register via `/register` or Google OAuth.
2. In Supabase SQL Editor, promote your user:
   ```sql
   UPDATE public.user_roles
   SET role = 'super_admin'
   WHERE user_id = (SELECT id FROM public.profiles WHERE email = 'your-email@example.com');
   ```
   Or set `ADMIN_ACCESS_PIN` in Vercel environment variables.

## 3. Deploy Next.js App Router on Vercel

`vercel.json` is preconfigured with `"framework": "nextjs"` and 30-second API route limits under `src/app/api/**/*.ts`.

Set these Environment Variables in **Vercel Project Settings**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_SITE_URL=https://your-domain.vercel.app
ADMIN_ACCESS_PIN=your-strong-admin-pin
SESSION_SIGNING_SECRET=your-random-32-byte-secret
```

Optional Bangladesh Payment Gateways:
- `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD`, `BKASH_SANDBOX`
- `NAGAD_MERCHANT_ID`, `NAGAD_PUBLIC_KEY`, `NAGAD_PRIVATE_KEY`, `NAGAD_SANDBOX`
- `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_SANDBOX`

After deploying, visit `/api/health` or **Admin Console -> Settings** to verify Supabase Database, Auth, and Storage connectivity.
