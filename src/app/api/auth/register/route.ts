import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getStoreDb } from '@/lib/server/store';
import { buildSessionCookieHeader, hashPassword, signSessionToken } from '@/lib/server/auth';
import { validateBangladeshPhone } from '@/lib/bangladesh';
import { createServerSupabaseClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import type { ProfileUser } from '@/types/fashion';

export const dynamic = 'force-dynamic';

const registerSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().min(10).max(20),
  password: z.string().min(8).max(100),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' }, { status: 400 });
  }

  const phoneCheck = validateBangladeshPhone(parsed.data.phone);
  if (!phoneCheck.valid) {
    return NextResponse.json({ error: phoneCheck.error }, { status: 400 });
  }

  const db = getStoreDb();
  const emailLower = parsed.data.email.trim().toLowerCase();

  if (db.localCredentials.has(emailLower) || db.profiles.some((p) => p.email.toLowerCase() === emailLower)) {
    return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
  }

  let userId = `cust-${crypto.randomUUID()}`;

  if (isSupabaseServerConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      if (supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: emailLower,
          password: parsed.data.password,
          options: {
            data: {
              full_name: parsed.data.fullName.trim(),
              phone: phoneCheck.normalized,
            },
          },
        });
        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
        if (data?.user?.id) {
          userId = data.user.id;
        }
      }
    } catch {
      // fall back to local store account
    }
  }

  const profile: ProfileUser = {
    id: userId,
    email: emailLower,
    fullName: parsed.data.fullName.trim(),
    phone: phoneCheck.normalized,
    avatarUrl: '',
    preferredLang: 'en',
    role: 'customer',
    status: 'active',
    createdAt: new Date().toISOString(),
  };

  db.profiles.push(profile);
  db.localCredentials.set(emailLower, {
    userId,
    email: emailLower,
    passwordHash: hashPassword(parsed.data.password),
    role: 'customer',
    fullName: profile.fullName,
    phone: profile.phone,
  });

  const token = signSessionToken({
    id: profile.id,
    email: profile.email,
    fullName: profile.fullName,
    role: 'customer',
  });

  const res = NextResponse.json({ user: profile, token }, { status: 201 });
  res.headers.set('Set-Cookie', buildSessionCookieHeader(token, req));
  return res;
}
