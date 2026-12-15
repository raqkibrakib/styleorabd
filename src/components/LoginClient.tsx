'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, ShieldCheck } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { BrandLogo } from '@/components/BrandLogo';
import { createBrowserSupabaseClient, isSupabaseClientConfigured } from '@/lib/supabase/client';
import { setAuthToken } from '@/lib/auth-client';

interface LoginClientProps {
  initialAdminBootstrap: boolean;
}

function LoginInner({ initialAdminBootstrap }: LoginClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '';

  const {
    lang,
    adminBootstrapAvailable,
    storeReady,
    setAuthSession,
    refreshSession,
    refreshStoreConfig,
    showToast,
  } = useStore();
  const canClaimAdmin = storeReady ? adminBootstrapAvailable : initialAdminBootstrap;

  const [tab, setTab] = useState<'customer' | 'admin'>(
    nextPath.startsWith('/admin') ? 'admin' : 'customer'
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminPin, setAdminPin] = useState('');
  const [claimName, setClaimName] = useState('STYLEORA Store Owner');
  const [claimEmail, setClaimEmail] = useState('owner@styleora.bd');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'password', email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data.error || (lang === 'bn' ? 'সাইন-ইন সফল হয়নি।' : 'Sign-in failed.')
        );
        return;
      }
      setAuthToken(data.token);
      if (data.user) {
        setAuthSession(data.user, data.token);
      }
      await Promise.all([refreshSession(data.token), refreshStoreConfig()]);
      showToast(
        lang === 'bn'
          ? `স্বাগতম, ${data.user.fullName}`
          : `Welcome back, ${data.user.fullName}`
      );
      if (nextPath && nextPath.startsWith('/')) {
        router.push(nextPath);
      } else if (['super_admin', 'admin'].includes(data.user.role)) {
        router.push('/admin');
      } else if (['delivery_staff', 'delivery_manager'].includes(data.user.role)) {
        router.push('/delivery');
      } else {
        router.push('/account');
      }
    } catch {
      setErrorMsg(lang === 'bn' ? 'নেটওয়ার্ক ত্রুটি হয়েছে।' : 'Network error signing in.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const endpoint = canClaimAdmin ? '/api/auth/admin-claim' : '/api/auth/login';
      const payload = canClaimAdmin
        ? { fullName: claimName, email: claimEmail, pin: adminPin }
        : { mode: 'admin_pin', pin: adminPin };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data.error || (lang === 'bn' ? 'অ্যাডমিন পিন সঠিক নয়।' : 'Admin authentication failed.')
        );
        return;
      }
      setAuthToken(data.token);
      if (data.user) {
        setAuthSession(data.user, data.token);
      }
      await Promise.all([refreshSession(data.token), refreshStoreConfig()]);
      showToast(
        canClaimAdmin
          ? lang === 'bn'
            ? 'স্টোর অ্যাডমিন অ্যাক্সেস সেটআপ সম্পন্ন!'
            : 'Super Admin console claimed.'
          : lang === 'bn'
          ? 'স্টোর অ্যাডমিন হিসেবে লগইন সম্পন্ন।'
          : 'Signed in as Store Admin.'
      );
      router.push(nextPath && nextPath.startsWith('/admin') ? nextPath : '/admin');
    } catch {
      setErrorMsg(lang === 'bn' ? 'নেটওয়ার্ক ত্রুটি।' : 'Network error.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleOAuth = async () => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          nextPath || '/account'
        )}`,
      },
    });
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <div className="rounded-3xl border border-[#F1DCE6] bg-white p-7 sm:p-9 shadow-sm space-y-6">
        <div className="text-center space-y-2 flex flex-col items-center">
          <BrandLogo variant="light" size="lg" showWordmark={false} />
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D70F64]">
            {lang === 'bn' ? 'স্টাইলোরা অ্যাকাউন্ট' : 'STYLEORA Account'}
          </p>
          <h1 className="font-editorial text-3xl font-bold text-[#111827]">
            {lang === 'bn' ? 'লগইন করুন' : 'Sign In'}
          </h1>
        </div>

        <div className="grid grid-cols-2 rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setTab('customer');
              setErrorMsg('');
            }}
            className={`py-2.5 rounded-xl transition-colors cursor-pointer ${
              tab === 'customer' ? 'bg-[#D70F64] text-white shadow-xs' : 'text-[#475569]'
            }`}
          >
            {lang === 'bn' ? 'ক্রেতা ও স্টাফ' : 'Customer & Staff'}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('admin');
              setErrorMsg('');
            }}
            className={`py-2.5 rounded-xl transition-colors cursor-pointer ${
              tab === 'admin' ? 'bg-[#D70F64] text-white shadow-xs' : 'text-[#475569]'
            }`}
          >
            {lang === 'bn' ? 'স্টোর অ্যাডমিন' : 'Store Admin'}
          </button>
        </div>

        {errorMsg ? (
          <p className="text-xs font-medium text-[#B80B54] rounded-2xl border border-[#D70F64]/40 bg-[#FFF5F9] px-3.5 py-2.5">
            {errorMsg}
          </p>
        ) : null}

        {tab === 'customer' ? (
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {lang === 'bn' ? 'ইমেইল ঠিকানা' : 'Email Address'}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-[#475569]">
                  {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
                </label>
                <Link href="/forgot-password" className="text-[11px] font-medium text-[#D70F64] hover:underline">
                  {lang === 'bn' ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
                </Link>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white py-3.5 text-xs uppercase tracking-[0.14em] font-extrabold shadow-sm disabled:opacity-60 transition-colors cursor-pointer"
            >
              {loading
                ? lang === 'bn'
                  ? 'লগইন হচ্ছে...'
                  : 'Signing In...'
                : lang === 'bn'
                ? 'লগইন করুন'
                : 'Sign In'}
            </button>

            {isSupabaseClientConfigured() ? (
              <button
                type="button"
                onClick={() => void handleGoogleOAuth()}
                className="w-full rounded-full border border-[#F1DCE6] py-3 text-xs uppercase tracking-wider font-bold text-[#111827] hover:border-[#D70F64] transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'গুগল দিয়ে লগইন করুন' : 'Continue with Google'}
              </button>
            ) : null}

            <p className="text-center text-xs text-[#475569] pt-2">
              {lang === 'bn' ? 'নতুন ক্রেতা?' : 'New to STYLEORA?'}{' '}
              <Link href="/register" className="text-[#D70F64] underline underline-offset-4 font-bold">
                {lang === 'bn' ? 'অ্যাকাউন্ট খুলুন' : 'Create an account'}
              </Link>
            </p>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-3.5 text-xs text-[#475569] flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#D70F64] shrink-0 mt-0.5" />
              <p>
                {canClaimAdmin
                  ? lang === 'bn'
                    ? 'প্রথমবার স্টোর সেটআপ: ১-ক্লিকে খুলুন (ডিফল্ট পিন: 2026) অথবা নিচে নতুন পাসকোড সেট করুন।'
                    : 'First-time setup: open in 1 click (default PIN: 2026) or set your own Super Admin passcode below.'
                  : lang === 'bn'
                  ? 'অ্যাডমিন প্যানেলে প্রবেশ করতে পাসকোড দিন (পরিবর্তন না করে থাকলে ডিফল্ট পিন: 2026)।'
                  : 'Enter your Store Admin passcode to access catalog, inventory, and orders (default PIN: 2026 unless changed).'}
              </p>
            </div>

            {canClaimAdmin ? (
              <button
                type="button"
                disabled={loading}
                onClick={async () => {
                  setErrorMsg('');
                  setLoading(true);
                  try {
                    const res = await fetch('/api/auth/admin-claim', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ fullName: claimName, email: claimEmail, pin: '2026' }),
                    });
                    const data = await res.json();
                    if (!res.ok) {
                      setErrorMsg(data.error || 'Admin setup failed.');
                      return;
                    }
                    setAuthToken(data.token);
                    if (data.user) setAuthSession(data.user, data.token);
                    await Promise.all([refreshSession(data.token), refreshStoreConfig()]);
                    showToast(
                      lang === 'bn'
                        ? 'অ্যাডমিন প্যানেল চালু হয়েছে (পিন: 2026)!'
                        : 'Admin console ready (PIN: 2026)!'
                    );
                    router.push(nextPath && nextPath.startsWith('/admin') ? nextPath : '/admin');
                  } catch {
                    setErrorMsg(lang === 'bn' ? 'নেটওয়ার্ক ত্রুটি।' : 'Network error.');
                  } finally {
                    setLoading(false);
                  }
                }}
                className="w-full rounded-full bg-[#111827] hover:bg-[#D70F64] text-white py-3.5 px-4 text-xs font-extrabold uppercase tracking-[0.12em] shadow-sm disabled:opacity-60 transition-colors cursor-pointer"
              >
                {lang === 'bn' ? '১-ক্লিকে অ্যাডমিন খুলুন (পিন: 2026)' : '1-Click Open Admin (PIN: 2026)'}
              </button>
            ) : null}

            <form onSubmit={handleAdminSubmit} className="space-y-4">

            {canClaimAdmin ? (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">
                    {lang === 'bn' ? 'স্টোর মালিকের নাম' : 'Owner Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={claimName}
                    onChange={(e) => setClaimName(e.target.value)}
                    className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">
                    {lang === 'bn' ? 'অ্যাডমিন ইমেইল' : 'Owner Email'}
                  </label>
                  <input
                    type="email"
                    required
                    value={claimEmail}
                    onChange={(e) => setClaimEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
                  />
                </div>
              </>
            ) : null}

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {canClaimAdmin
                  ? lang === 'bn'
                    ? 'নতুন অ্যাডমিন পাসকোড দিন (কমপক্ষে ৪ অক্ষর)'
                    : 'Create Admin Passcode (min 4 chars)'
                  : lang === 'bn'
                  ? 'অ্যাডমিন পাসকোড'
                  : 'Admin Passcode'}
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  minLength={4}
                  value={adminPin}
                  onChange={(e) => setAdminPin(e.target.value)}
                  placeholder={lang === 'bn' ? 'সিকিউর পাসকোড লিখুন' : 'Enter secure passcode'}
                  className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm font-mono outline-none focus:border-[#D70F64]"
                />
                <Lock className="w-3.5 h-3.5 text-[#D70F64] absolute right-3.5 top-3.5" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white py-3.5 text-xs uppercase tracking-[0.14em] font-extrabold shadow-sm disabled:opacity-60 transition-colors cursor-pointer"
            >
              {loading
                ? lang === 'bn'
                  ? 'যাচাই হচ্ছে...'
                  : 'Verifying...'
                : canClaimAdmin
                ? lang === 'bn'
                  ? 'অ্যাডমিন কনসোল চালু করুন'
                  : 'Claim Store Admin Console'
                : lang === 'bn'
                ? 'অ্যাডমিন প্যানেলে প্রবেশ করুন'
                : 'Enter Admin Console'}
            </button>
          </form>
        </div>
        )}
      </div>
    </div>
  );
}

export function LoginClient({ initialAdminBootstrap }: LoginClientProps) {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm">লোড হচ্ছে...</div>}>
      <LoginInner initialAdminBootstrap={initialAdminBootstrap} />
    </Suspense>
  );
}
