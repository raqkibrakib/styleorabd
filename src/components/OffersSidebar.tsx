'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  List,
  ShoppingBag,
  Sparkles,
  Tag,
} from 'lucide-react';
import type { Product } from '@/types/fashion';
import { useStore } from '@/components/StoreProvider';
import { formatBdt, toBengaliDigits } from '@/lib/bangladesh';
import {
  computeOfferCountdown,
  formatCompactCountdown,
  formatCountdownUnit,
  type OfferCycleWindow,
  resolveOfferDeadlineMs,
} from '@/lib/offer-countdown';

interface PublicCoupon {
  id: number;
  code: string;
  title: string;
  titleBn: string;
  discountType: 'percentage' | 'fixed' | 'free_shipping';
  discountValue: number;
  minPurchaseBdt: number;
  maxDiscountBdt?: number | null;
  expiresAt?: string | null;
}

type OfferSlide =
  | {
      kind: 'voucher';
      id: string;
      coupon: PublicCoupon;
      imageUrl: string;
      exampleBill: number;
      exampleDiscount: number;
      exampleAfter: number;
      cycle: OfferCycleWindow;
    }
  | {
      kind: 'product';
      id: string;
      product: Product;
      originalPrice: number;
      salePrice: number;
      savingsBdt: number;
      discountPct: number;
      availableStock: number;
      cycle: OfferCycleWindow;
    };

const VOUCHER_CYCLES: OfferCycleWindow[] = ['dhaka_today', 'dhaka_2days', 'dhaka_tomorrow'];
const PRODUCT_CYCLES: OfferCycleWindow[] = [
  'dhaka_next_morning',
  'dhaka_next_noon',
  'dhaka_tomorrow_noon',
  'dhaka_3days',
  'dhaka_today',
];

const FALLBACK_COUPONS: PublicCoupon[] = [
  {
    id: 1,
    code: 'STYLE15',
    title: '15% off on orders above ৳2,000',
    titleBn: '২,০০০৳+ অর্ডারে ১৫% ছাড়',
    discountType: 'percentage',
    discountValue: 15,
    minPurchaseBdt: 2000,
    maxDiscountBdt: 800,
  },
  {
    id: 2,
    code: 'WELCOME500',
    title: '৳500 off on your first STYLEORA order',
    titleBn: 'প্রথম অর্ডারে ৫০০৳ ছাড়',
    discountType: 'fixed',
    discountValue: 500,
    minPurchaseBdt: 2500,
    maxDiscountBdt: 500,
  },
  {
    id: 3,
    code: 'DHAKAFREE',
    title: 'Free delivery on orders above ৳1,500',
    titleBn: '১,৫০০৳+ অর্ডারে ফ্রি ডেলিভারি',
    discountType: 'free_shipping',
    discountValue: 0,
    minPurchaseBdt: 1500,
    maxDiscountBdt: 150,
  },
];

const VOUCHER_BACKDROPS = [
  '/images/hero_cartoon_women.jpg',
  '/images/hero_panjabi_editorial.jpg',
  '/images/hero_cartoon_streetwear.jpg',
];

function computeExampleBill(coupon: PublicCoupon): {
  bill: number;
  discount: number;
  after: number;
} {
  const bill = Math.max(coupon.minPurchaseBdt || 1500, 1500);
  if (coupon.discountType === 'percentage') {
    const raw = Math.round((bill * coupon.discountValue) / 100);
    const capped =
      typeof coupon.maxDiscountBdt === 'number' && coupon.maxDiscountBdt > 0
        ? Math.min(raw, coupon.maxDiscountBdt)
        : raw;
    return { bill, discount: capped, after: Math.max(0, bill - capped) };
  }
  if (coupon.discountType === 'fixed') {
    const capped =
      typeof coupon.maxDiscountBdt === 'number' && coupon.maxDiscountBdt > 0
        ? Math.min(coupon.discountValue, coupon.maxDiscountBdt)
        : coupon.discountValue;
    return { bill, discount: capped, after: Math.max(0, bill - capped) };
  }
  const deliverySaving =
    typeof coupon.maxDiscountBdt === 'number' && coupon.maxDiscountBdt > 0
      ? coupon.maxDiscountBdt
      : 120;
  return { bill, discount: deliverySaving, after: bill };
}

