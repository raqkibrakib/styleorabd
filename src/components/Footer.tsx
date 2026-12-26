'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Check, Facebook, Heart, Instagram, Mail, MessageCircle } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { BrandLogo } from '@/components/BrandLogo';

export function Footer() {
  const pathname = usePathname();
  const { lang, settings, showToast } = useStore();
  const hideFloatingHelp = pathname?.startsWith('/admin') || pathname?.startsWith('/delivery');
  const brandName = settings?.brandName || 'STYLEORA';
  const whatsapp = settings?.whatsappNumber || '8801700000000';

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Could not subscribe.');
      } else {
        setSubscribed(true);
        setEmail('');
        showToast(lang === 'bn' ? 'সফলভাবে সাবস্ক্রাইব হয়েছে!' : 'Subscribed to STYLEORA drops!');
      }
    } catch {
      showToast('Network error subscribing.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="relative bg-white dark:bg-[#0B0F19] text-[#111827] dark:text-[#F1F5F9] no-print transition-colors duration-200">
      {/* Foodora Pink "Stay in Style" Newsletter Band */}
      <section className="relative bg-[#D70F64] text-white pt-10 pb-12 sm:py-12 overflow-hidden">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 flex flex-col lg:flex-row items-center justify-between gap-6 lg:gap-10">
          <div className="flex flex-col sm:flex-row items-center sm:items-baseline gap-3 sm:gap-5 text-center sm:text-left">
            <h2 className="font-script text-4xl sm:text-[42px] text-[#F9C823] leading-none shrink-0 drop-shadow-xs">
              {lang === 'bn' ? 'স্টাইলে থাকুন' : 'Stay in Style'}
            </h2>
            <p className="text-xs sm:text-sm text-white/95 max-w-xs leading-snug font-medium">
              {lang === 'bn'
                ? 'নতুন কালেকশন, এক্সক্লুসিভ অফার ও স্টাইল টিপস সবার আগে পান।'
                : 'Be the first to know about new drops, exclusive offers & style tips.'}
            </p>
          </div>

          <div className="w-full max-w-lg flex items-center gap-4">
            {subscribed ? (
              <div className="w-full bg-white/15 border border-white/30 rounded-full px-6 py-3 flex items-center justify-center gap-2 text-sm font-semibold text-[#F9C823]">
                <Check className="w-4 h-4" />
                {lang === 'bn' ? 'নিউজলেটারে যুক্ত হয়েছেন' : 'You are on the VIP drop list!'}
              </div>
            ) : (
              <form
                onSubmit={handleSubscribe}
                className="w-full bg-white rounded-full p-1.5 flex items-center shadow-md"
              >
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={lang === 'bn' ? 'আপনার ইমেইল লিখুন' : 'Enter your email'}
                  className="flex-1 bg-transparent px-4 py-2 text-sm text-[#111827] placeholder:text-[#64748B] outline-none min-w-0"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-[#111827] hover:bg-[#B80B54] text-white px-6 py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider transition-colors shrink-0 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Joining...' : lang === 'bn' ? 'সাবস্ক্রাইব' : 'SUBSCRIBE'}
                </button>
              </form>
            )}

            <div className="hidden xl:flex items-center justify-center w-12 h-12 rounded-2xl bg-white/15 border border-white/25 -rotate-6 shrink-0">
              <Mail className="w-6 h-6 text-[#F9C823]" />
            </div>
          </div>
        </div>

        {/* Crisp bottom wave curve */}
        <svg
          viewBox="0 0 1440 28"
          preserveAspectRatio="none"
          className="absolute bottom-0 left-0 w-full h-4 sm:h-6 text-white dark:text-[#0B0F19] fill-current pointer-events-none transition-colors duration-200"
          aria-hidden="true"
        >
          <path d="M0,18 C240,32 480,4 720,16 C960,28 1200,6 1440,18 L1440,28 L0,28 Z" />
        </svg>
      </section>

      {/* Clean Minimalist Footer Links Bar */}
      <div className="bg-white dark:bg-[#0B0F19] border-b border-[#F1DCE6] dark:border-[#1E293B] transition-colors duration-200">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-5 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram"
              className="w-8 h-8 rounded-full border border-[#F1DCE6] flex items-center justify-center text-[#475569] hover:border-[#D70F64] hover:text-[#D70F64] transition-colors"
            >
              <Instagram className="w-4 h-4" />
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noreferrer"
              aria-label="Facebook"
              className="w-8 h-8 rounded-full border border-[#F1DCE6] flex items-center justify-center text-[#475569] hover:border-[#D70F64] hover:text-[#D70F64] transition-colors"
            >
              <Facebook className="w-4 h-4" />
            </a>
            <a
              href={`https://wa.me/${whatsapp.replace(/[^\d]/g, '')}`}
              target="_blank"
              rel="noreferrer"
              aria-label="WhatsApp"
              className="w-8 h-8 rounded-full border border-[#F1DCE6] flex items-center justify-center text-[#475569] hover:border-[#D70F64] hover:text-[#D70F64] transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
            </a>
            <Link href="/" aria-label={brandName} className="ml-1.5 group inline-flex items-center">
              <BrandLogo brandName={brandName} variant="light" size="sm" />
            </Link>
          </div>

          <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">
            <Link href="/about" className="hover:text-[#D70F64] transition-colors">
              {lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About Us'}
            </Link>
            <Link href="/contact" className="hover:text-[#D70F64] transition-colors">
              {lang === 'bn' ? 'যোগাযোগ' : 'Contact'}
            </Link>
            <Link href="/faq" className="hover:text-[#D70F64] transition-colors">
              {lang === 'bn' ? 'প্রশ্নোত্তর' : 'FAQs'}
            </Link>
            <Link href="/shipping-policy" className="hover:text-[#D70F64] transition-colors">
              {lang === 'bn' ? 'ডেলিভারি' : 'Shipping'}
            </Link>
            <Link href="/return-policy" className="hover:text-[#D70F64] transition-colors">
              {lang === 'bn' ? 'রিটার্ন নীতি' : 'Returns'}
            </Link>
            <Link href="/privacy-policy" className="hover:text-[#D70F64] transition-colors">
              {lang === 'bn' ? 'গোপনীয়তা' : 'Privacy'}
            </Link>
            <Link href="/terms" className="hover:text-[#D70F64] transition-colors">
              {lang === 'bn' ? 'শর্তাবলি' : 'Terms'}
            </Link>
            <Link href="/track-order" className="hover:text-[#D70F64] transition-colors">
              {lang === 'bn' ? 'অর্ডার ট্র্যাক' : 'Track Order'}
            </Link>
            <Link href="/admin" className="font-bold text-[#D70F64] hover:underline">
              {lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin'}
            </Link>
          </nav>

          <Link
            href="/account?tab=wishlist"
            aria-label="My Wishlist"
            className="w-9 h-9 rounded-full bg-[#FFF5F9] flex items-center justify-center text-[#D70F64] hover:bg-[#D70F64] hover:text-white transition-colors"
            title={lang === 'bn' ? 'উইশলিস্ট' : 'Saved Wishlist'}
          >
            <Heart className="w-4 h-4 fill-current" />
          </Link>
        </div>
      </div>

      {/* Sub-footer BD info & payment badges */}
      <div className="bg-[#FFF5F9] dark:bg-[#111827] transition-colors duration-200">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 sm:pr-44 pt-3.5 pb-24 sm:pb-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left text-[11px] text-[#475569] dark:text-[#94A3B8]">
          <p>
            © {new Date().getFullYear()} {brandName}{' '}
            {lang === 'bn' ? 'বাংলাদেশ' : 'Bangladesh'} ·{' '}
            {lang === 'bn'
              ? settings?.storeAddressBn || '১০০% অনলাইন ফ্যাশন শপ · ৬৪ জেলায় হোম ডেলিভারি'
              : settings?.storeAddress || '100% Online Store · Delivery Across All 64 Districts'}
          </p>
          <div className="flex flex-wrap items-center gap-3 font-mono uppercase tracking-wider">
            <span>{lang === 'bn' ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery'}</span>
            <span>·</span>
            <span>{lang === 'bn' ? 'বিকাশ' : 'bKash'}</span>
            <span>·</span>
            <span>{lang === 'bn' ? 'নগদ' : 'Nagad'}</span>
            <span>·</span>
            <span>{lang === 'bn' ? 'রকেট' : 'Rocket'}</span>
            <span>·</span>
            <span>{lang === 'bn' ? 'উপায়' : 'Upay'}</span>
            <span>·</span>
            <span>SSLCommerz</span>
          </div>
        </div>
      </div>

      {/* WhatsApp Style Help Pill positioned bottom-right on storefront pages only */}
      {!hideFloatingHelp ? (
        <a
          href={`https://wa.me/${whatsapp.replace(/[^\d]/g, '')}`}
          target="_blank"
          rel="noreferrer"
          aria-label="Chat on WhatsApp"
          className="fixed bottom-3.5 right-3 lg:bottom-5 lg:right-5 z-30 inline-flex items-center justify-center gap-2 rounded-full bg-[#D70F64] text-white w-11 h-11 lg:w-auto lg:h-auto lg:px-4 lg:py-2.5 text-xs font-bold shadow-lg hover:bg-[#B80B54] transition-colors"
        >
          <MessageCircle className="w-4 h-4 text-[#F9C823]" />
          <span className="hidden lg:inline">
            {lang === 'bn' ? 'হোয়াটসঅ্যাপ হেল্প' : 'WhatsApp Help'}
          </span>
        </a>
      ) : null}
    </footer>
  );
}
