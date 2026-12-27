'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ExternalLink,
  MapPin,
  Play,
  ShieldCheck,
  Shirt,
  ShoppingBag,
} from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { RevealSection } from '@/components/RevealSection';

export const ORDER_GUIDE_YOUTUBE_ID = '1saA4SQEltE';
export const ORDER_GUIDE_YOUTUBE_URL = `https://youtu.be/${ORDER_GUIDE_YOUTUBE_ID}`;
export const ORDER_GUIDE_EMBED_URL = `https://www.youtube-nocookie.com/embed/${ORDER_GUIDE_YOUTUBE_ID}?rel=0&modestbranding=1`;

export function OrderGuideVideoSection() {
  const { lang } = useStore();
  const isBn = lang === 'bn';
  const [playing, setPlaying] = useState(false);
  const [thumbSrc, setThumbSrc] = useState(
    `https://i.ytimg.com/vi/${ORDER_GUIDE_YOUTUBE_ID}/maxresdefault.jpg`
  );

  const steps = [
    {
      icon: MapPin,
      title: isBn ? 'লোকেশন ও লাইভ GPS' : 'Set Delivery Location',
      desc: isBn
        ? 'আপনার জেলা বা লাইভ GPS লোকেশন সিলেক্ট করে ডেলিভারি চার্জ দেখুন।'
        : 'Pick your district or live GPS location to check delivery time.',
      tone: 'bg-[#FFF0F6] text-[#D70F64] dark:bg-[#D70F64]/15 dark:text-[#FF7EB3]',
    },
    {
      icon: Shirt,
      title: isBn ? 'পোশাক, রঙ ও সাইজ' : 'Select Style, Color & Size',
      desc: isBn
        ? 'প্রোডাক্ট কার্ড থেকে পছন্দের রঙ ও সাইজ বেছে ব্যাগে যোগ করুন।'
        : 'Choose your favorite color and size right from the product page.',
      tone: 'bg-[#EEF6FF] text-[#2563EB] dark:bg-[#3B82F6]/15 dark:text-[#93C5FD]',
    },
    {
      icon: ShoppingBag,
      title: isBn ? 'কার্ট ও কুপন STYLE15' : 'Apply Coupon STYLE15',
      desc: isBn
        ? 'চেকআউটে STYLE15 ব্যবহার করে সাথে সাথে বিশেষ ছাড় উপভোগ করুন।'
        : 'Use code STYLE15 at checkout for an instant member discount.',
      tone: 'bg-[#FFF7E6] text-[#B45309] dark:bg-[#F59E0B]/15 dark:text-[#FCD34D]',
    },
    {
      icon: ShieldCheck,
      title: isBn ? 'সহজ ও নিরাপদ পেমেন্ট' : 'Cash on Delivery & MFS',
      desc: isBn
        ? 'ক্যাশ অন ডেলিভারি অথবা বিকাশ, নগদ, রকেট ও উপায়-এ পেমেন্ট করুন।'
        : 'Confirm with COD, bKash, Nagad, Rocket, or Upay across 64 districts.',
      tone: 'bg-[#ECFDF5] text-[#059669] dark:bg-[#10B981]/15 dark:text-[#6EE7B7]',
    },
  ];

  const videoJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: 'STYLEORA বাংলাদেশ — কীভাবে অর্ডার করবেন (Bangla Order Guide)',
    description:
      'Step-by-step HD Bangla tutorial showing how to select location, choose outfit size and color, apply coupon STYLE15, and place an order on STYLEORA Bangladesh.',
    thumbnailUrl: [
      `https://i.ytimg.com/vi/${ORDER_GUIDE_YOUTUBE_ID}/maxresdefault.jpg`,
      `https://i.ytimg.com/vi/${ORDER_GUIDE_YOUTUBE_ID}/hqdefault.jpg`,
    ],
    uploadDate: '2026-12-26',
    duration: 'PT1M13S',
    embedUrl: ORDER_GUIDE_EMBED_URL,
    contentUrl: ORDER_GUIDE_YOUTUBE_URL,
  };

  return (
    <RevealSection>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(videoJsonLd) }}
      />
      <div className="relative overflow-hidden rounded-[26px] border border-[#F1DCE6] dark:border-white/10 bg-gradient-to-br from-[#FFF9FC] via-white to-[#F7FBFF] dark:from-[#131A2A] dark:via-[#111827] dark:to-[#171B2C] p-5 sm:p-7 lg:p-8 shadow-[0_14px_40px_-24px_rgba(215,15,100,0.22)] dark:shadow-[0_18px_46px_-26px_rgba(0,0,0,0.7)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-[#D70F64]/10 blur-3xl dark:bg-[#D70F64]/15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-20 h-60 w-60 rounded-full bg-[#F9C823]/15 blur-3xl dark:bg-[#3B82F6]/10"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          {/* Left: Lazy-loading 16:9 YouTube Facade */}
          <div className="lg:col-span-7">
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[#EBCAD8] dark:border-white/15 bg-[#0F172A] shadow-xl">
              {playing ? (
                <iframe
                  src={`${ORDER_GUIDE_EMBED_URL}&autoplay=1`}
                  title={
                    isBn
                      ? 'STYLEORA কীভাবে অর্ডার করবেন ভিডিও গাইড'
                      : 'How to order on STYLEORA video guide'
                  }
                  className="absolute inset-0 h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setPlaying(true)}
                  aria-label={
                    isBn
                      ? 'কীভাবে অর্ডার করবেন ভিডিও চালু করুন'
                      : 'Play how to order video'
                  }
                  className="group relative block h-full w-full cursor-pointer text-left"
                >
                  <img
                    src={thumbSrc}
                    alt={
                      isBn
                        ? 'STYLEORA কীভাবে অর্ডার করবেন — বাংলা ভিডিও গাইড'
                        : 'STYLEORA How to Order — Bangla Video Guide'
                    }
                    onError={() => {
                      if (!thumbSrc.includes('hqdefault.jpg')) {
                        setThumbSrc(
                          `https://i.ytimg.com/vi/${ORDER_GUIDE_YOUTUBE_ID}/hqdefault.jpg`
                        );
                      }
                    }}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-black/15 transition-colors duration-300 group-hover:bg-black/25" />

                  <div className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-md bg-black/75 backdrop-blur-sm px-2.5 py-1 text-[11px] font-bold tracking-wide text-white border border-white/15 shadow-sm">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FF4D6D]" />
                    {isBn ? 'HD 1080p · ১:১৩' : 'HD 1080p · 1:13'}
                  </div>

                  <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-16 w-16 sm:h-[74px] sm:w-[74px] items-center justify-center rounded-full bg-[#D70F64] text-white shadow-[0_12px_36px_rgba(215,15,100,0.55)] ring-4 ring-white/90 transition-transform duration-300 group-hover:scale-110 group-hover:bg-[#B80B54]">
                    <Play className="h-7 w-7 sm:h-8 sm:w-8 fill-white ml-1" />
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Right: Heading, 4-Step Checklist & CTAs */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#D70F64] dark:text-[#FF7EB3]">
                {isBn ? 'ভিডিও টিউটোরিয়াল' : 'Video Walkthrough'}
              </p>
              <h2 className="mt-1.5 text-2xl sm:text-[28px] font-extrabold leading-tight tracking-tight text-[#111827] dark:text-white">
                {isBn
                  ? 'কীভাবে সহজে অর্ডার করবেন?'
                  : 'How to Order on STYLEORA'}
              </h2>
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                {isBn
                  ? 'নতুন গ্রাহক? লোকেশন সেট করা থেকে শুরু করে কুপন ব্যবহার ও পেমেন্ট—সব ধাপ দেখে নিন মাত্র ১ মিনিটে।'
                  : 'First time shopping with us? Follow every step from setting your location to checkout in just over a minute.'}
              </p>
            </div>

            <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              {steps.map((step, index) => {
                const Icon = step.icon;
                return (
                  <li
                    key={step.title}
                    className="flex items-start gap-3 rounded-xl border border-[#F2E2EA] dark:border-white/10 bg-white/80 dark:bg-white/[0.04] px-3.5 py-2.5"
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${step.tone}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-extrabold text-[#111827] dark:text-white">
                        <span className="mr-1.5 text-[#D70F64] dark:text-[#FF7EB3]">
                          {isBn ? ['১.', '২.', '৩.', '৪.'][index] : `${index + 1}.`}
                        </span>
                        {step.title}
                      </h3>
                      <p className="text-[11px] leading-snug text-[#475569] dark:text-[#94A3B8] mt-0.5">
                        {step.desc}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 rounded-xl bg-[#D70F64] hover:bg-[#B80B54] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-md shadow-[#D70F64]/25 transition-colors"
              >
                {isBn ? 'এখনই শপিং শুরু করুন' : 'Start Shopping Now'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={ORDER_GUIDE_YOUTUBE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6CDD8] dark:border-white/15 bg-white dark:bg-white/[0.06] hover:bg-[#FFF5F9] dark:hover:bg-white/[0.12] px-4 py-2.5 text-xs font-bold text-[#1E293B] dark:text-[#F1F5F9] transition-colors"
              >
                {isBn ? 'YouTube-এ দেখুন' : 'Watch on YouTube'}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </RevealSection>
  );
}
