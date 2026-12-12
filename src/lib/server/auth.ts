import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { createServerSupabaseClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { getStoreDb } from '@/lib/server/store';
import type { ProfileUser, UserRole } from '@/types/fashion';

export const SESSION_COOKIE_NAME = 'styleora_session';

declare global {
  var __styleoraEphemeralSecret: string | undefined;
}

function getSessionSecret(): string {
  if (process.env.SESSION_SIGNING_SECRET) {
    return process.env.SESSION_SIGNING_SECRET;
  }
  if (!globalThis.__styleoraEphemeralSecret) {
    globalThis.__styleoraEphemeralSecret = crypto
      .createHash('sha256')
      .update(`${process.cwd()}:styleora_local_signing_v1`)
      .digest('hex');
  }
  return globalThis.__styleoraEphemeralSecret;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function signSessionToken(payload: {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}): string {
  const body = Buffer.from(
    JSON.stringify({
      ...payload,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  return `sty.${body}.${sig}`;
}

export function verifySessionToken(token?: string | null): {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
} | null {
  if (!token || !token.startsWith('sty.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, body, sig] = parts;
  const expected = crypto.createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return {
      id: String(parsed.id),
      email: String(parsed.email),
      fullName: String(parsed.fullName),
      role: parsed.role as UserRole,
    };
  } catch {
    return null;
  }
}

export const DEFAULT_ADMIN_PIN = '2026';

export function isAdminBootstrapAvailable(): boolean {
  const envPin = (process.env.ADMIN_ACCESS_PIN || '').trim();
  if (envPin) return false;
  const db = getStoreDb();
  return !db.adminClaimed;
}

export function verifyAdminPin(pin: string): boolean {
  const clean = pin.trim();
  const envPin = (process.env.ADMIN_ACCESS_PIN || '').trim();
  if (envPin) {
    const a = Buffer.from(clean, 'utf8');
    const b = Buffer.from(envPin, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const db = getStoreDb();
  if (!db.adminClaimed || !db.adminPinHash) {
    return clean === DEFAULT_ADMIN_PIN;
  }
  return verifyPassword(clean, db.adminPinHash);
}

export async function getAuthenticatedUser(req?: NextRequest): Promise<ProfileUser | null> {
  const db = getStoreDb();

  // 1. Check Bearer header or local session cookie
  const authHeader = req?.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  const tokenUser = verifySessionToken(bearerToken || cookieToken);
  if (tokenUser) {
    const existing = db.profiles.find((p) => p.id === tokenUser.id || p.email.toLowerCase() === tokenUser.email.toLowerCase());
    if (existing) {
      if (existing.status === 'suspended') return null;
      return existing;
    }
    return {
      id: tokenUser.id,
      email: tokenUser.email,
      fullName: tokenUser.fullName,
      phone: '',
      avatarUrl: '',
      preferredLang: 'en',
      role: tokenUser.role,
      status: 'active',
      createdAt: new Date().toISOString(),
    };
  }

  // 2. Check Supabase SSR Session when configured
  if (isSupabaseServerConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      if (supabase) {
        const { data } = await supabase.auth.getUser();
        if (data?.user) {
          let role: UserRole = 'customer';
          let fullName =
            (typeof data.user.user_metadata?.full_name === 'string' && data.user.user_metadata.full_name) ||
            data.user.email?.split('@')[0] ||
            'STYLEORA Customer';
          let phone = '';

          const adminSupa = createAdminSupabaseClient();
          if (adminSupa) {
            const [{ data: roleRow }, { data: profileRow }] = await Promise.all([
              adminSupa.from('user_roles').select('role').eq('user_id', data.user.id).maybeSingle(),
              adminSupa.from('profiles').select('*').eq('id', data.user.id).maybeSingle(),
            ]);
            if (roleRow?.role) role = roleRow.role as UserRole;
            if (profileRow?.full_name) fullName = profileRow.full_name;
            if (profileRow?.phone) phone = profileRow.phone;
          }

          return {
            id: data.user.id,
            email: data.user.email || '',
            fullName,
            phone,
            avatarUrl: '',
            preferredLang: 'en',
            role,
            status: 'active',
            createdAt: data.user.created_at || new Date().toISOString(),
          };
        }
      }
    } catch {
      // ignore Supabase session read errors
    }
  }

  return null;
}

export function hasRole(user: ProfileUser | null, roles: UserRole[]): boolean {
  return Boolean(user && roles.includes(user.role));
}

function isHttpsRequest(req?: NextRequest): boolean {
  const proto = req?.headers.get('x-forwarded-proto') || '';
  const origin = req?.headers.get('origin') || '';
  const referer = req?.headers.get('referer') || '';
  const host = req?.headers.get('x-forwarded-host') || req?.headers.get('host') || '';
  return (
    proto.includes('https') ||
    origin.startsWith('https://') ||
    referer.startsWith('https://') ||
    host.includes('.run.app') ||
    process.env.NODE_ENV === 'production'
  );
}

export function buildSessionCookieHeader(token: string, req?: NextRequest): string {
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${60 * 60 * 24 * 7}`,
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

export function buildClearSessionCookieHeader(req?: NextRequest): string {
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}
