'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Layers,
  MapPin,
  Play,
  RotateCcw,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import type { Banner, Category, Product, ProductReview } from '@/types/fashion';
import { useStore } from '@/components/StoreProvider';
import { ProductCard } from '@/components/ProductCard';
import { formatBdt, toBengaliDigits } from '@/lib/bangladesh';

interface HomeClientProps {
  initialProducts: Product[];
  initialCategories: Category[];
  initialBanners: Banner[];
  initialReviews: ProductReview[];
}

const SEASONAL_CARDS = [
  {
    id: 'sunny-days',
    label: 'SUNNY DAYS',
    labelBn: 'রোদেলা দিন',
    href: '/women',
    image: '/images/fashion_women_atelier.jpg',
    bgClass: 'bg-gradient-to-b from-[#F9C823] via-[#FFD84D] to-[#F59E0B]',
    tintClass: 'bg-[#F9C823]/10',
  },
  {
    id: 'sea-breeze',
    label: 'SEA BREEZE',
    labelBn: 'সমুদ্র হাওয়া',
    href: '/shirts',
    image: '/images/fashion_men_tailored.jpg',
    bgClass: 'bg-gradient-to-b from-[#FF5C9D] via-[#F472B6] to-[#E21B70]',
    tintClass: 'bg-[#FF5C9D]/10',
  },
  {
    id: 'city-vibes',
    label: 'CITY VIBES',
    labelBn: 'সিটি ভাইবস',
    href: '/hoodies-jackets',
    image: '/images/fashion_outerwear_denim.jpg',
    bgClass: 'bg-gradient-to-b from-[#E21B70] via-[#D70F64] to-[#9E0B47]',
    tintClass: 'bg-[#D70F64]/15',
  },
  {
    id: 'weekend-escapes',
    label: 'WEEKEND ESCAPES',
    labelBn: 'উইকেন্ড লুক',
    href: '/panjabi',
    image: '/images/fashion_panjabi_festive.jpg',
    bgClass: 'bg-gradient-to-b from-[#FFF0F6] via-[#FFD6E7] to-[#FFC2DC]',
    tintClass: 'bg-[#FFF0F6]/10',
  },
  {
    id: 'junior-cotton',
    label: 'JUNIOR COTTON',
    labelBn: 'ছোটদের কটন',
    href: '/kids',
    image: '/images/fashion_kids_collection.jpg',
    bgClass: 'bg-gradient-to-b from-[#FDE047] via-[#F9C823] to-[#F59E0B]',
    tintClass: 'bg-[#F9C823]/10',
  },
  {
    id: 'dhaka-denim',
    label: 'ATELIER DENIM',
    labelBn: 'স্টুডিও ডেনিম',
    href: '/jeans-pants',
    image: '/images/hero_fashion_campaign.jpg',
    bgClass: 'bg-gradient-to-b from-[#FB7185] via-[#E11D48] to-[#D70F64]',
    tintClass: 'bg-[#D70F64]/10',
  },
];

const STYLE_ARTICLES = [
  {
    tag: 'FABRIC GUIDE',
    tagBn: 'ফ্যাব্রিক গাইড',
    title: 'Breathable Flax Linen & Monsoon Layering in Dhaka',
    titleBn: 'ঢাকার গরমে আরামদায়ক লিনেন ও কটন পোশাকের যত্ন',
    summary:
      'Why 180 GSM washed flax and long-staple Bangladeshi cotton stay crisp through humid afternoons and indoor cooling.',
    summaryBn:
      'আর্দ্র ও গরম আবহাওয়ায় ১৮০ জিএসএম ওয়াশড লিনেন এবং দেশি লং-স্ট্যাপল কটন সারাদিন সতেজ ও আরামদায়ক রাখে।',
    href: '/women',
    cta: 'Shop Linen Edit',
    ctaBn: 'লিনেন কালেকশন দেখুন',
  },
  {
    tag: 'HERITAGE CRAFT',
    tagBn: 'ঐতিহ্য ও কারুকাজ',
    title: 'Modern Panjabi Tailoring: From Banani Evenings to Eid',
    titleBn: 'আধুনিক পাঞ্জাবি স্টাইল: দাওয়াত থেকে উৎসবের সাজ',
    summary:
      'Explore collar structures, tonal embroidery threadwork, and relaxed slim tapers paired effortlessly with raw selvedge denim.',
    summaryBn:
      'ম্যান্ডারিন কলার, সূক্ষ্ম এমব্রয়ডারি আর আরামদায়ক কটন-সিল্ক পাঞ্জাবির সাথে ডেনিম বা পাজামার নিখুঁত ম্যাচিং।',
    href: '/panjabi',
    cta: 'Explore Panjabi',
    ctaBn: 'পাঞ্জাবি দেখুন',
  },
  {
    tag: 'JUNIOR ESSENTIALS',
    tagBn: 'ছোটদের পোশাক',
    title: 'GOTS-Certified Soft Knits for Growing Kids (2Y–6Y)',
    titleBn: 'বাচ্চাদের নরম ও স্কিন-ফ্রেন্ডলি অর্গানিক কটন (২–৬ বছর)',
    summary:
      'Tag-free necklines, double-stitched seams, and breathable dyed cotton built for active play across Bangladesh.',
    summaryBn:
      'ট্যাগ-ফ্রি গলা, মজবুত সেলাই ও নরম অর্গানিক কটন যা ছোটদের সারাদিনের দৌড়ঝাঁপে দারুণ আরাম দেয়।',
    href: '/kids',
    cta: 'Shop Kids Wear',
    ctaBn: 'বাচ্চাদের কালেকশন দেখুন',
  },
];

