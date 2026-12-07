'use client';

import React, { useState } from 'react';
import Link from 'next/link';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setMessage('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not send reset link.');
      } else {
        setMessage(data.message);
      }
    } catch {
      setErrorMsg('Network error requesting reset.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:py-20">
      <div className="border border-[#E5E3DC] bg-white p-7 sm:p-9 space-y-5">
        <div className="text-center space-y-1.5">
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#5C5B57]">Account Recovery</p>
          <h1 className="font-editorial text-3xl font-normal">Reset Password</h1>
          <p className="text-xs text-[#5C5B57]">
            Enter the email linked with your STYLEORA profile to receive reset instructions.
          </p>
        </div>

        {message ? (
          <p className="text-xs text-[#2F4F3E] border border-[#2F4F3E]/40 bg-emerald-50 px-3 py-2.5">
            {message}
          </p>
        ) : null}
        {errorMsg ? (
          <p className="text-xs text-[#9F1239] border border-[#9F1239]/40 bg-rose-50 px-3 py-2.5">
            {errorMsg}
          </p>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full border border-[#E5E3DC] px-3.5 py-2.5 text-sm outline-none focus:border-[#141413]"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#141413] text-white py-3.5 text-xs uppercase tracking-[0.14em] font-semibold"
          >
            {loading ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>

        <p className="text-center text-xs">
          <Link href="/login" className="underline text-[#5C5B57]">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
