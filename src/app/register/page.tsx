'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStore } from '@/components/StoreProvider';
import { BrandLogo } from '@/components/BrandLogo';
import { setAuthToken } from '@/lib/auth-client';

export default function RegisterPage() {
  const router = useRouter();
  const { lang, refreshSession, showToast } = useStore();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data.error ||
            (lang === 'bn' ? 'অ্যাকাউন্ট তৈরি করা যায়নি।' : 'Could not create account.')
        );
        return;
      }
      setAuthToken(data.token);
      await refreshSession();
      showToast(
        lang === 'bn'
          ? 'অ্যাকাউন্ট তৈরি সম্পন্ন! STYLEORA-তে স্বাগতম।'
          : 'Account created! Welcome to STYLEORA.'
      );
      router.push('/account');
    } catch {
      setErrorMsg(
        lang === 'bn' ? 'অ্যাকাউন্ট তৈরিতে নেটওয়ার্ক ত্রুটি।' : 'Network error creating account.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <div className="rounded-3xl border border-[#F1DCE6] bg-white p-7 sm:p-9 shadow-sm space-y-6">
        <div className="text-center space-y-2 flex flex-col items-center">
          <BrandLogo variant="light" size="lg" showWordmark={false} />
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D70F64]">
            {lang === 'bn' ? 'স্টাইলোরায় যোগ দিন' : 'Join STYLEORA'}
          </p>
          <h1 className="font-editorial text-3xl font-bold text-[#111827]">
            {lang === 'bn' ? 'নতুন অ্যাকাউন্ট খুলুন' : 'Create Account'}
          </h1>
          <p className="text-xs text-[#475569]">
            {lang === 'bn'
              ? 'সহজ অর্ডার ট্র্যাকিং, ডেলিভারি ঠিকানা সংরক্ষণ এবং প্রথম অর্ডারে WELCOME500 ছাড়।'
              : 'Track orders, save Dhaka & nationwide addresses, and use WELCOME500 on your first purchase.'}
          </p>
        </div>

        {errorMsg ? (
          <p className="text-xs font-medium text-[#B80B54] rounded-2xl border border-[#D70F64]/40 bg-[#FFF5F9] px-3.5 py-2.5">
            {errorMsg}
          </p>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              {lang === 'bn' ? 'পুরো নাম *' : 'Full Name *'}
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={lang === 'bn' ? 'সাদিয়া আফরিন' : 'Sadia Afrin'}
              className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              {lang === 'bn' ? 'ইমেইল ঠিকানা *' : 'Email Address *'}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="sadia@example.com"
              className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              {lang === 'bn' ? 'বাংলাদেশ মোবাইল নম্বর *' : 'Bangladesh Phone *'}
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01712345678"
              className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm font-mono outline-none focus:border-[#D70F64]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              {lang === 'bn' ? 'পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর) *' : 'Password (min 8 characters) *'}
            </label>
            <input
              type="password"
              required
              minLength={8}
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
                ? 'তৈরি হচ্ছে...'
                : 'Creating Account...'
              : lang === 'bn'
              ? 'অ্যাকাউন্ট তৈরি করুন'
              : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-xs text-[#475569]">
          {lang === 'bn' ? 'ইতিমধ্যে অ্যাকাউন্ট আছে?' : 'Already registered?'}{' '}
          <Link href="/login" className="text-[#D70F64] underline underline-offset-4 font-bold">
            {lang === 'bn' ? 'লগইন করুন' : 'Sign in'}
          </Link>
        </p>
      </div>
    </div>
  );
}
