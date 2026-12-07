import { NextRequest, NextResponse } from 'next/server';
import {
  buildClearSessionCookieHeader,
  getAuthenticatedUser,
  isAdminBootstrapAvailable,
} from '@/lib/server/auth';
import { getStoreDb } from '@/lib/server/store';
import { createServerSupabaseClient, isSupabaseServerConfigured } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  const db = getStoreDb();

  const wishlist = user ? db.wishlists.get(user.id) || [] : [];
  const notifications = user
    ? db.notifications.filter(
        (n) =>
          n.userId === user.id ||
          (['super_admin', 'admin'].includes(user.role) && n.targetRole === 'admin')
      )
    : [];

  return NextResponse.json({
    user,
    wishlist,
    notifications: notifications.slice(0, 20),
    adminBootstrapAvailable: isAdminBootstrapAvailable(),
  });
}

export async function DELETE(req: NextRequest) {
  if (isSupabaseServerConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      if (supabase) await supabase.auth.signOut();
    } catch {
      // ignore Supabase signout failure
    }
  }

  const res = NextResponse.json({ signedOut: true });
  res.headers.set('Set-Cookie', buildClearSessionCookieHeader(req));
  return res;
}
