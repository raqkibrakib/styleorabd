import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getStoreDb } from '@/lib/server/store';
import {
  buildSessionCookieHeader,
  signSessionToken,
  verifyAdminPin,
  verifyPassword,
} from '@/lib/server/auth';
import { createServerSupabaseClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import type { ProfileUser, UserRole } from '@/types/fashion';

export const dynamic = 'force-dynamic';

const loginSchema = z.union([
  z.object({
    mode: z.literal('admin_pin'),
    pin: z.string().min(4),
  }),
  z.object({
    mode: z.literal('password').optional(),
    email: z.string().email(),
    password: z.string().min(6),
  }),
]);

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter valid credentials.' }, { status: 400 });
  }

  const db = getStoreDb();

  if ('mode' in parsed.data && parsed.data.mode === 'admin_pin') {
    if (!verifyAdminPin(parsed.data.pin)) {
      return NextResponse.json({ error: 'Invalid Admin passcode.' }, { status: 401 });
    }

    let adminProfile = db.profiles.find((p) => p.role === 'super_admin');
    if (!adminProfile) {
      adminProfile = {
        id: 'super-admin-uid',
        email: 'owner@styleora.bd',
        fullName: 'STYLEORA Store Owner',
        phone: '+8801700000000',
        avatarUrl: '',
        preferredLang: 'en',
        role: 'super_admin',
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      db.profiles.unshift(adminProfile);
    }

    const token = signSessionToken({
      id: adminProfile.id,
      email: adminProfile.email,
      fullName: adminProfile.fullName,
      role: 'super_admin',
    });
    const res = NextResponse.json({ user: adminProfile, token });
    res.headers.set('Set-Cookie', buildSessionCookieHeader(token, req));
    return res;
  }

  const { email, password } = parsed.data as { email: string; password: string };
  const emailLower = email.trim().toLowerCase();

  // Try Supabase Auth when configured
  if (isSupabaseServerConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: emailLower,
          password,
        });
        if (data?.user) {
          const existing = db.profiles.find((p) => p.email.toLowerCase() === emailLower);
          const role: UserRole = existing?.role || 'customer';
          const user: ProfileUser = existing || {
            id: data.user.id,
            email: emailLower,
            fullName:
              (typeof data.user.user_metadata?.full_name === 'string' && data.user.user_metadata.full_name) ||
              emailLower.split('@')[0],
            phone: '',
            avatarUrl: '',
            preferredLang: 'en',
            role,
            status: 'active',
            createdAt: new Date().toISOString(),
          };
          if (!existing) db.profiles.push(user);
          const token = signSessionToken({
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            role: user.role,
          });
          const res = NextResponse.json({ user, token });
          res.headers.set('Set-Cookie', buildSessionCookieHeader(token, req));
          return res;
        }
        if (error && !db.localCredentials.has(emailLower)) {
          return NextResponse.json({ error: error.message }, { status: 401 });
        }
      }
    } catch {
      // fall through to local credential store
    }
  }

  const cred = db.localCredentials.get(emailLower);
  if (!cred || !verifyPassword(password, cred.passwordHash)) {
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  let profile = db.profiles.find((p) => p.id === cred.userId || p.email.toLowerCase() === emailLower);
  if (!profile) {
    profile = {
      id: cred.userId,
      email: cred.email,
      fullName: cred.fullName,
      phone: cred.phone,
      avatarUrl: '',
      preferredLang: 'en',
      role: cred.role,
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    db.profiles.push(profile);
  }

  if (profile.status === 'suspended') {
    return NextResponse.json({ error: 'Account is suspended. Contact STYLEORA support.' }, { status: 403 });
  }

  const token = signSessionToken({
    id: profile.id,
    email: profile.email,
    fullName: profile.fullName,
    role: profile.role,
  });
  const res = NextResponse.json({ user: profile, token });
  res.headers.set('Set-Cookie', buildSessionCookieHeader(token, req));
  return res;
}
