import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient, isSupabaseServerConfigured } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const code = sp.get('code');
  const next = sp.get('next') || '/account';

  if (code && isSupabaseServerConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      if (supabase) {
        await supabase.auth.exchangeCodeForSession(code);
      }
    } catch {
      // ignore PKCE error and continue to safe redirect
    }
  }

  const safeNext = next.startsWith('/') ? next : '/account';
  return NextResponse.redirect(new URL(safeNext, req.nextUrl.origin));
}