export function HomeClient({ initialProducts, initialBanners }: HomeClientProps) {
  const {
    lang,
    banners: storeBanners,
    deliveryLocation,
    cartCount,
    cartSubtotal,
    setIsCartOpen,
    addToCart,
  } = useStore();
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<
    'all' | 'new' | 'men' | 'women' | 'kids' | 'panjabi' | 'tees'
  >('all');
  const [storyOpen, setStoryOpen] = useState(false);
  const [articlesOpen, setArticlesOpen] = useState(false);

  const activeBanners = storeBanners.length > 0 ? storeBanners : initialBanners;
  const heroBanner = activeBanners.find((b) => b.placement === 'hero') || activeBanners[0];
  const promoBanner = activeBanners.find((b) => b.placement === 'promotional');

  const justDropped = initialProducts.filter((p) => p.isNewArrival).slice(0, 3);
  const droppedList = justDropped.length >= 3 ? justDropped : initialProducts.slice(0, 3);

  const limitedEditionItem =
    initialProducts.find((p) => p.slug.includes('jamdani') || p.categorySlug === 'panjabi') ||
    initialProducts.find((p) => p.isBestSeller) ||
    initialProducts[0];

  const visibleSeasonal = Array.from({ length: 4 }, (_, idx) => {
    return SEASONAL_CARDS[(carouselIndex + idx) % SEASONAL_CARDS.length];
  });

  const handlePrevSeason = () => {
    setCarouselIndex((prev) => (prev - 1 + SEASONAL_CARDS.length) % SEASONAL_CARDS.length);
  };

  const handleNextSeason = () => {
    setCarouselIndex((prev) => (prev + 1) % SEASONAL_CARDS.length);
  };

  const filteredCatalog = initialProducts
    .filter((p) => {
      if (activeTab === 'new') return p.isNewArrival;
      if (activeTab === 'men') return p.audience === 'men';
      if (activeTab === 'women') return p.audience === 'women';
      if (activeTab === 'kids') return ['kids', 'boys', 'girls'].includes(p.audience);
      if (activeTab === 'panjabi') return p.categorySlug === 'panjabi';
      if (activeTab === 'tees') return ['t-shirts', 'shirts'].includes(p.categorySlug);
      return true;
    })
    .slice(0, 12);

  const heroLine1 = lang === 'bn' ? 'নতুন সিজনে' : 'Meet Your';
  const heroLine2 =
    lang === 'bn'
      ? heroBanner?.titleBn || 'আপনার স্টাইল'
      : heroBanner?.title?.replace(/^Meet Your\s*/i, '') || 'New Season';
  const heroRibbon =
    lang === 'bn'
      ? heroBanner?.subtitleBn || 'নতুন লুক। প্রাণবন্ত আপনি।'
      : heroBanner?.subtitle || 'FRESH LOOKS. BOLD YOU.';
  const heroCtaLabel =
    lang === 'bn'
      ? heroBanner?.ctaLabelBn || 'নতুন কালেকশন'
      : heroBanner?.ctaLabel || 'SHOP NEW IN';
  const heroCtaHref = heroBanner?.ctaHref || '/new-arrivals';
  const heroImage = heroBanner?.imageUrl || '/images/fashion_women_atelier.jpg';

  const promoHeadline =
    lang === 'bn' ? promoBanner?.titleBn || '৬০% পর্যন্ত ছাড়' : promoBanner?.title || 'UP TO 60% OFF';
  const promoSub =
    lang === 'bn'
      ? promoBanner?.subtitleBn || 'সীমিত সময়ের অফার · কোড STYLE15'
      : promoBanner?.subtitle || 'LIMITED TIME ONLY';
  const promoCta =
    lang === 'bn' ? promoBanner?.ctaLabelBn || 'অফার দেখুন' : promoBanner?.ctaLabel || 'SHOP THE SALE';

  return (
    <div className="bg-white text-[#111827]">
      {/* 1. SEAMLESS HERO MATCHING UPLOADED MOCKUP IN FOODORA PINK + ARCHITECTURAL COLOR BLOCKS */}
      <section className="relative bg-gradient-to-br from-[#E21B70] via-[#D70F64] to-[#B80B54] text-white overflow-hidden min-h-[450px] sm:min-h-[520px] lg:min-h-[560px] flex items-center">
        {/* Right-side Architectural Blocks & Seamless Model Showcase matching Mockup */}
        <div
          className="hidden lg:block absolute top-10 right-0 w-32 h-72 bg-[#8E0840] rounded-l-3xl shadow-xl pointer-events-none z-0"
          aria-hidden="true"
        />
        <div
          className="hidden md:block absolute bottom-6 right-0 w-[44%] h-24 bg-[#FF5C9D]/30 -skew-y-3 pointer-events-none z-0"
          aria-hidden="true"
        />

        {/* Editorial Model Figure without clunky square card box — soft seamless cut into pink sky */}
        <div className="hidden md:block absolute top-3 right-10 lg:right-20 bottom-0 w-[340px] lg:w-[410px] pointer-events-none z-10">
          <div className="relative w-full h-full flex items-end justify-center">
            <div
              className="absolute bottom-6 inset-x-4 h-[88%] rounded-full bg-white/15 blur-2xl"
              aria-hidden="true"
            />
            <img
              src={heroImage}
              alt="STYLEORA New Season Campaign Model"
              className="relative w-[300px] lg:w-[355px] h-[94%] object-cover object-top rounded-t-[170px] drop-shadow-[0_22px_32px_rgba(17,24,39,0.28)]"
              style={{
                maskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
              }}
            />
          </div>
        </div>

        {/* Sunny Yellow Slanted Architectural Ledge Bottom-Left */}
        <div
          className="absolute bottom-0 left-0 w-40 sm:w-64 h-12 sm:h-14 bg-[#F9C823] -skew-y-6 origin-bottom-left shadow-md pointer-events-none z-10"
          aria-hidden="true"
        />

        {/* Hero Typography & Actions (Left) */}
        <div className="relative z-20 mx-auto w-full max-w-[1440px] px-4 sm:px-8 pt-7 pb-24 sm:pb-28">
          <div className="max-w-2xl space-y-3.5">
            <div className="select-none">
              <p className="font-script text-4xl sm:text-5xl lg:text-[62px] text-white leading-[1.02] drop-shadow-sm">
                {heroLine1}
              </p>
              <h1 className="font-script text-4xl sm:text-6xl lg:text-[68px] text-[#F9C823] leading-[1.06] mt-0.5 drop-shadow-sm">
                {heroLine2}
              </h1>
            </div>

            {/* Tilted Jagged Brushstroke Ribbon matching Mockup */}
            <div className="pt-1 relative inline-block -rotate-2">
              <svg
                viewBox="0 0 380 56"
                className="w-72 sm:w-96 h-12 sm:h-14 text-[#111827] fill-current drop-shadow-md"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d="M8,12 C90,4 260,6 372,10 L364,22 L375,34 L360,46 C240,51 95,48 12,50 L2,36 L14,24 Z" />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center font-editorial italic uppercase tracking-[0.05em] text-sm sm:text-lg text-[#F9C823]">
                {heroRibbon}
              </span>
            </div>

            <div className="pt-2.5 flex flex-wrap items-center gap-4">
              <Link
                href={heroCtaHref}
                className="inline-flex items-center gap-2.5 bg-white text-[#111827] hover:bg-[#F9C823] px-7 py-3 rounded-full text-xs font-extrabold uppercase tracking-wider shadow-lg transition-colors"
              >
                <span>{heroCtaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <button
                type="button"
                onClick={() => setStoryOpen(true)}
                className="inline-flex items-center gap-2.5 text-white hover:text-[#F9C823] transition-colors cursor-pointer group"
              >
                <span className="w-10 h-10 rounded-full bg-[#F9C823] text-[#111827] flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </span>
                <span className="text-xs font-extrabold uppercase tracking-wider drop-shadow-xs">
                  {lang === 'bn' ? 'লুকবুক দেখুন' : 'SEE THE STORY'}
                </span>
              </button>
            </div>

            {/* Subtle Foodora-style Fast Dispatch ETA Note */}
            <div className="pt-1 flex items-center gap-2 text-xs font-semibold text-white/95">
              <MapPin className="w-3.5 h-3.5 text-[#F9C823] shrink-0" />
              <span>
                {lang === 'bn'
                  ? `${deliveryLocation.area}, ${deliveryLocation.district} — ২৪–৪৮ ঘণ্টায় এক্সপ্রেস ডেলিভারি · ক্যাশ অন ডেলিভারি ও বিকাশ`
                  : `Express dispatch to ${deliveryLocation.area}, ${deliveryLocation.district} · COD & bKash ready`}
              </span>
            </div>
          </div>
        </div>

        {/* Crisp White Wave Divider sweeping seamlessly up left-to-right */}
        <svg
          viewBox="0 0 1440 60"
          preserveAspectRatio="none"
          className="absolute bottom-0 left-0 w-full h-9 sm:h-14 text-white fill-current pointer-events-none z-20"
          aria-hidden="true"
        >
          <path d="M0,48 C340,14 920,54 1440,12 L1440,60 L0,60 Z" />
        </svg>
      </section>

      {/* 2. 4 COLORFUL ICON CIRCLES + AUTHENTIC DUAL-LAYER BRUSH SPLASH "UP TO 60% OFF" */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-8 pt-4 pb-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
          {/* Left: 4 Circular Feature Icons */}
          <div className="lg:col-span-7 grid grid-cols-4 gap-2 sm:gap-5">
            {[
              {
                label: lang === 'bn' ? 'ট্রেন্ড কালেকশন' : 'TREND COLLECTIONS',
                href: '/trending',
                bg: 'bg-[#F9C823]',
                fg: 'text-[#111827]',
                Icon: Shirt,
              },
              {
                label: lang === 'bn' ? 'কালার স্টোরি' : 'COLOR STORIES',
                href: '/shop',
                bg: 'bg-[#FF5C9D]',
                fg: 'text-white',
                Icon: Layers,
              },
              {
                label: lang === 'bn' ? 'নতুন ড্রপস' : 'NEW DROPS',
                href: '/new-arrivals',
                bg: 'bg-[#D70F64]',
                fg: 'text-white',
                Icon: Sparkles,
              },
              {
                label: lang === 'bn' ? 'পাঞ্জাবি ও স্পেশাল' : 'STATEMENT PIECES',
                href: '/panjabi',
                bg: 'bg-[#F9C823]',
                fg: 'text-[#111827]',
                Icon: ShoppingBag,
              },
            ].map(({ label, href, bg, fg, Icon }) => (
              <Link
                key={label}
                href={href}
                className="group flex flex-col items-center text-center gap-2"
              >
                <div
                  className={`w-13 h-13 sm:w-16 sm:h-16 rounded-full ${bg} ${fg} flex items-center justify-center shadow-sm group-hover:-translate-y-1 transition-transform`}
                >
                  <Icon className="w-6 h-6 sm:w-7 sm:h-7" />
                </div>
                <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wide text-[#111827] leading-tight max-w-[115px]">
                  {label}
                </span>
              </Link>
            ))}
          </div>

          {/* Right: Jagged Brush-Stroke Paint Splash Card */}
          <div className="lg:col-span-5 relative py-3 px-1 sm:px-4">
            <svg
              viewBox="0 0 500 200"
              className="absolute inset-0 w-full h-full text-[#F9C823] fill-current translate-x-2 translate-y-2 pointer-events-none"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M55,44 L145,32 L265,24 L432,36 L478,52 L456,74 L486,98 L452,126 L476,154 L410,174 L260,180 L110,174 L34,158 L14,130 L42,102 L12,72 Z" />
            </svg>
            <svg
              viewBox="0 0 500 200"
              className="absolute inset-0 w-full h-full text-[#D70F64] fill-current drop-shadow-md pointer-events-none"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M40,34 C135,14 315,12 435,28 L468,46 L438,68 L474,94 L444,124 L462,152 L396,168 C290,178 135,176 42,158 L18,132 L46,104 L16,74 L44,50 Z" />
              <circle cx="480" cy="24" r="7" />
              <circle cx="22" cy="172" r="8" />
              <circle cx="476" cy="176" r="5" />
              <circle cx="490" cy="162" r="3" />
              <circle cx="14" cy="36" r="4" />
            </svg>

            <div className="relative z-10 px-7 py-5 sm:px-10 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-white">
              <div>
                <p className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/95">
                  {promoSub}
                </p>
                <p className="font-editorial text-2xl sm:text-3xl font-extrabold text-[#F9C823] leading-tight mt-0.5">
                  {promoHeadline}
                </p>
                <p className="text-[11px] font-semibold text-white/95 mt-1">
                  {lang === 'bn' ? 'চেকআউটে কোড দিন:' : 'Code'}{' '}
                  <span className="font-mono font-bold text-[#F9C823]">STYLE15</span>
                </p>
              </div>
              <Link
                href={promoBanner?.ctaHref || '/shop?discounted=true'}
                className="inline-flex items-center justify-center gap-2 bg-white text-[#111827] hover:bg-[#F9C823] px-5 py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider shadow-sm transition-colors shrink-0"
              >
                {promoCta} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. "Shop the Season" 4-CARD CAROUSEL WITH COLORED BACKDROPS & SIDE ARROWS */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-5">
        <div className="flex items-center gap-3 mb-5">
          <h2 className="font-script text-3xl sm:text-4xl text-[#111827]">
            {lang === 'bn' ? 'সিজনের সেরা লুক' : 'Shop the Season'}
          </h2>
          <span className="inline-block w-14 h-2 rounded-full bg-[#F9C823]" />
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={handlePrevSeason}
            aria-label="Previous season looks"
            className="hidden md:flex absolute -left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full border border-[#F1DCE6] bg-white hover:border-[#D70F64] hover:text-[#D70F64] items-center justify-center shadow-lg transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {visibleSeasonal.map((card) => (
              <Link
                key={card.id}
                href={card.href}
                className={`group relative aspect-[4/4.3] rounded-3xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 p-2 ${card.bgClass}`}
              >
                <div className="w-full h-full rounded-2xl overflow-hidden relative bg-white/25">
                  <img
                    src={card.image}
                    alt={lang === 'bn' ? card.labelBn : card.label}
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className={`absolute inset-0 ${card.tintClass} pointer-events-none`} />
                </div>
                <div className="absolute inset-x-4 bottom-3.5 bg-white/95 backdrop-blur-xs rounded-2xl py-2 px-3 text-center shadow-sm">
                  <span className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#111827]">
                    {lang === 'bn' ? card.labelBn : card.label}
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <button
            type="button"
            onClick={handleNextSeason}
            aria-label="Next season looks"
            className="hidden md:flex absolute -right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full border border-[#F1DCE6] bg-white hover:border-[#D70F64] hover:text-[#D70F64] items-center justify-center shadow-lg transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <div className="flex md:hidden justify-end gap-2 mt-3">
            <button
              type="button"
              onClick={handlePrevSeason}
              aria-label="Previous"
              className="w-9 h-9 rounded-full border border-[#F1DCE6] bg-white flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextSeason}
              aria-label="Next"
              className="w-9 h-9 rounded-full border border-[#F1DCE6] bg-white flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. 2-COLUMN EDITORIAL SPLIT: "Outfit Inspiration" & "Fashion Articles" */}
      <section
        id="outfit-inspiration"
        className="mx-auto max-w-[1440px] px-4 sm:px-8 py-5"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left: Outfit Inspiration */}
          <div className="rounded-3xl bg-[#FFF5F9] border border-[#F1DCE6] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-5 overflow-hidden">
            <div className="space-y-2.5 text-center sm:text-left">
              <h2 className="font-script text-3xl sm:text-4xl text-[#D70F64] leading-tight">
                {lang === 'bn' ? 'আউটফিট আইডিয়া' : 'Outfit Inspiration'}
              </h2>
              <p className="text-sm text-[#475569] max-w-xs font-medium">
                {lang === 'bn'
                  ? 'প্রতিদিনের অফিস, আড্ডা ও দাওয়াতের জন্য ম্যাচিং স্টাইল।'
                  : 'Fresh looks to match your Dhaka day-to-evening mood.'}
              </p>
              <div className="pt-1.5">
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-2 bg-[#F9C823] hover:bg-[#e8b816] text-[#111827] px-6 py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider shadow-xs transition-colors"
                >
                  {lang === 'bn' ? 'স্টাইল দেখুন' : 'GET INSPIRED'} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            <div className="relative flex items-center gap-3 shrink-0">
              <div className="w-24 h-32 sm:w-28 sm:h-36 rounded-2xl overflow-hidden shadow-md -rotate-6 border-2 border-white bg-white">
                <img
                  src="/images/fashion_men_tailored.jpg"
                  alt="Outfit shirt pairing"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="w-24 h-32 sm:w-28 sm:h-36 rounded-2xl overflow-hidden shadow-md rotate-6 border-2 border-white bg-white mt-3">
                <img
                  src="/images/fashion_outerwear_denim.jpg"
                  alt="Streetwear denim pairing"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Right: Fashion Articles */}
          <div className="rounded-3xl bg-[#FFF5F9] border border-[#F1DCE6] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-5 overflow-hidden">
            <div className="space-y-2.5 text-center sm:text-left">
              <h2 className="font-script text-3xl sm:text-4xl text-[#B80B54] leading-tight">
                {lang === 'bn' ? 'ফ্যাশন গাইড' : 'Fashion Articles'}
              </h2>
              <p className="text-sm text-[#475569] max-w-xs font-medium">
                {lang === 'bn'
                  ? 'ফ্যাব্রিক চেনা, ট্রেন্ড ও সঠিক সাইজ বাছাইয়ের টিপস।'
                  : 'Tips, trends & Bangladesh style guides.'}
              </p>
              <div className="pt-1.5">
                <button
                  type="button"
                  onClick={() => setArticlesOpen(true)}
                  className="inline-flex items-center gap-2 bg-[#D70F64] hover:bg-[#B80B54] text-white px-6 py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider shadow-xs transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'এখনই পড়ুন' : 'EXPLORE NOW'} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="relative shrink-0">
              <div className="w-36 h-36 sm:w-40 sm:h-40 rounded-full bg-[#D70F64] p-2 shadow-md">
                <img
                  src="/images/fashion_women_atelier.jpg"
                  alt="Fashion articles lookbook"
                  className="w-full h-full rounded-full object-cover object-top border-2 border-white"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. 2-COLUMN VIBRANT ROW: "Just Dropped" (Foodora Pink) & "Limited Edition" (Yellow + 3D Pink Pedestal) */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Foodora Pink "Just Dropped" Container */}
          <div className="lg:col-span-6 rounded-3xl bg-[#D70F64] text-white p-5 sm:p-6 flex flex-col justify-between shadow-md">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <h2 className="font-script text-3xl sm:text-4xl text-white">
                  {lang === 'bn' ? 'সদ্য এসেছে' : 'Just Dropped'}
                </h2>
                <Sparkles className="w-5 h-5 text-[#F9C823]" />
              </div>
              <Link
                href="/new-arrivals"
                className="text-xs font-extrabold uppercase tracking-wider border-b-2 border-white/80 pb-0.5 hover:text-[#F9C823] hover:border-[#F9C823] transition-colors"
              >
                {lang === 'bn' ? 'সব দেখুন' : 'VIEW ALL'}
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
              {droppedList.map((item) => {
                const price = item.discountedPrice ?? item.originalPrice;
                const firstVariant = item.variants.find((v) => v.isActive && v.stockQuantity > 0);
                const itemTitle = lang === 'bn' && item.nameBn ? item.nameBn : item.name;
                return (
                  <div
                    key={item.id}
                    className="relative bg-white text-[#111827] rounded-2xl p-2 flex flex-col justify-between shadow-sm group"
                  >
                    <span className="absolute top-3 left-3 z-10 px-1.5 h-6 rounded-full bg-[#111827] text-[#F9C823] text-[9px] font-extrabold uppercase flex items-center justify-center shadow-xs">
                      {lang === 'bn' ? 'নতুন' : 'NEW'}
                    </span>
                    <Link
                      href={`/products/${item.slug}`}
                      className="block aspect-square rounded-xl overflow-hidden bg-[#FFF5F9]"
                    >
                      <img
                        src={item.mainImageUrl}
                        alt={itemTitle}
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                      />
                    </Link>
                    <div className="pt-2 px-0.5 space-y-1">
                      <Link
                        href={`/products/${item.slug}`}
                        className="block text-[11px] sm:text-xs font-bold text-[#111827] line-clamp-1 hover:text-[#D70F64]"
                      >
                        {itemTitle}
                      </Link>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] sm:text-xs font-mono font-bold text-[#D70F64]">
                          {formatBdt(price, lang)}
                        </span>
                        {firstVariant ? (
                          <button
                            type="button"
                            onClick={() => addToCart(item, firstVariant, 1)}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFF5F9] text-[#D70F64] hover:bg-[#D70F64] hover:text-white transition-colors cursor-pointer"
                            title={lang === 'bn' ? 'ব্যাগে যোগ করুন' : 'Quick add to bag'}
                          >
                            {lang === 'bn' ? '+ ব্যাগ' : '+ Bag'}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Sunny Yellow "Limited Edition" Container with 3D Pink Pedestal */}
          <div className="lg:col-span-6 rounded-3xl bg-[#F9C823] text-[#111827] p-6 sm:p-7 grid grid-cols-1 sm:grid-cols-12 items-center gap-5 shadow-md overflow-hidden relative">
            <div className="sm:col-span-6 space-y-2.5 z-10">
              <h2 className="font-script text-3xl sm:text-4xl text-[#111827] leading-tight">
                {lang === 'bn' ? 'লিমিটেড এডিশন' : 'Limited Edition'}
              </h2>
              <p className="text-sm font-semibold text-[#111827]/85 max-w-xs">
                {lang === 'bn'
                  ? 'ঢাকা স্টুডিওর সীমিত সংখ্যায় তৈরি স্পেশাল কালেকশন।'
                  : 'Exclusive styles crafted in small Dhaka runs. Limited quantities.'}
              </p>
              <div className="pt-1.5">
                <Link
                  href={limitedEditionItem ? `/products/${limitedEditionItem.slug}` : '/best-sellers'}
                  className="inline-flex items-center gap-2 bg-white hover:bg-[#111827] hover:text-white text-[#111827] px-5 py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider shadow-sm transition-colors"
                >
                  {lang === 'bn' ? 'এখনই দেখুন' : 'DISCOVER NOW'} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            <div className="sm:col-span-6 flex flex-col items-center justify-end relative">
              <Link
                href={limitedEditionItem ? `/products/${limitedEditionItem.slug}` : '/panjabi'}
                className="block w-full max-w-[200px] group relative z-10"
              >
                <div className="aspect-square rounded-2xl overflow-hidden border-2 border-white shadow-xl bg-white mx-auto w-[86%] relative z-10 -mb-3">
                  <img
                    src={limitedEditionItem?.mainImageUrl || '/images/fashion_panjabi_festive.jpg'}
                    alt={
                      lang === 'bn' && limitedEditionItem?.nameBn
                        ? limitedEditionItem.nameBn
                        : limitedEditionItem?.name || 'Limited Edition Garment'
                    }
                    className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                {/* 3D Foodora Pink Display Pedestal matching Yellow Box Pedestal in Reference */}
                <div className="pt-4 pb-2.5 px-3 bg-gradient-to-b from-[#E21B70] to-[#B80B54] rounded-xl text-center shadow-lg border-t-2 border-white/40">
                  <span className="text-[11px] font-mono font-extrabold tracking-wider text-white">
                    {limitedEditionItem
                      ? formatBdt(
                          limitedEditionItem.discountedPrice ?? limitedEditionItem.originalPrice,
                          lang
                        )
                      : '৳৩,৮৯০'}
                  </span>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 6. 4-COLUMN TRUST STRIP (Directly matching Uploaded Design Order) */}
      <section className="border-t border-b border-[#F1DCE6] bg-white py-6 mt-2">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 grid grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              Icon: Truck,
              title: lang === 'bn' ? 'ফ্রি ডেলিভারি' : 'FREE SHIPPING',
              desc: lang === 'bn' ? 'ঢাকায় ৩,০০০৳+ অর্ডারে ফ্রি' : 'Inside Dhaka over ৳3,000',
            },
            {
              Icon: RotateCcw,
              title: lang === 'bn' ? 'সহজ এক্সচেঞ্জ' : 'EASY RETURNS',
              desc: lang === 'bn' ? '৭ দিনের মধ্যে সাইজ পরিবর্তন' : 'Simple 7-day size exchange',
            },
            {
              Icon: ShieldCheck,
              title: lang === 'bn' ? 'নিরাপদ পেমেন্ট' : 'SECURE PAYMENT',
              desc: lang === 'bn' ? 'ক্যাশ অন ডেলিভারি ও বিকাশ' : 'COD, bKash, Nagad & Cards',
            },
            {
              Icon: Headphones,
              title: lang === 'bn' ? 'সরাসরি সাপোর্ট' : 'STYLE SUPPORT',
              desc: lang === 'bn' ? 'ঢাকা টিম সবসময় আপনার পাশে' : "We're here to help in Dhaka",
            },
          ].map(({ Icon, title, desc }) => (
            <div key={title} className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] flex items-center justify-center text-[#D70F64] shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#111827]">
                  {title}
                </h3>
                <p className="text-[11px] text-[#475569] mt-0.5">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 7. FOODORA-STYLE COMPACT 12-ITEM QUICK-ORDER CATALOG */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#D70F64] mb-1">
              {lang === 'bn'
                ? `১-ক্লিকে অর্ডার · ${deliveryLocation.area}, ${deliveryLocation.district} (${toBengaliDigits(initialProducts.length)}টি আইটেম)`
                : `Express 1-Tap Order · ${deliveryLocation.area}, ${deliveryLocation.district} (${initialProducts.length} items)`}
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl text-[#111827]">
              {lang === 'bn' ? 'চটজলদি অর্ডার করুন — রেডি স্টক' : 'Trending Styles Ready to Ship'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              lang === 'bn'
                ? ([
                    ['all', 'সবগুলো'],
                    ['new', 'নতুন'],
                    ['men', 'পুরুষ'],
                    ['women', 'নারী'],
                    ['kids', 'শিশু'],
                    ['panjabi', 'পাঞ্জাবি'],
                    ['tees', 'টি-শার্ট ও শার্ট'],
                  ] as const)
                : ([
                    ['all', 'All'],
                    ['new', 'New In'],
                    ['men', 'Men'],
                    ['women', 'Women'],
                    ['kids', 'Kids'],
                    ['panjabi', 'Panjabi'],
                    ['tees', 'Tees & Shirts'],
                  ] as const)
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === key
                    ? 'bg-[#D70F64] text-white shadow-xs'
                    : 'bg-[#FFF5F9] text-[#475569] hover:text-[#111827]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Compact 6-col desktop / 4-col tablet / 2-col mobile grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {filteredCatalog.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        <div className="mt-7 text-center">
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 bg-[#111827] hover:bg-[#D70F64] text-white px-8 py-3 rounded-full text-xs font-extrabold uppercase tracking-wider transition-colors"
          >
            {lang === 'bn'
              ? `সব ${toBengaliDigits(initialProducts.length)}টি পোশাক দেখুন`
              : `View All ${initialProducts.length} Products`}{' '}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Foodora-Style Floating Quick-Checkout Bag Pill Bar whenever items are in cart */}
      {cartCount > 0 ? (
        <div className="fixed bottom-4 left-4 sm:left-1/2 sm:-translate-x-1/2 z-30 no-print">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="flex items-center gap-3 sm:gap-3.5 rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-4 sm:px-5 py-3 shadow-2xl border-2 border-white transition-all cursor-pointer"
          >
            <span className="bg-white text-[#D70F64] font-mono font-extrabold text-xs px-2 py-0.5 rounded-full">
              {lang === 'bn' ? toBengaliDigits(cartCount) : cartCount}
            </span>
            <span className="text-xs font-extrabold uppercase tracking-wider whitespace-nowrap">
              {lang === 'bn' ? 'আপনার ব্যাগ দেখুন' : 'View Your Bag'}
            </span>
            <span className="font-mono font-bold text-xs text-[#F9C823] whitespace-nowrap">
              {formatBdt(cartSubtotal, lang)}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      ) : null}

      {/* Modal: "SEE THE STORY" Lookbook Story */}
      {storyOpen ? (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-5 relative">
            <button
              type="button"
              onClick={() => setStoryOpen(false)}
              aria-label="Close story"
              className="absolute top-5 right-5 p-2 rounded-full bg-[#FFF5F9] hover:bg-[#FFE4EF] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div>
              <span className="inline-block bg-[#F9C823] text-[#111827] px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider">
                {lang === 'bn' ? 'নতুন সিজন লুকবুক' : 'New Season Lookbook'}
              </span>
              <h3 className="font-script text-3xl sm:text-4xl text-[#D70F64] mt-2">
                {lang === 'bn' ? 'ঢাকা স্টুডিও ফ্যাশন স্টোরি' : 'Meet Your New Season in Dhaka'}
              </h3>
              <p className="text-sm text-[#475569] mt-2 leading-relaxed">
                {lang === 'bn'
                  ? 'বাংলাদেশের আবহাওয়ার উপযোগী আরামদায়ক লিনেন, ঐতিহ্যবাহী পাঞ্জাবি এবং বাচ্চাদের অর্গানিক কটন পোশাক — ঢাকায় ২৪–৪৮ ঘণ্টায় ও সারাদেশের ৬৪ জেলায় ক্যাশ অন ডেলিভারি সুবিধা।'
                  : 'Designed in Banani for Bangladesh weather — vibrant color-blocked essentials, washed linens, heritage Panjabis, and organic kidswear delivered across all 64 districts in 24–72 hours.'}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                {
                  img: '/images/fashion_women_atelier.jpg',
                  label: lang === 'bn' ? 'নারীদের কালেকশন' : 'Womenswear',
                  href: '/women',
                },
                {
                  img: '/images/fashion_men_tailored.jpg',
                  label: lang === 'bn' ? 'পুরুষদের কালেকশন' : 'Menswear',
                  href: '/men',
                },
                {
                  img: '/images/fashion_panjabi_festive.jpg',
                  label: lang === 'bn' ? 'পাঞ্জাবি এডিট' : 'Panjabi Edit',
                  href: '/panjabi',
                },
              ].map((s) => (
                <Link
                  key={s.href}
                  href={s.href}
                  onClick={() => setStoryOpen(false)}
                  className="group rounded-2xl overflow-hidden border border-[#F1DCE6]"
                >
                  <div className="aspect-[3/4] overflow-hidden">
                    <img
                      src={s.img}
                      alt={s.label}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <p className="py-2 text-center text-xs font-bold">{s.label}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal: "Fashion Articles" Style Guide Reader */}
      {articlesOpen ? (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-5 relative max-h-[85vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setArticlesOpen(false)}
              aria-label="Close articles"
              className="absolute top-5 right-5 p-2 rounded-full bg-[#FFF5F9] hover:bg-[#FFE4EF] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div>
              <h3 className="font-script text-3xl sm:text-4xl text-[#D70F64]">
                {lang === 'bn' ? 'ফ্যাশন আর্টিকেল ও স্টাইল গাইড' : 'Fashion Articles & Style Guides'}
              </h3>
              <p className="text-sm text-[#475569] mt-1">
                {lang === 'bn'
                  ? 'স্টাইলোরা ঢাকা স্টুডিওর ফ্যাশন পরামর্শ।'
                  : 'Editorial notes from the STYLEORA Dhaka studio team.'}
              </p>
            </div>
            <div className="space-y-4">
              {STYLE_ARTICLES.map((art) => (
                <div
                  key={art.title}
                  className="rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-5 space-y-2"
                >
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#D70F64]">
                    {lang === 'bn' ? art.tagBn : art.tag}
                  </span>
                  <h4 className="text-base font-bold text-[#111827]">
                    {lang === 'bn' ? art.titleBn : art.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                    {lang === 'bn' ? art.summaryBn : art.summary}
                  </p>
                  <Link
                    href={art.href}
                    onClick={() => setArticlesOpen(false)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D70F64] hover:underline pt-1"
                  >
                    {lang === 'bn' ? art.ctaBn : art.cta} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