export function OffersSidebar({ products }: { products: Product[] }) {
  const { lang, addToCart, showToast } = useStore();
  const [coupons, setCoupons] = useState<PublicCoupon[]>(FALLBACK_COUPONS);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<number | null>(null);
  const [showSchedule, setShowSchedule] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/store', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.coupons) && data.coupons.length > 0) {
          setCoupons(data.coupons);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const slides = useMemo<OfferSlide[]>(() => {
    const voucherSlides: OfferSlide[] = coupons.slice(0, 3).map((coupon, idx) => {
      const { bill, discount, after } = computeExampleBill(coupon);
      const codeUpper = coupon.code.toUpperCase();
      const cycle: OfferCycleWindow =
        codeUpper === 'STYLE15'
          ? 'dhaka_today'
          : codeUpper === 'WELCOME500'
          ? 'dhaka_2days'
          : codeUpper === 'DHAKAFREE'
          ? 'dhaka_tomorrow'
          : VOUCHER_CYCLES[idx % VOUCHER_CYCLES.length];
      return {
        kind: 'voucher',
        id: `voucher-${coupon.code}`,
        coupon,
        imageUrl: VOUCHER_BACKDROPS[idx % VOUCHER_BACKDROPS.length],
        exampleBill: bill,
        exampleDiscount: discount,
        exampleAfter: after,
        cycle,
      };
    });

    const dealCandidates = products
      .filter((p) => {
        const hasStock = p.variants.some((v) => v.isActive && v.stockQuantity > 0);
        return hasStock && p.originalPrice > 0;
      })
      .map((p) => {
        const sale = p.discountedPrice ?? p.originalPrice;
        const savings = Math.max(0, p.originalPrice - sale);
        const pct = savings > 0 ? Math.round((savings / p.originalPrice) * 100) : 0;
        const stock = p.variants
          .filter((v) => v.isActive)
          .reduce((sum, v) => sum + Math.max(0, v.stockQuantity), 0);
        return { product: p, sale, savings, pct, stock };
      })
      .sort((a, b) => b.pct - a.pct || (b.product.isTrending ? 1 : 0) - (a.product.isTrending ? 1 : 0));

    const seenImages = new Set<string>();
    const pickedProducts: typeof dealCandidates = [];
    for (const item of dealCandidates) {
      if (pickedProducts.length >= 5) break;
      const imgKey = item.product.mainImageUrl || String(item.product.id);
      if (seenImages.has(imgKey)) continue;
      seenImages.add(imgKey);
      pickedProducts.push(item);
    }

    const productSlides: OfferSlide[] = pickedProducts.map((item, idx) => ({
      kind: 'product',
      id: `deal-${item.product.id}`,
      product: item.product,
      originalPrice: item.product.originalPrice,
      salePrice: item.sale,
      savingsBdt: item.savings,
      discountPct: item.pct,
      availableStock: item.stock,
      cycle: PRODUCT_CYCLES[idx % PRODUCT_CYCLES.length],
    }));

    // Interleave vouchers and product deals just like the rotating offer sidebar
    const interleaved: OfferSlide[] = [];
    const maxLen = Math.max(voucherSlides.length, productSlides.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (voucherSlides[i]) interleaved.push(voucherSlides[i]);
      if (productSlides[i]) interleaved.push(productSlides[i]);
    }
    return interleaved.slice(0, 8);
  }, [coupons, products]);

  useEffect(() => {
    if (activeIndex >= slides.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, slides.length]);

  useEffect(() => {
    if (paused || showSchedule || slides.length <= 1) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [paused, showSchedule, slides.length]);

  if (slides.length === 0) return null;

  const current = slides[activeIndex] || slides[0];
  const currentExpiresAt = current.kind === 'voucher' ? current.coupon.expiresAt ?? null : null;
  const countdown =
    nowMs !== null
      ? computeOfferCountdown(resolveOfferDeadlineMs(currentExpiresAt, nowMs, current.cycle), nowMs)
      : null;
  const currentTimerTag =
    current.kind === 'voucher'
      ? current.coupon.code
      : lang === 'bn'
      ? 'ডিল'
      : 'Deal';
  const countLabel =
    lang === 'bn'
      ? `(${toBengaliDigits(activeIndex + 1)}/${toBengaliDigits(slides.length)})`
      : `(${activeIndex + 1}/${slides.length})`;

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  };

  const handleCopyCode = async (code: string) => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        ta.remove();
      } catch {
        copied = false;
      }
    }
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 2000);
    showToast(
      copied
        ? lang === 'bn'
          ? `কুপন কোড ${code} কপি হয়েছে!`
          : `Coupon code ${code} copied!`
        : lang === 'bn'
        ? `চেকআউটে কোড ${code} ব্যবহার করুন`
        : `Use code ${code} at checkout`
    );
  };

  return (
    <aside
      data-testid="offers-sidebar"
      aria-label={lang === 'bn' ? 'চলমান অফার সাইডবার' : 'Running offers sidebar'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      className="offers-sidebar-wrap w-full max-w-[390px] sm:max-w-none mx-auto lg:mx-0"
    >
      {/* Silky breathing pearl-prism outer halo */}
      <div className="offers-sidebar-halo" aria-hidden="true" />

      {/* Diamond-prism orbiting rim */}
      <div className="offers-sidebar-glitter">
        <div className="offers-sidebar-inner">
          {/* 1. Luxury Header Row */}
          <div className="relative z-10 flex items-center justify-between gap-2 px-3.5 pt-3 pb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="relative w-7 h-7 rounded-xl bg-gradient-to-br from-[#FFF0F6] to-[#FFDCEB] dark:from-[#3B1228] dark:to-[#2A0E1F] border border-[#F8C9DF] dark:border-[#D70F64]/40 text-[#D70F64] dark:text-[#FF7EB3] flex items-center justify-center shrink-0 shadow-2xs">
                <Sparkles className="w-3.5 h-3.5" />
                <span
                  className="offers-live-dot absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#10B981] text-[#10B981] ring-2 ring-white dark:ring-[#131A2A]"
                  aria-hidden="true"
                />
              </span>
              <div className="min-w-0 flex items-baseline gap-1.5">
                <h3 className="text-[13px] font-extrabold text-[#111827] dark:text-[#F8FAFC] tracking-[-0.01em] truncate">
                  {lang === 'bn' ? 'চলমান অফার' : 'Live Offers'}
                </h3>
                <span
                  data-testid="offers-sidebar-counter"
                  className="text-[11.5px] font-extrabold text-[#D70F64] dark:text-[#FF7EB3] tabular-nums shrink-0"
                >
                  {countLabel}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="offers-sidebar-prev"
                onClick={goPrev}
                aria-label={lang === 'bn' ? 'আগের অফার' : 'Previous offer'}
                className="w-7 h-7 rounded-full border border-[#F1DCE6] dark:border-white/15 bg-white dark:bg-white/5 hover:bg-[#FFF5F9] dark:hover:bg-[#D70F64]/20 hover:border-[#D70F64] hover:text-[#D70F64] dark:hover:text-[#FF7EB3] text-[#475569] dark:text-[#CBD5E1] flex items-center justify-center transition-all shadow-2xs cursor-pointer active:scale-95"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                data-testid="offers-sidebar-next"
                onClick={goNext}
                aria-label={lang === 'bn' ? 'পরের অফার' : 'Next offer'}
                className="w-7 h-7 rounded-full border border-[#F1DCE6] dark:border-white/15 bg-white dark:bg-white/5 hover:bg-[#FFF5F9] dark:hover:bg-[#D70F64]/20 hover:border-[#D70F64] hover:text-[#D70F64] dark:hover:text-[#FF7EB3] text-[#475569] dark:text-[#CBD5E1] flex items-center justify-center transition-all shadow-2xs cursor-pointer active:scale-95"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Synced Auto-Slide Progress Rail */}
          <div className="relative z-10 mx-3.5 mb-2 h-[2px] rounded-full bg-[#F3E6EE] dark:bg-white/10 overflow-hidden">
            <div
              key={`bar-${current.id}-${showSchedule}`}
              className="h-full w-full rounded-full bg-gradient-to-r from-[#D70F64] via-[#F9C823] to-[#06B6D4] offers-progress-bar"
              style={paused || showSchedule ? { animationPlayState: 'paused' } : undefined}
            />
          </div>

          {/* Live Offer Remaining Time Countdown Strip + Schedule Toggle */}
          <div
            data-testid="offers-live-countdown"
            aria-label={lang === 'bn' ? 'অফারের বাকি সময়' : 'Offer time left'}
            className="relative z-10 mx-3 mb-2 flex items-center justify-between gap-1.5 rounded-xl bg-gradient-to-r from-[#FFF0F6] via-[#FFF9FC] to-[#F0FDFA] dark:from-[#261322] dark:via-[#1B1F30] dark:to-[#10252A] border border-[#F5D0E2] dark:border-white/12 px-2 py-1.5"
          >
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#B80B54] dark:text-[#FF85B8] min-w-0 truncate">
              <Clock className="w-3 h-3 text-[#D70F64] dark:text-[#FF6DA8] shrink-0" />
              <span className="truncate">
                {showSchedule
                  ? lang === 'bn'
                    ? 'কোন অফারে কত সময়'
                    : 'All offer timers'
                  : countdown?.isExpired
                  ? lang === 'bn'
                    ? 'অফার শেষ'
                    : 'Ended'
                  : `${currentTimerTag}`}
              </span>
            </span>

            <div className="flex items-center gap-1.5 shrink-0">
              {!showSchedule && !countdown?.isExpired ? (
                <div
                  data-testid="offers-countdown-clock"
                  className="flex items-center gap-0.5 font-mono tabular-nums"
                  dir="ltr"
                >
                  {countdown && countdown.days > 0 ? (
                    <>
                      <span className="rounded-md bg-[#111827] text-white px-1 py-0.5 text-[10px] font-extrabold leading-none">
                        {formatCountdownUnit(countdown.days, lang)}
                        {lang === 'bn' ? 'দি' : 'd'}
                      </span>
                      <span className="text-[10px] font-extrabold text-[#D70F64]">:</span>
                    </>
                  ) : null}
                  <span className="rounded-md bg-[#111827] text-white px-1 py-0.5 text-[10px] font-extrabold leading-none">
                    {countdown ? formatCountdownUnit(countdown.hours, lang) : '--'}
                  </span>
                  <span className="text-[10px] font-extrabold text-[#D70F64] animate-pulse">:</span>
                  <span className="rounded-md bg-[#111827] text-white px-1 py-0.5 text-[10px] font-extrabold leading-none">
                    {countdown ? formatCountdownUnit(countdown.minutes, lang) : '--'}
                  </span>
                  <span className="text-[10px] font-extrabold text-[#D70F64] animate-pulse">:</span>
                  <span
                    data-testid="offers-countdown-seconds"
                    className="rounded-md bg-[#D70F64] text-white px-1 py-0.5 text-[10px] font-extrabold leading-none shadow-2xs"
                  >
                    {countdown ? formatCountdownUnit(countdown.seconds, lang) : '--'}
                  </span>
                </div>
              ) : null}

              <button
                type="button"
                data-testid="offers-schedule-toggle"
                onClick={() => setShowSchedule((prev) => !prev)}
                aria-expanded={showSchedule}
                aria-label={
                  showSchedule
                    ? lang === 'bn'
                      ? 'কার্ড ভিউতে ফিরুন'
                      : 'Back to offer card'
                    : lang === 'bn'
                    ? 'সব অফারের বাকি সময় দেখুন'
                    : 'View all offer remaining times'
                }
                className={`inline-flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 text-[9.5px] font-extrabold border transition-colors cursor-pointer whitespace-nowrap ${
                  showSchedule
                    ? 'bg-[#D70F64] border-[#D70F64] text-white'
                    : 'bg-white dark:bg-white/10 border-[#F0C8DA] dark:border-white/15 text-[#B80B54] dark:text-[#FF85B8] hover:bg-[#FFF0F6] dark:hover:bg-white/15'
                }`}
              >
                <List className="w-2.5 h-2.5 shrink-0" />
                <span>{showSchedule ? (lang === 'bn' ? 'কার্ড' : 'Card') : lang === 'bn' ? 'সব' : 'All'}</span>
              </button>
            </div>
          </div>

          {/* Animated Body: Either Per-Offer Countdown Schedule List OR Active Slide Card */}
          {showSchedule ? (
            <div
              data-testid="offers-schedule-list"
              className="relative z-10 mx-3 h-[310px] sm:h-auto sm:max-h-[250px] lg:h-[310px] lg:max-h-none overflow-y-auto no-scrollbar space-y-1.5 sm:space-y-0 sm:grid sm:grid-cols-2 sm:gap-2 lg:block lg:space-y-1.5 pr-0.5 animate-fade-up"
            >
              {slides.map((slide, idx) => {
                const isActive = idx === activeIndex;
                const slideExpiresAt =
                  slide.kind === 'voucher' ? slide.coupon.expiresAt ?? null : null;
                const sc =
                  nowMs !== null
                    ? computeOfferCountdown(
                        resolveOfferDeadlineMs(slideExpiresAt, nowMs, slide.cycle),
                        nowMs
                      )
                    : null;
                const urgent = Boolean(sc && !sc.isExpired && sc.totalSeconds < 6 * 3600);
                const endingSoon = Boolean(
                  sc && !sc.isExpired && sc.totalSeconds >= 6 * 3600 && sc.totalSeconds < 24 * 3600
                );
                const label =
                  slide.kind === 'voucher'
                    ? `${slide.coupon.code} · ${
                        slide.coupon.discountType === 'percentage'
                          ? `-${lang === 'bn' ? toBengaliDigits(slide.coupon.discountValue) : slide.coupon.discountValue}%`
                          : slide.coupon.discountType === 'fixed'
                          ? `-${formatBdt(slide.coupon.discountValue, lang)}`
                          : lang === 'bn'
                          ? 'ফ্রি ডেলি.'
                          : 'Free ship'
                      }`
                    : lang === 'bn' && slide.product.nameBn
                    ? slide.product.nameBn
                    : slide.product.name;

                return (
                  <button
                    key={`sched-${slide.id}`}
                    type="button"
                    data-testid={`offers-schedule-row-${idx}`}
                    onClick={() => {
                      setActiveIndex(idx);
                      setShowSchedule(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#FFF0F6] dark:bg-[#2F1324] border-[#F0A8C8] dark:border-[#D70F64]/60 shadow-2xs'
                        : 'bg-white dark:bg-white/5 hover:bg-[#FFF9FC] dark:hover:bg-white/10 border-[#EFE2EA] dark:border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-md text-[9.5px] font-extrabold flex items-center justify-center shrink-0 tabular-nums ${
                          slide.kind === 'voucher'
                            ? 'bg-[#FFF0F6] dark:bg-[#D70F64]/20 text-[#D70F64] dark:text-[#FF85B8] border border-[#F5C6DB] dark:border-[#D70F64]/40'
                            : 'bg-[#F1F5F9] dark:bg-white/10 text-[#334155] dark:text-[#E2E8F0]'
                        }`}
                      >
                        {slide.kind === 'voucher' ? (
                          <Tag className="w-2.5 h-2.5" />
                        ) : (
                          lang === 'bn' ? toBengaliDigits(idx + 1) : idx + 1
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-[#111827] dark:text-[#F8FAFC] truncate leading-tight">
                          {label}
                        </p>
                        <p className="text-[9.5px] text-[#64748B] dark:text-[#94A3B8] truncate leading-tight mt-0.5">
                          {slide.kind === 'voucher'
                            ? lang === 'bn'
                              ? 'প্রোমো ভাউচার'
                              : 'Promo voucher'
                            : lang === 'bn'
                            ? `পোশাক ডিল · -${toBengaliDigits(slide.discountPct)}%`
                            : `Style deal · -${slide.discountPct}%`}
                        </p>
                      </div>
                    </div>

                    <span
                      dir="ltr"
                      data-testid={`offers-schedule-time-${idx}`}
                      className={`shrink-0 rounded-lg px-1.5 py-0.5 text-[10px] font-mono font-extrabold tabular-nums border ${
                        sc?.isExpired
                          ? 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]'
                          : urgent
                          ? 'bg-[#FFF0F6] text-[#D70F64] border-[#F5C6DB]'
                          : endingSoon
                          ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                          : 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                      }`}
                    >
                      {sc ? formatCompactCountdown(sc, lang) : '--:--:--'}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
          <div key={current.id} className="relative z-10 animate-fade-up">
            {current.kind === 'voucher' ? (
              <div className="sm:grid sm:grid-cols-12 sm:gap-3.5 sm:items-stretch sm:px-3 lg:block lg:px-0">
                {/* 2A. Glowing Promo Voucher Media Banner */}
                <div className="mx-3 sm:mx-0 sm:col-span-6 lg:mx-3 offers-media-glow-wrap">
                  <div className="offers-media-halo" aria-hidden="true" />
                  <div className="offers-media-frame sm:h-full lg:h-auto">
                    <div className="relative h-[156px] sm:h-full sm:min-h-[172px] lg:h-[156px] lg:min-h-0 rounded-[14px] overflow-hidden bg-[#1F2937]">
                      <img
                        src={current.imageUrl}
                        alt={current.coupon.code}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover object-top scale-[1.02]"
                      />
                      <div
                        className="absolute inset-0 bg-gradient-to-br from-[#D70F64]/84 via-[#881349]/58 to-[#0F172A]/88"
                        aria-hidden="true"
                      />

                      {/* Subtle top glass shine */}
                      <div
                        className="absolute -top-10 -left-10 w-36 h-36 rounded-full bg-white/15 blur-2xl pointer-events-none"
                        aria-hidden="true"
                      />

                      {/* Top tags */}
                      <div className="relative z-10 flex items-center justify-between gap-2 p-2.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/20 backdrop-blur-sm border border-white/30 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-2xs">
                          <Tag className="w-3 h-3 text-[#FFE066]" />
                          <span>{lang === 'bn' ? 'প্রোমো ভাউচার' : 'Promo Voucher'}</span>
                        </span>
                        <span className="rounded-full bg-[#F9C823] px-2.5 py-0.5 text-[10px] font-extrabold text-[#111827] tabular-nums shadow-sm">
                          {current.coupon.discountType === 'percentage'
                            ? `-${lang === 'bn' ? toBengaliDigits(current.coupon.discountValue) : current.coupon.discountValue}%`
                            : current.coupon.discountType === 'fixed'
                            ? `-${formatBdt(current.coupon.discountValue, lang)}`
                            : lang === 'bn'
                            ? 'ফ্রি ডেলিভারি'
                            : 'FREE SHIP'}
                        </span>
                      </div>

                      {/* Title + Dashed Ticket Coupon Bar */}
                      <div className="absolute inset-x-0 bottom-0 z-10 p-3 space-y-2">
                        <div>
                          <p className="text-[22px] font-extrabold text-white leading-tight tracking-[-0.02em] drop-shadow-sm">
                            {current.coupon.discountType === 'percentage'
                              ? lang === 'bn'
                                ? `${toBengaliDigits(current.coupon.discountValue)}% ছাড়`
                                : `${current.coupon.discountValue}% OFF`
                              : current.coupon.discountType === 'fixed'
                              ? lang === 'bn'
                                ? `${formatBdt(current.coupon.discountValue, lang)} ছাড়`
                                : `${formatBdt(current.coupon.discountValue, lang)} OFF`
                              : lang === 'bn'
                              ? 'ফ্রি ডেলিভারি'
                              : 'Free Delivery'}
                          </p>
                          <p className="text-[11px] font-medium text-white/92 line-clamp-1 mt-0.5">
                            {lang === 'bn' ? current.coupon.titleBn : current.coupon.title}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 rounded-xl bg-white/98 dark:bg-[#0F172A]/92 backdrop-blur-xs border border-dashed border-[#E8B3CC] dark:border-[#FF7EB3]/45 px-2.5 py-1.5 shadow-md">
                          <span className="font-mono text-[12px] font-extrabold tracking-[0.06em] text-[#111827] dark:text-[#F8FAFC] truncate">
                            {current.coupon.code}
                          </span>
                          <button
                            type="button"
                            data-testid={`offers-copy-${current.coupon.code}`}
                            onClick={() => void handleCopyCode(current.coupon.code)}
                            className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-all cursor-pointer active:scale-95 ${
                              copiedCode === current.coupon.code
                                ? 'bg-[#DCFCE7] dark:bg-emerald-500/20 text-[#15803D] dark:text-emerald-300 shadow-2xs'
                                : 'bg-[#FFF0F6] dark:bg-[#D70F64]/20 hover:bg-[#D70F64] text-[#D70F64] dark:text-[#FF85B8] hover:text-white'
                            }`}
                          >
                            {copiedCode === current.coupon.code ? (
                              <>
                                <Check className="w-3 h-3" />
                                <span>{lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3A. Summary Breakdown Box + 4A. CTA Row */}
                <div className="sm:col-span-6 flex flex-col justify-between gap-2.5 lg:block lg:space-y-0">
                <div className="mx-3 sm:mx-0 mt-2.5 sm:mt-0 lg:mx-3 lg:mt-2.5 flex-1 flex flex-col justify-center rounded-2xl bg-gradient-to-br from-[#FFF9FC] via-white to-[#F8FAFC] dark:from-[#1A2136] dark:via-[#151D2F] dark:to-[#101827] border border-[#EFE2EA] dark:border-white/10 p-2.5 sm:p-3.5 lg:p-2.5 space-y-1.5 sm:space-y-2 lg:space-y-1.5 text-[12px] shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#475569] dark:text-[#94A3B8] font-medium">
                      {lang === 'bn' ? 'সর্বনিম্ন অর্ডার' : 'Min. order'}
                    </span>
                    <span className="font-bold text-[#111827] dark:text-[#F8FAFC] tabular-nums">
                      {formatBdt(current.coupon.minPurchaseBdt, lang)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#475569] dark:text-[#94A3B8] font-medium">
                      {lang === 'bn' ? 'সর্বোচ্চ ছাড়' : 'Max. saving'}
                    </span>
                    <span className="rounded-full bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#A7F3D0] dark:border-emerald-400/30 px-2 py-0.5 text-[11px] font-extrabold text-[#047857] dark:text-emerald-300 tabular-nums">
                      {formatBdt(
                        current.coupon.maxDiscountBdt || current.exampleDiscount,
                        lang
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-dashed border-[#E8D8E2] dark:border-white/12">
                    <span className="text-[#475569] dark:text-[#94A3B8] font-medium">
                      {lang === 'bn' ? 'উদাহরণ বিল' : 'Example bill'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      {current.coupon.discountType !== 'free_shipping' ? (
                        <span className="text-[11px] text-[#94A3B8] dark:text-[#64748B] line-through">
                          {formatBdt(current.exampleBill, lang)}
                        </span>
                      ) : null}
                      <span className="text-[13px] font-extrabold text-[#D70F64] dark:text-[#FF7EB3]">
                        {current.coupon.discountType === 'free_shipping'
                          ? lang === 'bn'
                            ? `${formatBdt(current.exampleBill, lang)} + ফ্রি`
                            : `${formatBdt(current.exampleBill, lang)} + Free`
                          : formatBdt(current.exampleAfter, lang)}
                      </span>
                    </span>
                  </div>
                </div>

                {/* 4A. CTA Row */}
                <div className="mx-3 sm:mx-0 mt-2.5 sm:mt-0 lg:mx-3 lg:mt-2.5">
                  <Link
                    href="/shop?discounted=true"
                    className="offers-sheen-btn w-full h-9.5 sm:h-10 lg:h-9.5 rounded-xl border border-[#F5C6DB] dark:border-[#D70F64]/45 bg-gradient-to-r from-[#FFF0F6] via-[#FFF5F9] to-[#FFF0F6] dark:from-[#2C1423] dark:via-[#341629] dark:to-[#2C1423] hover:from-[#E21B70] hover:to-[#C20D5A] hover:border-transparent text-[#D70F64] dark:text-[#FF85B8] hover:text-white text-[12px] font-extrabold flex items-center justify-center shadow-2xs transition-all"
                  >
                    {lang === 'bn' ? 'সব অফার দেখুন' : 'View All Offers'}
                  </Link>
                </div>
                </div>
              </div>
            ) : (
              <div className="sm:grid sm:grid-cols-12 sm:gap-3.5 sm:items-stretch sm:px-3 lg:block lg:px-0">
                {/* 2B. Glowing Product Deal Media Banner */}
                <div className="mx-3 sm:mx-0 sm:col-span-6 lg:mx-3 offers-media-glow-wrap">
                  <div className="offers-media-halo" aria-hidden="true" />
                  <div className="offers-media-frame sm:h-full lg:h-auto">
                    <Link
                      href={`/products/${current.product.slug}`}
                      className="group relative block h-[156px] sm:h-full sm:min-h-[172px] lg:h-[156px] lg:min-h-0 rounded-[14px] overflow-hidden bg-[#FFF5F9]"
                    >
                      <img
                        src={current.product.mainImageUrl}
                        alt={
                          lang === 'bn' && current.product.nameBn
                            ? current.product.nameBn
                            : current.product.name
                        }
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                      />
                      <div
                        className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/88 via-[#0F172A]/22 to-black/10"
                        aria-hidden="true"
                      />

                      {/* Top tags */}
                      <div className="relative z-10 flex items-center justify-between gap-2 p-2.5">
                        <span className="rounded-full bg-gradient-to-r from-[#E21B70] to-[#B80B54] px-2.5 py-0.5 text-[10px] font-extrabold text-white tabular-nums shadow-sm">
                          {current.discountPct > 0
                            ? `-${lang === 'bn' ? toBengaliDigits(current.discountPct) : current.discountPct}%`
                            : lang === 'bn'
                            ? 'স্পেশাল'
                            : 'FEATURED'}
                        </span>
                        <span className="rounded-full bg-[#111827]/68 backdrop-blur-sm border border-white/20 px-2.5 py-0.5 text-[10px] font-bold text-white">
                          {lang === 'bn' ? 'পোশাক অফার' : 'Style Deal'}
                        </span>
                      </div>

                      {/* Bottom product title */}
                      <div className="absolute inset-x-0 bottom-0 z-10 p-3">
                        <p className="text-[15px] font-extrabold text-white leading-snug line-clamp-1 drop-shadow-sm">
                          {lang === 'bn' && current.product.nameBn
                            ? current.product.nameBn
                            : current.product.name}
                        </p>
                        <p className="text-[11px] font-medium text-white/88 line-clamp-1 mt-0.5">
                          {lang === 'bn'
                            ? `${current.product.brand || 'STYLEORA'} · ২৪–৪৮ ঘণ্টা ডেলিভারি`
                            : `${current.product.brand || 'STYLEORA'} · 24–48H Express`}
                        </p>
                      </div>
                    </Link>
                  </div>
                </div>

                {/* 3B. Product Summary Box + 4B. CTA Buttons Row */}
                <div className="sm:col-span-6 flex flex-col justify-between gap-2.5 lg:block lg:space-y-0">
                <div className="mx-3 sm:mx-0 mt-2.5 sm:mt-0 lg:mx-3 lg:mt-2.5 flex-1 flex flex-col justify-center rounded-2xl bg-gradient-to-br from-[#FFF9FC] via-white to-[#F8FAFC] dark:from-[#1A2136] dark:via-[#151D2F] dark:to-[#101827] border border-[#EFE2EA] dark:border-white/10 p-2.5 sm:p-3.5 lg:p-2.5 space-y-1.5 sm:space-y-2 lg:space-y-1.5 text-[12px] shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#475569] dark:text-[#94A3B8] font-medium">
                      {lang === 'bn' ? 'অফার মূল্য' : 'Offer price'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      {current.savingsBdt > 0 ? (
                        <span className="text-[11px] text-[#94A3B8] dark:text-[#64748B] line-through">
                          {formatBdt(current.originalPrice, lang)}
                        </span>
                      ) : null}
                      <span className="text-[13px] font-extrabold text-[#D70F64] dark:text-[#FF7EB3]">
                        {formatBdt(current.salePrice, lang)}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#475569] dark:text-[#94A3B8] font-medium">
                      {lang === 'bn' ? 'সাশ্রয়' : 'You save'}
                    </span>
                    <span className="rounded-full bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#A7F3D0] dark:border-emerald-400/30 px-2 py-0.5 text-[11px] font-extrabold text-[#047857] dark:text-emerald-300 tabular-nums">
                      {current.savingsBdt > 0
                        ? `${formatBdt(current.savingsBdt, lang)} (${lang === 'bn' ? toBengaliDigits(current.discountPct) : current.discountPct}%)`
                        : lang === 'bn'
                        ? 'সেরা মূল্য'
                        : 'Best price'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-dashed border-[#E8D8E2] dark:border-white/12">
                    <span className="text-[#475569] dark:text-[#94A3B8] font-medium">
                      {lang === 'bn' ? 'স্টক অবস্থা' : 'Availability'}
                    </span>
                    <span className="font-bold text-[#111827] dark:text-[#F8FAFC] tabular-nums">
                      {lang === 'bn'
                        ? `রেডি স্টক (${toBengaliDigits(current.availableStock)}টি)`
                        : `In stock (${current.availableStock})`}
                    </span>
                  </div>
                </div>

                {/* 4B. CTA Buttons Row */}
                <div className="mx-3 sm:mx-0 mt-2.5 sm:mt-0 lg:mx-3 lg:mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="offers-sidebar-add-to-cart"
                    onClick={() => {
                      const variant = current.product.variants.find(
                        (v) => v.isActive && v.stockQuantity > 0
                      );
                      if (!variant) {
                        showToast(lang === 'bn' ? 'এই পণ্যটি স্টকে নেই।' : 'Out of stock.');
                        return;
                      }
                      addToCart(current.product, variant, 1);
                      setAddedId(current.product.id);
                      window.setTimeout(
                        () => setAddedId((prev) => (prev === current.product.id ? null : prev)),
                        1600
                      );
                    }}
                    className="offers-sheen-btn flex-1 h-9.5 rounded-xl bg-gradient-to-r from-[#E21B70] to-[#B80B54] hover:from-[#D70F64] hover:to-[#9C0A47] text-white text-[12px] font-extrabold flex items-center justify-center gap-1.5 shadow-[0_6px_14px_-6px_rgba(215,15,100,0.55)] transition-all cursor-pointer active:scale-[0.98]"
                  >
                    {addedId === current.product.id ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'যোগ হয়েছে' : 'Added'}</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'কার্টে যোগ করুন' : 'Add to Cart'}</span>
                      </>
                    )}
                  </button>
                  <Link
                    href={`/products/${current.product.slug}`}
                    className="shrink-0 h-9.5 px-3.5 rounded-xl border border-[#E5D6DF] dark:border-white/15 hover:border-[#D70F64] hover:bg-[#FFF5F9] dark:hover:bg-[#D70F64]/20 hover:text-[#D70F64] dark:hover:text-[#FF85B8] bg-white dark:bg-white/5 text-[#111827] dark:text-[#F8FAFC] text-[12px] font-bold flex items-center justify-center transition-colors shadow-2xs"
                  >
                    {lang === 'bn' ? 'দেখুন' : 'View'}
                  </Link>
                </div>
                </div>
              </div>
            )}
          </div>
          )}

          {/* 5. Pagination Dots with Glowing Active Pill */}
          <div className="relative z-10 pt-2.5 pb-3 flex items-center justify-center gap-1.5">
            {slides.map((slide, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  data-testid={`offers-sidebar-dot-${idx}`}
                  onClick={() => setActiveIndex(idx)}
                  aria-label={
                    lang === 'bn'
                      ? `অফার ${toBengaliDigits(idx + 1)} দেখুন`
                      : `Go to offer ${idx + 1}`
                  }
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    active
                      ? 'w-6 bg-gradient-to-r from-[#E21B70] to-[#B80B54] shadow-[0_0_8px_rgba(215,15,100,0.48)]'
                      : 'w-1.5 bg-[#D8CFD6] dark:bg-white/20 hover:bg-[#B8A6B4] dark:hover:bg-white/40'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
