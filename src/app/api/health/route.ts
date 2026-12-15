import { NextResponse } from 'next/server';
import { createAdminSupabaseClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { isSupabaseServerConfigured } from '@/lib/supabase/server';
import { getStoreDb, getStoreStorageStats } from '@/lib/server/store';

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

  const db = getStoreDb();

  return NextResponse.json({
    ok: true,
    framework: 'nextjs-app-router',
    vercelReady: true,
    persistence: getStoreStorageStats(),
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    integrations: {
      activeApiKeys: db.apiKeys.filter((k) => k.isActive).length,
      activeWebhooks: db.webhooks.filter((w) => w.isActive).length,
      activeCouriers: db.courierIntegrations.filter((c) => c.enabled).length,
    },
    supabase: {
      clientConfigured,
      serverConfigured,
      adminConfigured,
      dbConnected,
      storageBuckets,
    },
  });
}
