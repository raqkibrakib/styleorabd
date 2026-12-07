import { NextResponse } from 'next/server';
import { createAdminSupabaseClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { isSupabaseServerConfigured } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const clientConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const serverConfigured = isSupabaseServerConfigured();
  const adminConfigured = isSupabaseAdminConfigured();

  let dbConnected = false;
  let storageBuckets: string[] = [];

  if (adminConfigured) {
    const supa = createAdminSupabaseClient();
    if (supa) {
      const { error: dbErr } = await supa.from('store_settings').select('id').limit(1);
      if (!dbErr) {
        dbConnected = true;
      }
      const { data: buckets } = await supa.storage.listBuckets();
      if (Array.isArray(buckets)) {
        storageBuckets = buckets.map((b) => b.name);
      }
    }
  }

  return NextResponse.json({
    ok: true,
    framework: 'nextjs-app-router',
    vercelReady: true,
    supabase: {
      clientConfigured,
      serverConfigured,
      adminConfigured,
      dbConnected,
      storageBuckets,
    },
  });
}
