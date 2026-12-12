import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getStoreDb } from '@/lib/server/store';
import {
  buildSessionCookieHeader,
  hashPassword,
  isAdminBootstrapAvailable,
  signSessionToken,
} from '@/lib/server/auth';
import type { ProfileUser } from '@/types/fashion';

export const dynamic = 'force-dynamic';

const claimSchema = z.object({
  fullName: z.string().min(2).max(100).optional().default('STYLEORA Store Owner'),
  email: z.string().email().optional().default('owner@styleora.bd'),
  pin: z.string().min(4).max(64),
});

export async function POST(req: NextRequest) {
  if (!isAdminBootstrapAvailable()) {
    return NextResponse.json(
      { error: 'Super Admin access is already configured and locked.' },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = claimSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Passcode must be at least 4 characters.' }, { status: 400 });
  }

  const db = getStoreDb();
  const emailLower = parsed.data.email.trim().toLowerCase();
  const hash = hashPassword(parsed.data.pin.trim());

  db.adminClaimed = true;
  db.adminPinHash = hash;

  const adminProfile: ProfileUser = {
    id: 'super-admin-uid',
    email: emailLower,
    fullName: parsed.data.fullName.trim(),
    phone: '+8801700000000',
    avatarUrl: '',
    preferredLang: 'en',
    role: 'super_admin',
    status: 'active',
    createdAt: new Date().toISOString(),
  };

  const existingIdx = db.profiles.findIndex((p) => p.role === 'super_admin' || p.email === emailLower);
  if (existingIdx >= 0) {
    db.profiles[existingIdx] = adminProfile;
  } else {
    db.profiles.unshift(adminProfile);
  }

  db.localCredentials.set(emailLower, {
    userId: adminProfile.id,
    email: emailLower,
    passwordHash: hash,
    role: 'super_admin',
    fullName: adminProfile.fullName,
    phone: adminProfile.phone,
  });

  const token = signSessionToken({
    id: adminProfile.id,
    email: adminProfile.email,
    fullName: adminProfile.fullName,
    role: 'super_admin',
  });

  const res = NextResponse.json({ user: adminProfile, token, claimed: true }, { status: 201 });
  res.headers.set('Set-Cookie', buildSessionCookieHeader(token, req));
  return res;
}
