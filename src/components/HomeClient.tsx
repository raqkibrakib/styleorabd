'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Crosshair,
  Headphones,
  Layers,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Play,
  QrCode,
  RotateCcw,
  Send,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  X,
} from 'lucide-react';
import type { Banner, Category, Product, ProductReview } from '@/types/fashion';
import { useStore } from '@/components/StoreProvider';
import { ProductCard } from '@/components/ProductCard';
import { FreeBangladeshMap } from '@/components/FreeBangladeshMap';
import { QrCodeCard } from '@/components/QrCodeCard';
import { RevealSection } from '@/components/RevealSection';
import { InteractiveOutfitStudio } from '@/components/InteractiveOutfitStudio';
import { OffersSidebar } from '@/components/OffersSidebar';
import {
  ORDER_GUIDE_EMBED_URL,
  OrderGuideVideoSection,
} from '@/components/OrderGuideVideoSection';
import {
  BANGLADESH_DISTRICTS,
  DHAKA_AREAS,
  formatBdt,
  resolveBangladeshCoordinates,
  toBengaliDigits,
} from '@/lib/bangladesh';
import { formatDeliveryDisplayLabel } from '@/lib/gps-location';

interface HomeClientProps {
  initialProducts: Product[];
  initialCategories: Category[];
  initialBanners: Banner[];
  initialReviews: ProductReview[];
}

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
    user,
    settings,
    banners: storeBanners,
    deliveryLocation,
    setDeliveryLocation,
    detectingLocation,
    gpsStatus,
    detectMyLocation,
    openLocationPicker,
    cartCount,
    cartSubtotal,
    setIsCartOpen,
    addToCart,
    showToast,
  } = useStore();
  const displayLocationLabel = formatDeliveryDisplayLabel(deliveryLocation);
  const showLocatingSpinner = detectingLocation && !deliveryLocation.source;
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'all' | 'new' | 'men' | 'women' | 'kids' | 'panjabi' | 'tees'
  >('all');
  const [mobileCatalogMode, setMobileCatalogMode] = useState<'slider' | 'grid'>('slider');
  const productSliderRef = React.useRef<HTMLDivElement | null>(null);
  const justDroppedSliderRef = React.useRef<HTMLDivElement | null>(null);
  const [showAllHomeCards, setShowAllHomeCards] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [articlesOpen, setArticlesOpen] = useState(false);
  const [storeQrOpen, setStoreQrOpen] = useState(false);
  const [copiedPromo, setCopiedPromo] = useState(false);
  const [originUrl, setOriginUrl] = useState('https://styleorabd.vercel.app');

  // Online delivery address quick setter
  const [addrDistrict, setAddrDistrict] = useState(deliveryLocation.district || 'Dhaka');
  const [addrArea, setAddrArea] = useState(deliveryLocation.area || 'Banani');
  const [addrSavedNote, setAddrSavedNote] = useState(false);

  // Direct customer message form
  const [msgName, setMsgName] = useState('');
  const [msgPhone, setMsgPhone] = useState('');
  const [msgTopic, setMsgTopic] = useState('সাইজ ও পোশাক তথ্য');
  const [msgText, setMsgText] = useState('');
  const [msgSending, setMsgSending] = useState(false);
  const [msgError, setMsgError] = useState('');
  const [msgSentSummary, setMsgSentSummary] = useState<{ id: number; name: string } | null>(null);

  useEffect(() => {
    setAddrDistrict(deliveryLocation.district || 'Dhaka');
    if (deliveryLocation.area) {
      setAddrArea(deliveryLocation.area);
    }
  }, [deliveryLocation.area, deliveryLocation.district]);

  useEffect(() => {
    if (user) {
      setMsgName((prev) => prev || user.fullName || '');
      setMsgPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  const activeBanners = storeBanners.length > 0 ? storeBanners : initialBanners;
  const heroSlides = React.useMemo(() => {
    const heroes = activeBanners
      .filter((b) => b.placement === 'hero' && b.isActive)
      .sort((a, b) => (a.sortOrder ?? a.id) - (b.sortOrder ?? b.id));
    if (heroes.length >= 1) return heroes;
    const base = activeBanners[0];
    if (base) return [base];
    return [
      {
        id: 901,
        placement: 'hero' as const,
        title: 'Meet Your New Season',
        titleBn: 'নতুন ফ্যাশন সিজন',
        subtitle: 'FRESH LOOKS. BOLD YOU.',
        subtitleBn: 'নতুন লুক। প্রাণবন্ত আপনি।',
        ctaLabel: 'SHOP NEW IN',
        ctaLabelBn: 'নতুন কালেকশন দেখুন',
        ctaHref: '/new-arrivals',
        imageUrl: '/images/hero_cartoon_women.jpg',
        sortOrder: 1,
        isActive: true,
      },
    ];
  }, [activeBanners]);

  useEffect(() => {
    if (!storyOpen && !articlesOpen && !storeQrOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStoryOpen(false);
        setArticlesOpen(false);
        setStoreQrOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [storyOpen, articlesOpen, storeQrOpen]);

  useEffect(() => {
    if (heroSlideIdx >= heroSlides.length) {
      setHeroSlideIdx(0);
    }
  }, [heroSlideIdx, heroSlides.length]);

  useEffect(() => {
    if (heroPaused || heroSlides.length <= 1) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [heroPaused, heroSlides.length]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOriginUrl(window.location.origin);
    }
    let cancelled = false;
    fetch('/api/products?sort=bestseller', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.products)) {
          setProducts(data.products);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const heroBanner = heroSlides[heroSlideIdx] || heroSlides[0];
  const promoBanner = activeBanners
    .filter((b) => b.placement === 'promotional' && b.isActive)
    .sort((a, b) => (a.sortOrder ?? a.id) - (b.sortOrder ?? b.id))[0];

  const justDropped = products.filter((p) => p.isNewArrival).slice(0, 3);
  const droppedList = justDropped.length >= 3 ? justDropped : products.slice(0, 3);

  const limitedEditionItem =
    products.find((p) => p.slug.includes('jamdani') || p.categorySlug === 'panjabi') ||
    products.find((p) => p.isBestSeller) ||
    products[0];

  const handleSaveAddress = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDistrict = addrDistrict.trim() || 'Dhaka';
    const cleanArea = addrArea.trim() || cleanDistrict;
    const immediateCoords = resolveBangladeshCoordinates(cleanDistrict, cleanArea);
    setDeliveryLocation({
      district: cleanDistrict,
      area: cleanArea,
      lat: immediateCoords.lat,
      lng: immediateCoords.lng,
      autoDetected: false,
      source: 'manual',
      positioningMethod: 'google-maps',
      isApproximate: false,
      insideBangladesh: true,
    });
    setAddrSavedNote(true);
    window.setTimeout(() => setAddrSavedNote(false), 3500);
    showToast(
      lang === 'bn'
        ? `ডেলিভারি ঠিকানা সেভ হয়েছে: ${cleanArea}, ${cleanDistrict}`
        : `Delivery address saved: ${cleanArea}, ${cleanDistrict}`
    );

    // Refine exact neighborhood coordinates in background using Nominatim
    if (cleanArea.toLowerCase() !== 'sadar') {
      void fetch('/api/location/detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ searchQuery: cleanArea, district: cleanDistrict }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (
            typeof data?.location?.lat === 'number' &&
            typeof data?.location?.lng === 'number'
          ) {
            setDeliveryLocation({
              district: cleanDistrict,
              area: cleanArea,
              lat: data.location.lat,
              lng: data.location.lng,
              detectedAddress: data.location.formattedAddress || `${cleanArea}, ${cleanDistrict}`,
              nearestHub: data.location.nearestHub?.area,
              distanceKm:
                typeof data.location.distanceToHubKm === 'number'
                  ? data.location.distanceToHubKm
                  : undefined,
              autoDetected: false,
              source: 'manual',
              positioningMethod: 'google-maps',
              isApproximate: false,
              insideBangladesh: true,
            });
          }
        })
        .catch(() => {});
    }
  };

  const handleSendDirectMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsgError('');
    setMsgSentSummary(null);
    if (msgName.trim().length < 2) {
      setMsgError(lang === 'bn' ? 'অনুগ্রহ করে আপনার নাম লিখুন।' : 'Please enter your name.');
      return;
    }
    if (msgPhone.trim().length < 5) {
      setMsgError(
        lang === 'bn'
          ? 'অনুগ্রহ করে সঠিক মোবাইল নম্বর লিখুন।'
          : 'Please enter a valid mobile number.'
      );
      return;
    }
    if (msgText.trim().length < 3) {
      setMsgError(
        lang === 'bn' ? 'অনুগ্রহ করে আপনার মেসেজ লিখুন।' : 'Please write your message.'
      );
      return;
    }

    setMsgSending(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: msgName.trim(),
          phone: msgPhone.trim(),
          topic: msgTopic,
          message: msgText.trim(),
          deliveryArea: `${addrDistrict}${addrArea.trim() ? `, ${addrArea.trim()}` : ''}`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsgError(
          data.error ||
            (lang === 'bn' ? 'মেসেজ পাঠানো যায়নি, আবার চেষ্টা করুন।' : 'Could not send message.')
        );
        return;
      }
      setMsgSentSummary({
        id: data.customerMessage?.id || 1,
        name: msgName.trim(),
      });
      setMsgText('');
      showToast(
        lang === 'bn'
          ? 'আপনার মেসেজ আমাদের অনলাইন টিমে পৌঁছে গেছে!'
          : 'Your message has been sent to our online team!'
      );
    } catch {
      setMsgError(lang === 'bn' ? 'নেটওয়ার্ক সমস্যা, আবার চেষ্টা করুন।' : 'Network error.');
    } finally {
      setMsgSending(false);
    }
  };

  const homeGridLimit = settings?.homeGridLimit || 24;
  const tabFilteredProducts = React.useMemo(() => {
    const base = products.filter((p) => {
      if (activeTab === 'new') return p.isNewArrival;
      if (activeTab === 'men') return p.audience === 'men';
      if (activeTab === 'women') return p.audience === 'women';
      if (activeTab === 'kids') return ['kids', 'boys', 'girls'].includes(p.audience);
      if (activeTab === 'panjabi') return p.categorySlug === 'panjabi';
      if (activeTab === 'tees') return ['t-shirts', 'shirts'].includes(p.categorySlug);
      return true;
    });
    // Round-robin by mainImageUrl so adjacent product cards display varied photography
    const buckets = new Map<string, Product[]>();
    for (const item of base) {
      const key = item.mainImageUrl || String(item.id);
      const list = buckets.get(key);
      if (list) list.push(item);
      else buckets.set(key, [item]);
    }
    const queues = Array.from(buckets.values());
    const diversified: Product[] = [];
    let added = true;
    while (added) {
      added = false;
      for (const q of queues) {
        const next = q.shift();
        if (next) {
          diversified.push(next);
          added = true;
        }
      }
    }
    return diversified;
  }, [products, activeTab]);

  const filteredCatalog = showAllHomeCards
    ? tabFilteredProducts
    : tabFilteredProducts.slice(0, homeGridLimit);

  const hasMeetYourPrefix = /^Meet Your\s+/i.test(heroBanner?.title || '');
  const heroLine1 =
    lang === 'bn'
      ? heroSlideIdx === 0
        ? 'নতুন সিজনে'
        : heroSlideIdx === 1
        ? 'উৎসবের সেরা'
        : 'ঢাকা এডিট'
      : hasMeetYourPrefix
      ? 'Meet Your'
      : heroSlideIdx === 0
      ? 'Featured Drop'
      : heroSlideIdx === 1
      ? 'Handcrafted'
      : 'Everyday';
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
  const heroImage = heroBanner?.imageUrl || '/images/hero_cartoon_women.jpg';

  const promoHeadline =
    lang === 'bn' ? promoBanner?.titleBn || '৬০% পর্যন্ত ছাড়' : promoBanner?.title || 'UP TO 60% OFF';
  const promoSub =
    lang === 'bn'
      ? promoBanner?.subtitleBn || 'সীমিত সময়ের অফার · কোড STYLE15'
      : promoBanner?.subtitle || 'LIMITED TIME ONLY';
  const promoCta =
    lang === 'bn' ? promoBanner?.ctaLabelBn || 'অফার দেখুন' : promoBanner?.ctaLabel || 'SHOP THE SALE';

  return (
    <div className="bg-white dark:bg-[#0B0F19] text-[#111827] dark:text-[#F1F5F9] transition-colors duration-200">
      {/* 1. LIVE OFFERS SIDEBAR (LEFT) + INTERACTIVE MULTI-SLIDE HERO BANNER */}
      <section
        aria-label={lang === 'bn' ? 'চলমান অফার ও হিরো ব্যানার' : 'Live Offers and Featured Campaigns'}
        className="mx-auto max-w-[1440px] lg:px-8 lg:pt-5 lg:pb-3"
      >
        <div className="flex flex-col lg:flex-row lg:items-center gap-5 lg:gap-5 xl:gap-6">
          {/* Left Rail: Live Offers Sidebar (shows below hero on mobile/tablet) */}
          <div className="order-2 lg:order-1 w-full lg:w-[274px] xl:w-[290px] shrink-0 px-4 sm:px-6 md:px-8 lg:px-0 pt-2 pb-3 lg:py-0">
            <OffersSidebar products={products} />
          </div>

          {/* Right Main Area: Interactive Multi-Slide Hero Banner with matched Aurora Glow */}
          <div className="order-1 lg:order-2 flex-1 min-w-0 hero-aurora-wrap">
            <div className="hero-aurora-halo" aria-hidden="true" />
            <div className="hero-aurora-glitter">
              <div
                data-testid="hero-banner"
                aria-roledescription="carousel"
                aria-label={lang === 'bn' ? 'হিরো স্লাইডার' : 'Featured Fashion Campaigns'}
                onMouseEnter={() => setHeroPaused(true)}
                onMouseLeave={() => setHeroPaused(false)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight') {
                    setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length);
                  } else if (e.key === 'ArrowLeft') {
                    setHeroSlideIdx((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
                  }
                }}
                tabIndex={0}
                className="relative bg-gradient-to-br from-[#E21B70] via-[#D70F64] to-[#B80B54] text-white overflow-hidden min-h-[450px] sm:min-h-[520px] lg:min-h-[450px] xl:min-h-[454px] flex items-center outline-none lg:rounded-[27px]"
              >
            {/* Right-side Architectural Blocks & Seamless Model Showcase */}
            <div
              className="hidden lg:block absolute top-8 right-0 w-20 xl:w-28 h-64 bg-[#8E0840] rounded-l-3xl shadow-xl pointer-events-none z-0"
              aria-hidden="true"
            />
            <div
              className="hidden md:block absolute bottom-6 right-0 w-[44%] h-24 bg-[#FF5C9D]/30 -skew-y-3 pointer-events-none z-0"
              aria-hidden="true"
            />

            {/* Editorial Model Figure with Samsung Edge Glitter animated arch border */}
            <div className="hidden md:flex absolute top-5 right-6 lg:right-8 xl:right-14 bottom-0 w-[258px] lg:w-[240px] xl:w-[324px] items-end justify-center pointer-events-none z-10">
              <div
                className="absolute bottom-6 inset-x-2 h-[88%] rounded-full bg-[#FFE066]/20 blur-3xl animate-float-slow"
                aria-hidden="true"
              />
              <div
                data-testid="hero-glitter-border"
                className="relative w-[246px] lg:w-[230px] xl:w-[312px] h-[95%] rounded-t-[186px] p-[4px] pb-0 samsung-edge-glitter-hero"
              >
                <div className="w-full h-full overflow-hidden rounded-t-[182px] bg-[#8E0840]">
                  <img
                    key={`${heroSlideIdx}-${heroImage}`}
                    src={heroImage}
                    alt={heroLine2}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-[50%_12%] animate-hero-model"
                  />
                </div>
              </div>
            </div>

            {/* Sunny Yellow Slanted Architectural Ledge Bottom-Left */}
            <div
              className="absolute bottom-0 left-0 w-40 sm:w-56 lg:w-36 xl:w-44 h-12 sm:h-14 lg:h-7 xl:h-8 bg-[#F9C823] -skew-y-6 lg:-skew-y-3 origin-bottom-left shadow-md pointer-events-none z-10"
              aria-hidden="true"
            />

            {/* Hero Slide Prev / Next Arrows */}
            {heroSlides.length > 1 ? (
              <>
                <button
                  type="button"
                  data-testid="hero-prev"
                  onClick={() =>
                    setHeroSlideIdx((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
                  }
                  aria-label={lang === 'bn' ? 'আগের স্লাইড' : 'Previous hero slide'}
                  className="hidden sm:flex absolute left-3 xl:left-4 top-1/2 -translate-y-1/2 z-30 w-9 h-9 xl:w-10 xl:h-10 rounded-full bg-white/20 hover:bg-white text-white hover:text-[#D70F64] backdrop-blur-xs items-center justify-center border border-white/30 shadow-md transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  data-testid="hero-next"
                  onClick={() => setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length)}
                  aria-label={lang === 'bn' ? 'পরের স্লাইড' : 'Next hero slide'}
                  className="hidden sm:flex absolute right-3 xl:right-4 top-1/2 -translate-y-1/2 z-30 w-9 h-9 xl:w-10 xl:h-10 rounded-full bg-white/20 hover:bg-white text-white hover:text-[#D70F64] backdrop-blur-xs items-center justify-center border border-white/30 shadow-md transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            ) : null}

            {/* Hero Typography & Actions (Left) */}
            <div className="relative z-20 mx-auto w-full max-w-[1440px] px-4 sm:px-10 md:px-12 lg:pl-14 lg:pr-6 xl:pl-16 xl:pr-10 pt-7 pb-24 sm:pb-28 md:pt-10 md:pb-24 lg:py-9">
              <div
                key={heroSlideIdx}
                className="max-w-2xl md:max-w-[390px] lg:max-w-[330px] xl:max-w-[435px] 2xl:max-w-[495px] space-y-3.5 lg:space-y-3 xl:space-y-3.5 animate-hero-enter"
              >
                <div className="select-none">
                  <p className="font-script text-4xl sm:text-5xl lg:text-[38px] xl:text-[48px] 2xl:text-[54px] text-white leading-[1.04] drop-shadow-sm">
                    {heroLine1}
                  </p>
                  <h1 className="font-script text-4xl sm:text-6xl lg:text-[42px] xl:text-[52px] 2xl:text-[60px] text-[#F9C823] leading-[1.08] mt-0.5 drop-shadow-sm">
                    {heroLine2}
                  </h1>
                </div>

                {/* Tilted Jagged Brushstroke Ribbon */}
                <div className="pt-1 relative inline-block -rotate-2 transition-transform duration-300 hover:rotate-0">
                  <svg
                    viewBox="0 0 380 56"
                    className="w-72 sm:w-96 lg:w-[290px] xl:w-[360px] h-12 sm:h-14 lg:h-11 xl:h-13 text-[#111827] fill-current drop-shadow-md"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path d="M8,12 C90,4 260,6 372,10 L364,22 L375,34 L360,46 C240,51 95,48 12,50 L2,36 L14,24 Z" />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center font-editorial italic uppercase tracking-[0.05em] text-sm sm:text-lg lg:text-sm xl:text-base text-[#F9C823] px-5 text-center truncate">
                    {heroRibbon}
                  </span>
                </div>

                <div className="pt-2.5 lg:pt-1.5 flex flex-wrap items-center gap-3.5 xl:gap-4">
                  <Link
                    href={heroCtaHref}
                    className="group inline-flex items-center gap-2.5 bg-white text-[#111827] hover:bg-[#F9C823] px-7 lg:px-6 xl:px-7 py-3 rounded-full text-xs font-extrabold uppercase tracking-wider shadow-lg transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
                  >
                    <span>{heroCtaLabel}</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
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

                {/* Interactive Foodora-style Delivery Location & GPS Trigger */}
                <div className="pt-1 flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="button"
                    data-testid="hero-location-trigger"
                    onClick={openLocationPicker}
                    className="inline-flex items-center gap-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer backdrop-blur-xs max-w-full"
                  >
                    {showLocatingSpinner ? (
                      <Loader2 className="w-3.5 h-3.5 text-[#F9C823] shrink-0 animate-spin" />
                    ) : (
                      <MapPin className="w-3.5 h-3.5 text-[#F9C823] shrink-0" />
                    )}
                    <span className="truncate">
                      {showLocatingSpinner
                        ? lang === 'bn'
                          ? 'আপনার এলাকা অটো-লোকেট হচ্ছে...'
                          : 'Auto-locating your area...'
                        : lang === 'bn'
                        ? `${displayLocationLabel} — ২৪–৪৮ ঘণ্টায় এক্সপ্রেস ডেলিভারি`
                        : `Delivering to ${displayLocationLabel} · 24–48H Express`}
                    </span>
                    <span className="rounded-full bg-[#F9C823] text-[#111827] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide shrink-0">
                      {lang === 'bn' ? 'পরিবর্তন / GPS' : 'Change / GPS'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Mobile Hero Arch Image with Samsung Edge Glitter animated border */}
              <div className="md:hidden mt-6 -mb-20 flex justify-center pointer-events-none">
                <div className="relative w-[228px] h-[272px] rounded-t-[118px] p-[3.5px] pb-0 samsung-edge-glitter-hero">
                  <div className="w-full h-full overflow-hidden rounded-t-[114px] bg-[#8E0840]">
                    <img
                      key={`mobile-${heroSlideIdx}-${heroImage}`}
                      src={heroImage}
                      alt={heroLine2}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-[50%_12%] animate-hero-model"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Hero Slider Pagination Controls */}
            {heroSlides.length > 1 ? (
              <div className="absolute bottom-9 sm:bottom-11 md:bottom-12 lg:bottom-5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 rounded-full bg-[#111827]/55 backdrop-blur-xs px-3 py-1.5 border border-white/20">
                <button
                  type="button"
                  onClick={() =>
                    setHeroSlideIdx((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
                  }
                  aria-label={lang === 'bn' ? 'আগের স্লাইড' : 'Previous'}
                  className="sm:hidden text-white p-0.5 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                {heroSlides.map((slide, idx) => {
                  const active = idx === heroSlideIdx;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      data-testid={`hero-dot-${idx}`}
                      onClick={() => setHeroSlideIdx(idx)}
                      aria-label={
                        lang === 'bn'
                          ? `স্লাইড ${toBengaliDigits(idx + 1)}`
                          : `Go to slide ${idx + 1}`
                      }
                      className={`h-2 rounded-full overflow-hidden transition-all duration-300 cursor-pointer ${
                        active ? 'w-9 bg-white/30' : 'w-2 bg-white/60 hover:bg-white'
                      }`}
                    >
                      {active ? (
                        <span
                          key={`progress-${heroSlideIdx}`}
                          className="block h-full w-full rounded-full bg-[#F9C823] animate-hero-progress"
                          style={heroPaused ? { animationPlayState: 'paused' } : undefined}
                        />
                      ) : null}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length)}
                  aria-label={lang === 'bn' ? 'পরের স্লাইড' : 'Next'}
                  className="sm:hidden text-white p-0.5 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : null}

            {/* Crisp White Wave Divider on Mobile/Tablet only */}
            <svg
              viewBox="0 0 1440 60"
              preserveAspectRatio="none"
              className="lg:hidden absolute bottom-0 left-0 w-full h-9 sm:h-14 text-white dark:text-[#0B0F19] fill-current pointer-events-none z-20 transition-colors duration-200"
              aria-hidden="true"
            >
              <path d="M0,48 C340,14 920,54 1440,12 L1440,60 L0,60 Z" />
            </svg>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. EXPANDED QUICK-ORDER CATALOG GRID (Right below Hero Banner) */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-8 pt-7 pb-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#D70F64] mb-1">
              {lang === 'bn'
                ? `১-ক্লিকে অর্ডার · ${displayLocationLabel} (${toBengaliDigits(products.length)}টি আইটেম)`
                : `Express 1-Tap Order · ${displayLocationLabel} (${products.length} items)`}
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl text-[#111827] dark:text-white">
              {lang === 'bn' ? 'চটজলদি অর্ডার করুন — রেডি স্টক' : 'Trending Styles Ready to Ship'}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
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
                onClick={() => {
                  setActiveTab(key);
                  productSliderRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
                }}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === key
                    ? 'bg-[#D70F64] text-white shadow-xs'
                    : 'bg-[#FFF5F9] dark:bg-white/10 text-[#475569] dark:text-[#CBD5E1] hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile & Tablet Slider Controls Bar */}
        <div
          data-testid="home-mobile-slider-bar"
          className="flex lg:hidden items-center justify-between gap-2 mb-3 rounded-2xl bg-[#FFF5F9] dark:bg-[#131A2A] border border-[#F1DCE6] dark:border-[#283449] px-3 py-2"
        >
          <div className="inline-flex items-center rounded-full bg-white dark:bg-[#0B0F19] border border-[#F1DCE6] dark:border-[#283449] p-0.5 text-[11px] font-bold">
            <button
              type="button"
              data-testid="home-mode-slider"
              onClick={() => setMobileCatalogMode('slider')}
              className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                mobileCatalogMode === 'slider' ? 'bg-[#D70F64] text-white' : 'text-[#475569]'
              }`}
            >
              {lang === 'bn' ? 'স্লাইডার' : 'Slider'}
            </button>
            <button
              type="button"
              data-testid="home-mode-grid"
              onClick={() => setMobileCatalogMode('grid')}
              className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                mobileCatalogMode === 'grid' ? 'bg-[#D70F64] text-white' : 'text-[#475569]'
              }`}
            >
              {lang === 'bn' ? 'গ্রিড' : 'Grid'}
            </button>
          </div>

          {mobileCatalogMode === 'slider' ? (
            <div className="flex items-center gap-1.5">
              <span className="hidden sm:inline text-[11px] font-semibold text-[#64748B] mr-1">
                {lang === 'bn' ? 'ডানে-বামে স্লাইড করুন' : 'Slide to explore'}
              </span>
              <button
                type="button"
                data-testid="home-product-slider-prev"
                aria-label={lang === 'bn' ? 'আগের পণ্য' : 'Previous products'}
                onClick={() =>
                  productSliderRef.current?.scrollBy({ left: -280, behavior: 'smooth' })
                }
                className="w-8 h-8 rounded-full bg-white dark:bg-[#131A2A] border border-[#F1DCE6] dark:border-white/15 hover:border-[#D70F64] hover:text-[#D70F64] flex items-center justify-center text-[#111827] dark:text-[#F8FAFC] cursor-pointer shadow-2xs"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-testid="home-product-slider-next"
                aria-label={lang === 'bn' ? 'পরের পণ্য' : 'Next products'}
                onClick={() =>
                  productSliderRef.current?.scrollBy({ left: 280, behavior: 'smooth' })
                }
                className="w-8 h-8 rounded-full bg-white dark:bg-[#131A2A] border border-[#F1DCE6] dark:border-white/15 hover:border-[#D70F64] hover:text-[#D70F64] flex items-center justify-center text-[#111827] dark:text-[#F8FAFC] cursor-pointer shadow-2xs"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : null}
        </div>

        {/* Full-Width Responsive Product Catalog (4-col desktop; slider/grid toggle on mobile & tablet) */}
        <div
          key={`${activeTab}-${mobileCatalogMode}`}
          ref={productSliderRef}
          data-testid="home-catalog-track"
          className={
            mobileCatalogMode === 'slider'
              ? 'flex overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar gap-3.5 pb-2 lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:pb-0'
              : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-4'
          }
        >
          {filteredCatalog.map((product, idx) =>
            mobileCatalogMode === 'slider' ? (
              <div
                key={product.id}
                style={{ animationDelay: `${Math.min(idx * 35, 220)}ms` }}
                className="w-[66%] sm:w-[40%] md:w-[30%] shrink-0 snap-start lg:w-auto lg:shrink animate-fade-up"
              >
                <ProductCard product={product} themeIndex={idx + Math.floor(idx / 4)} />
              </div>
            ) : (
              <div
                key={product.id}
                style={{ animationDelay: `${Math.min(idx * 35, 220)}ms` }}
                className="animate-fade-up"
              >
                <ProductCard product={product} themeIndex={idx + Math.floor(idx / 4)} />
              </div>
            )
          )}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {tabFilteredProducts.length > homeGridLimit ? (
            <button
              type="button"
              onClick={() => setShowAllHomeCards((prev) => !prev)}
              className="inline-flex items-center gap-2 border border-[#E2D8DD] dark:border-white/15 bg-white dark:bg-[#131A2A] hover:border-[#D70F64] hover:text-[#D70F64] dark:hover:text-[#FF7EB3] text-[#111827] dark:text-[#F8FAFC] px-6 py-3 rounded-full text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              {showAllHomeCards
                ? lang === 'bn'
                  ? 'কম দেখুন'
                  : 'Show Fewer'
                : lang === 'bn'
                ? `আরও ${toBengaliDigits(tabFilteredProducts.length - homeGridLimit)}টি পোশাক দেখুন`
                : `Show ${tabFilteredProducts.length - homeGridLimit} More`}
            </button>
          ) : null}
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 bg-[#111827] hover:bg-[#D70F64] text-white px-8 py-3 rounded-full text-xs font-extrabold uppercase tracking-wider transition-colors"
          >
            {lang === 'bn'
              ? `সব ${toBengaliDigits(products.length)}টি পোশাক দেখুন`
              : `View All ${products.length} Products`}{' '}
            <ArrowRight className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={() => setStoreQrOpen(true)}
            className="inline-flex items-center gap-2 bg-[#FFF5F9] hover:bg-[#D70F64] text-[#D70F64] hover:text-white border border-[#F1DCE6] px-6 py-3 rounded-full text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span>{lang === 'bn' ? 'স্টোর QR স্ক্যান করুন' : 'Store QR Code'}</span>
          </button>
        </div>
      </section>

      {/* 3. CURATED QUICK-ACCESS COLLECTION TILES + CLEAN PROMO CODE CARD */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-8 pt-6 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-4 sm:gap-6">
          {/* Left: 4 Clean Interactive Collection Tiles */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {[
              {
                label: lang === 'bn' ? 'ট্রেন্ডিং স্টাইল' : 'Trending',
                meta:
                  lang === 'bn'
                    ? `${toBengaliDigits(products.filter((p) => p.isTrending).length || 8)}+ ডিজাইন`
                    : `${products.filter((p) => p.isTrending).length || 8}+ picks`,
                href: '/trending',
                surface: 'edge-surface-amber',
                iconWrap: 'bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white shadow-sm',
                Icon: Shirt,
              },
              {
                label: lang === 'bn' ? 'সব কালেকশন' : 'All Styles',
                meta:
                  lang === 'bn'
                    ? `${toBengaliDigits(products.length)}+ পোশাক`
                    : `${products.length}+ items`,
                href: '/shop',
                surface: 'edge-surface-rose',
                iconWrap: 'bg-gradient-to-br from-[#E21B70] to-[#B80B54] text-white shadow-sm',
                Icon: Layers,
              },
              {
                label: lang === 'bn' ? 'নতুন ড্রপস' : 'New Arrivals',
                meta:
                  lang === 'bn'
                    ? `${toBengaliDigits(products.filter((p) => p.isNewArrival).length || 6)}+ নতুন`
                    : `${products.filter((p) => p.isNewArrival).length || 6}+ fresh`,
                href: '/new-arrivals',
                surface: 'edge-surface-sky',
                iconWrap: 'bg-gradient-to-br from-[#0EA5E9] to-[#4F46E5] text-white shadow-sm',
                Icon: Sparkles,
              },
              {
                label: lang === 'bn' ? 'পাঞ্জাবি এডিট' : 'Panjabi Edit',
                meta:
                  lang === 'bn'
                    ? `${toBengaliDigits(products.filter((p) => p.categorySlug === 'panjabi').length || 4)}+ উৎসব`
                    : `${products.filter((p) => p.categorySlug === 'panjabi').length || 4}+ craft`,
                href: '/panjabi',
                surface: 'edge-surface-mint',
                iconWrap: 'bg-gradient-to-br from-[#10B981] to-[#0D9488] text-white shadow-sm',
                Icon: ShoppingBag,
              },
            ].map(({ label, meta, href, surface, iconWrap, Icon }) => (
              <Link
                key={label}
                href={href}
                className={`group relative overflow-hidden flex flex-col justify-between rounded-[20px] p-4 shadow-[0_2px_10px_-4px_rgba(17,24,39,0.08)] hover:shadow-[0_14px_26px_-12px_rgba(17,24,39,0.18)] hover:-translate-y-1 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] min-h-[126px] samsung-edge-glitter ${surface}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-11 h-11 rounded-2xl ${iconWrap} flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="w-7 h-7 rounded-full bg-white/80 dark:bg-white/10 flex items-center justify-center text-[#475569] dark:text-[#CBD5E1] group-hover:bg-[#D70F64] group-hover:text-white transition-all duration-200 shrink-0">
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </span>
                </div>
                <div className="pt-3 min-w-0">
                  <p className="text-[13.5px] sm:text-sm font-extrabold text-[#111827] dark:text-white group-hover:text-[#D70F64] dark:group-hover:text-[#F472B6] transition-colors truncate">
                    {label}
                  </p>
                  <p className="text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8] tabular-nums mt-0.5 truncate">
                    {meta}
                  </p>
                </div>
              </Link>
            ))}
          </div>

          {/* Right: Sleek Architectural Offer Card with 1-Click Promo Copy */}
          <div className="lg:col-span-5 relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#C80E5D] via-[#D70F64] to-[#7E22CE] text-white p-5 sm:p-6 shadow-md flex flex-col justify-between gap-4 group">
            <div
              className="pointer-events-none absolute -right-10 -top-10 w-40 h-40 rounded-full bg-[#F9C823]/20 animate-float-slow"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -left-8 -bottom-10 w-28 h-28 rounded-full bg-white/10 transition-transform duration-500 group-hover:scale-125"
              aria-hidden="true"
            />

            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold tracking-[0.1em] uppercase text-white/90">
                  {promoSub}
                </p>
                <p className="font-editorial text-2xl sm:text-[28px] font-extrabold text-[#F9C823] leading-tight mt-0.5">
                  {promoHeadline}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  let copied = false;
                  try {
                    if (navigator.clipboard?.writeText) {
                      await navigator.clipboard.writeText('STYLE15');
                      copied = true;
                    }
                  } catch {
                    copied = false;
                  }
                  if (!copied && typeof document !== 'undefined') {
                    try {
                      const ta = document.createElement('textarea');
                      ta.value = 'STYLE15';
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
                  setCopiedPromo(true);
                  window.setTimeout(() => setCopiedPromo(false), 2000);
                  showToast(
                    copied
                      ? lang === 'bn'
                        ? 'কুপন কোড STYLE15 কপি হয়েছে!'
                        : 'Promo code STYLE15 copied!'
                      : lang === 'bn'
                      ? 'চেকআউটে কোড STYLE15 ব্যবহার করুন'
                      : 'Use code STYLE15 at checkout'
                  );
                }}
                aria-label={lang === 'bn' ? 'কুপন কোড কপি করুন' : 'Copy promo code STYLE15'}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 px-3 py-1.5 text-xs font-mono font-bold text-[#F9C823] transition-colors cursor-pointer"
              >
                <span>STYLE15</span>
                {copiedPromo ? (
                  <Check className="w-3.5 h-3.5 text-white" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-white/90" />
                )}
              </button>
            </div>

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/15">
              <span className="text-xs text-white/90 font-medium">
                {lang === 'bn'
                  ? 'কুপন কপি করে চেকআউটে অতিরিক্ত ১৫% ছাড় পান'
                  : 'Tap code to copy · Extra 15% off at checkout'}
              </span>
              <Link
                href={promoBanner?.ctaHref || '/shop?discounted=true'}
                className="inline-flex items-center justify-center gap-1.5 bg-white text-[#111827] hover:bg-[#F9C823] px-5 py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider shadow-sm transition-colors whitespace-nowrap shrink-0"
              >
                <span>{promoCta}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. ONLINE SHOP ADDRESS, DELIVERY ZONE, STORE ESSENTIALS & DIRECT MESSAGE HUB */}
      <section
        data-testid="online-shop-hub"
        className="mx-auto max-w-[1440px] px-4 sm:px-8 py-6"
      >
        <div className="rounded-3xl bg-gradient-to-br from-[#FFF5F9] via-white to-[#FFFBEB] border border-[#F1DCE6] p-5 sm:p-8 shadow-sm">
          {/* Top Header */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#F1DCE6]">
            <div>
              <div className="inline-flex items-center gap-2 bg-[#FCE7F1] text-[#D70F64] px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider">
                <Store className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn'
                    ? '১০০% অনলাইন ফ্যাশন শপ · কোনো শোরুম নেই'
                    : '100% Online Fashion Store · No Physical Showroom'}
                </span>
              </div>
              <h2 className="mt-2 font-script text-3xl sm:text-4xl text-[#111827] leading-tight">
                {lang === 'bn'
                  ? 'অনলাইন শপ ঠিকানা, মেসেজ ও ডেলিভারি সেবা'
                  : 'Online Store Address, Messaging & Delivery'}
              </h2>
              <p className="mt-1 text-sm text-[#475569] font-medium flex items-center gap-1.5 flex-wrap">
                <MapPin className="w-4 h-4 text-[#D70F64] shrink-0" />
                <span>
                  {lang === 'bn'
                    ? settings?.storeAddressBn ||
                      '১০০% অনলাইন ফ্যাশন শপ · ডিসপ্যাচ হাব: ঢাকা (সারাদেশের ৬৪ জেলায় হোম ডেলিভারি)'
                    : settings?.storeAddress ||
                      '100% Online Fashion Store · Dispatch Hub: Dhaka (Delivery Across All 64 Districts)'}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <div className="inline-flex items-center gap-2 bg-white dark:bg-[#131A2A] border border-[#F1DCE6] dark:border-white/15 rounded-2xl px-3.5 py-2.5 font-semibold text-[#111827] dark:text-[#F8FAFC]">
                <Clock className="w-4 h-4 text-[#D70F64]" />
                <span>
                  {lang === 'bn'
                    ? settings?.storeHoursBn || 'অনলাইন অর্ডার ২৪/৭ · সাপোর্ট সকাল ৯টা – রাত ১১টা'
                    : settings?.storeHours || 'Online Orders 24/7 · Support 9 AM – 11 PM'}
                </span>
              </div>
              <a
                href="#delivery-map-section"
                className="inline-flex items-center gap-2 bg-[#111827] hover:bg-[#D70F64] text-white rounded-2xl px-3.5 py-2.5 font-bold transition-colors"
              >
                <Truck className="w-4 h-4 text-[#F9C823]" />
                <span>
                  {lang === 'bn'
                    ? `ডেলিভারি এলাকা: ${displayLocationLabel}`
                    : `Delivering to: ${displayLocationLabel}`}
                </span>
                <span className="text-[10px] font-extrabold text-[#F9C823] underline underline-offset-2">
                  {lang === 'bn' ? 'ম্যাপে দেখুন' : 'View Map'}
                </span>
              </a>
            </div>
          </div>

          {/* Main 2-Column Interactive Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-6 items-start">
            {/* LEFT: Customer Delivery Address Setter + Essential Online Store Tools */}
            <div className="lg:col-span-7 space-y-5">
              {/* Online Delivery Address Updater */}
              <form
                onSubmit={handleSaveAddress}
                data-testid="online-address-form"
                className="bg-white dark:bg-[#131A2A] rounded-2xl p-5 space-y-4 samsung-edge-glitter"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-[#111827] dark:text-white flex items-center gap-2">
                      <Navigation className="w-4 h-4 text-[#D70F64] dark:text-[#F472B6]" />
                      <span>
                        {lang === 'bn'
                          ? 'আপনার ডেলিভারি ঠিকানা সেট / পরিবর্তন করুন'
                          : 'Set or Update Your Delivery Address'}
                      </span>
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                      {lang === 'bn'
                        ? 'আপনার জেলা ও বাসা/এলাকার ঠিকানা সেভ করলে সাথে সাথে ডেলিভারি চার্জ ও সময় হিসাব হবে।'
                        : 'Save your district and area to calculate live shipping fee and delivery ETA across Bangladesh.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      data-testid="home-auto-detect-btn"
                      disabled={detectingLocation}
                      onClick={async () => {
                        const loc = await detectMyLocation(false);
                        if (loc) {
                          setAddrDistrict(loc.district);
                          if (loc.area) {
                            setAddrArea(loc.area);
                            setAddrSavedNote(true);
                            window.setTimeout(() => setAddrSavedNote(false), 3500);
                          }
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] hover:bg-[#D70F64] disabled:opacity-70 text-white px-3.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer"
                    >
                      {detectingLocation ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F9C823]" />
                      ) : (
                        <Crosshair className="w-3.5 h-3.5 text-[#F9C823]" />
                      )}
                      <span>
                        {detectingLocation
                          ? lang === 'bn'
                            ? 'খুঁজছে...'
                            : 'Locating...'
                          : lang === 'bn'
                          ? 'আমার লোকেশন (Locate Me)'
                          : 'Locate Me'}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid="home-open-picker-btn"
                      onClick={openLocationPicker}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#F1DCE6] bg-[#FFF5F9] hover:border-[#D70F64] text-[#D70F64] px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'ম্যাপ পিকার' : 'Map Picker'}</span>
                    </button>
                      {addrSavedNote ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#15803D] bg-[#DCFCE7] px-3 py-1 rounded-full shrink-0">
                          <Check className="w-3.5 h-3.5" />
                          {lang === 'bn' ? 'সেভ হয়েছে' : 'Saved'}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {(gpsStatus.state === 'approximate' ||
                    gpsStatus.state === 'unavailable') ? (
                    <div
                      data-testid="home-address-gps-guidance"
                      className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 text-[11px] text-[#78350F] flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="flex-1 min-w-[200px] leading-snug">
                        {gpsStatus.message ||
                          (lang === 'bn'
                            ? 'সঠিক বাসার জন্য নিচে আপনার এলাকার নাম লিখুন অথবা ম্যাপ পিকার ব্যবহার করুন।'
                            : 'Enter your area below or use Map Picker for your exact house address.')}
                      </span>
                    </div>
                  ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-bold text-[#475569] mb-1">
                      {lang === 'bn' ? 'জেলা নির্বাচন করুন' : 'Select District'}
                    </label>
                    <select
                      value={addrDistrict}
                      onChange={(e) => setAddrDistrict(e.target.value)}
                      data-testid="online-address-district"
                      className="w-full h-11 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#0B0F19] px-3 text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] focus:border-[#D70F64] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
                    >
                      {addrDistrict &&
                      !BANGLADESH_DISTRICTS.includes(
                        addrDistrict as (typeof BANGLADESH_DISTRICTS)[number]
                      ) ? (
                        <option value={addrDistrict}>{addrDistrict}</option>
                      ) : null}
                      {BANGLADESH_DISTRICTS.map((dist) => (
                        <option key={dist} value={dist}>
                          {dist}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-bold text-[#475569] mb-1">
                      {lang === 'bn' ? 'এলাকা / রোড / বাসা নম্বর' : 'Area / Road / House'}
                    </label>
                    <input
                      type="text"
                      list="styleora-bd-areas"
                      value={addrArea}
                      onChange={(e) => setAddrArea(e.target.value)}
                      data-testid="online-address-area"
                      placeholder={lang === 'bn' ? 'যেমন: মিরপুর ১০, রোড ৪, বাসা ১২' : 'e.g. Banani, Road 11'}
                      className="w-full h-11 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#0B0F19] px-3.5 text-sm text-[#111827] dark:text-[#F8FAFC] focus:border-[#D70F64] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
                    />
                    <datalist id="styleora-bd-areas">
                      {DHAKA_AREAS.map((areaOpt) => (
                        <option key={areaOpt} value={areaOpt} />
                      ))}
                    </datalist>
                  </div>
                  <div className="sm:col-span-3 flex items-end">
                    <button
                      type="submit"
                      data-testid="online-address-save"
                      className="w-full h-11 rounded-xl bg-[#D70F64] hover:bg-[#B00C52] text-white text-xs font-extrabold uppercase tracking-wider px-4 transition-colors cursor-pointer shadow-xs"
                    >
                      {lang === 'bn' ? 'ঠিকানা সেভ করুন' : 'Save Address'}
                    </button>
                  </div>
                </div>

                {/* Shipping Fees & Payment Info Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
                  <div className="rounded-xl bg-[#FFF5F9] border border-[#F1DCE6] px-3 py-2.5">
                    <div className="font-extrabold text-[#D70F64]">
                      {lang === 'bn' ? 'ঢাকার ভেতরে ডেলিভারি' : 'Inside Dhaka'}
                    </div>
                    <div className="text-[#334155] font-semibold mt-0.5">
                      {lang === 'bn' ? '৳৬০ · ২৪–৪৮ ঘণ্টা' : '৳60 · 24–48 Hours'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2.5">
                    <div className="font-extrabold text-[#B45309]">
                      {lang === 'bn' ? 'সারাদেশে (৬৪ জেলা)' : 'All 64 Districts'}
                    </div>
                    <div className="text-[#334155] font-semibold mt-0.5">
                      {lang === 'bn' ? '৳১২০ · ২–৪ কর্মদিবস' : '৳120 · 2–4 Business Days'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-2.5">
                    <div className="font-extrabold text-[#15803D]">
                      {lang === 'bn' ? 'পেমেন্ট সুবিধা' : 'Flexible Payment'}
                    </div>
                    <div className="text-[#334155] font-semibold mt-0.5">
                      {lang === 'bn'
                        ? 'COD · বিকাশ · নগদ · রকেট · উপায়'
                        : 'COD · bKash · Nagad · Rocket · Upay'}
                    </div>
                  </div>
                </div>
              </form>

              {/* Essential Online Store Quick Services */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Link
                  href="/track-order"
                  className="group rounded-[20px] p-4 shadow-[0_2px_10px_-4px_rgba(17,24,39,0.08)] hover:shadow-[0_14px_24px_-12px_rgba(215,15,100,0.28)] transition-all duration-300 hover:-translate-y-1 samsung-edge-glitter edge-surface-rose"
                >
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#E21B70] to-[#B80B54] text-white shadow-sm flex items-center justify-center mb-3 transition-transform duration-300 group-hover:scale-110">
                    <Truck className="w-4 h-4" />
                  </div>
                  <div className="text-[12.5px] font-extrabold text-[#111827] dark:text-white group-hover:text-[#D70F64]">
                    {lang === 'bn' ? 'অর্ডার ট্র্যাক করুন' : 'Track Order'}
                  </div>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-0.5 leading-snug">
                    {lang === 'bn' ? 'লাইভ পার্সেল অবস্থান' : 'Live courier status'}
                  </p>
                </Link>

                <Link
                  href="/return-policy"
                  className="group rounded-[20px] p-4 shadow-[0_2px_10px_-4px_rgba(17,24,39,0.08)] hover:shadow-[0_14px_24px_-12px_rgba(245,158,11,0.32)] transition-all duration-300 hover:-translate-y-1 samsung-edge-glitter edge-surface-amber"
                >
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white shadow-sm flex items-center justify-center mb-3 transition-transform duration-300 group-hover:scale-110">
                    <RotateCcw className="w-4 h-4" />
                  </div>
                  <div className="text-[12.5px] font-extrabold text-[#111827] dark:text-white group-hover:text-[#B45309]">
                    {lang === 'bn' ? '৭ দিনে এক্সচেঞ্জ' : '7-Day Exchange'}
                  </div>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-0.5 leading-snug">
                    {lang === 'bn' ? 'সাইজ বা রিটার্ন সুবিধা' : 'Hassle-free returns'}
                  </p>
                </Link>

                <Link
                  href="/shipping-policy"
                  className="group rounded-[20px] p-4 shadow-[0_2px_10px_-4px_rgba(17,24,39,0.08)] hover:shadow-[0_14px_24px_-12px_rgba(16,185,129,0.28)] transition-all duration-300 hover:-translate-y-1 samsung-edge-glitter edge-surface-mint"
                >
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#10B981] to-[#0D9488] text-white shadow-sm flex items-center justify-center mb-3 transition-transform duration-300 group-hover:scale-110">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="text-[12.5px] font-extrabold text-[#111827] dark:text-white group-hover:text-[#047857]">
                    {lang === 'bn' ? 'ডেলিভারি পলিসি' : 'Delivery Policy'}
                  </div>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-0.5 leading-snug">
                    {lang === 'bn' ? '২,৫০০+ এ ফ্রি ডেলিভারি' : 'Free shipping ৳2,500+'}
                  </p>
                </Link>

                <Link
                  href="/shop"
                  className="group rounded-[20px] p-4 shadow-[0_2px_10px_-4px_rgba(17,24,39,0.08)] hover:shadow-[0_14px_24px_-12px_rgba(99,102,241,0.30)] transition-all duration-300 hover:-translate-y-1 samsung-edge-glitter edge-surface-violet"
                >
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#7C3AED] text-white shadow-sm flex items-center justify-center mb-3 transition-transform duration-300 group-hover:scale-110">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <div className="text-[12.5px] font-extrabold text-[#111827] dark:text-white group-hover:text-[#5B21B6]">
                    {lang === 'bn' ? 'সব কালেকশন' : 'Browse Shop'}
                  </div>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-0.5 leading-snug">
                    {lang === 'bn' ? 'নারী, পুরুষ ও বাচ্চাদের' : 'All online arrivals'}
                  </p>
                </Link>
              </div>
            </div>

            {/* RIGHT: Direct Customer Message Box + WhatsApp / Messenger / Call */}
            <div className="lg:col-span-5 rounded-2xl p-5 space-y-4 samsung-edge-glitter edge-surface-sky">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-[#111827] flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-[#D70F64]" />
                    <span>
                      {lang === 'bn' ? 'অনলাইন শপে সরাসরি মেসেজ দিন' : 'Direct Message to Store'}
                    </span>
                  </h3>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {lang === 'bn'
                      ? 'যেকোনো পোশাক, সাইজ বা অর্ডার নিয়ে সরাসরি মেসেজ করুন — অ্যাডমিন সাথে সাথে উত্তর দেবেন।'
                      : 'Ask about sizes, stock, custom orders, or delivery — goes straight to our store inbox.'}
                  </p>
                </div>
              </div>

              {/* Instant Chat / Call Buttons */}
              <div className="grid grid-cols-3 gap-2">
                <a
                  href={`https://wa.me/${(settings?.whatsappNumber || '8801700000000').replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#DCFCE7] hover:bg-[#BBF7D0] text-[#15803D] py-2 px-2 text-xs font-extrabold transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>WhatsApp</span>
                </a>
                <a
                  href={`https://m.me/${settings?.messengerHandle || 'styleorabd'}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] py-2 px-2 text-xs font-extrabold transition-colors"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>Messenger</span>
                </a>
                <a
                  href={`tel:${settings?.supportPhone || '+8801700000000'}`}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#FCE7F1] hover:bg-[#FBCFE8] text-[#D70F64] py-2 px-2 text-xs font-extrabold transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'bn' ? 'সরাসরি কল' : 'Call Us'}</span>
                </a>
              </div>

              {/* Direct Message Form */}
              <form
                onSubmit={handleSendDirectMessage}
                data-testid="online-message-form"
                className="space-y-3 pt-1"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={msgName}
                    onChange={(e) => setMsgName(e.target.value)}
                    data-testid="msg-name-input"
                    placeholder={lang === 'bn' ? 'আপনার নাম *' : 'Your Name *'}
                    className="w-full h-10 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#0B0F19] px-3 text-sm text-[#111827] dark:text-[#F8FAFC] focus:border-[#D70F64] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
                    required
                  />
                  <input
                    type="tel"
                    value={msgPhone}
                    onChange={(e) => setMsgPhone(e.target.value)}
                    data-testid="msg-phone-input"
                    placeholder={lang === 'bn' ? 'মোবাইল নম্বর (017...) *' : 'Mobile (017...) *'}
                    className="w-full h-10 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#0B0F19] px-3 text-sm text-[#111827] dark:text-[#F8FAFC] focus:border-[#D70F64] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
                    required
                  />
                </div>

                <select
                  value={msgTopic}
                  onChange={(e) => setMsgTopic(e.target.value)}
                  data-testid="msg-topic-select"
                  className="w-full h-10 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#0B0F19] px-3 text-sm font-medium text-[#111827] dark:text-[#F8FAFC] focus:border-[#D70F64] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
                >
                  <option value="সাইজ ও পোশাক তথ্য">
                    {lang === 'bn' ? 'বিষয়: সাইজ ও পোশাক তথ্য' : 'Topic: Size & Product Info'}
                  </option>
                  <option value="অর্ডার ও ডেলিভারি">
                    {lang === 'bn' ? 'বিষয়: অর্ডার ও হোম ডেলিভারি' : 'Topic: Order & Delivery'}
                  </option>
                  <option value="কাস্টম / পাইকারি অর্ডার">
                    {lang === 'bn' ? 'বিষয়: কাস্টম বা পাইকারি অর্ডার' : 'Topic: Custom / Bulk Order'}
                  </option>
                  <option value="রিটার্ন ও এক্সচেঞ্জ">
                    {lang === 'bn' ? 'বিষয়: রিটার্ন ও এক্সচেঞ্জ' : 'Topic: Return & Exchange'}
                  </option>
                </select>

                <textarea
                  rows={3}
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  data-testid="msg-text-input"
                  placeholder={
                    lang === 'bn'
                      ? 'আপনার পছন্দের পোশাক, সাইজ বা ঠিকানা সম্পর্কে লিখুন...'
                      : 'Write about the product, size, or delivery details...'
                  }
                  className="w-full rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#0B0F19] px-3 py-2.5 text-sm text-[#111827] dark:text-[#F8FAFC] focus:border-[#D70F64] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none resize-none"
                  required
                />

                {msgError ? (
                  <p className="text-xs font-semibold text-[#DC2626]">{msgError}</p>
                ) : null}

                {msgSentSummary ? (
                  <div
                    data-testid="msg-sent-banner"
                    className="rounded-xl bg-[#DCFCE7] border border-[#86EFAC] px-3.5 py-2.5 text-xs text-[#166534] font-semibold flex items-center gap-2"
                  >
                    <Check className="w-4 h-4 shrink-0" />
                    <span>
                      {lang === 'bn'
                        ? `ধন্যবাদ ${msgSentSummary.name}! আপনার মেসেজ (#${toBengaliDigits(msgSentSummary.id)}) ইনবক্সে জমা হয়েছে।`
                        : `Thanks ${msgSentSummary.name}! Your message (#${msgSentSummary.id}) is in our inbox.`}
                    </span>
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={msgSending}
                  data-testid="msg-submit-btn"
                  className="w-full h-11 rounded-xl bg-[#111827] hover:bg-[#D70F64] disabled:opacity-60 text-white text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {msgSending
                      ? lang === 'bn'
                        ? 'পাঠানো হচ্ছে...'
                        : 'Sending...'
                      : lang === 'bn'
                      ? 'মেসেজ পাঠান'
                      : 'Send Direct Message'}
                  </span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* 4. INTERACTIVE OUTFIT MIX & MATCH STUDIO + 30S STYLE QUIZ */}
      {settings?.showOutfitInspiration !== false ? (
      <section
        id="outfit-inspiration"
        className="mx-auto max-w-[1440px] px-4 sm:px-8 py-5 scroll-mt-20"
      >
        <RevealSection>
          <InteractiveOutfitStudio
            products={products}
            onOpenArticles={() => setArticlesOpen(true)}
          />
        </RevealSection>
      </section>
      ) : null}

      {/* 5. 2-COLUMN VIBRANT ROW: "Just Dropped" & "Limited Edition" */}
      {settings?.showJustDropped !== false || settings?.showLimitedEdition !== false ? (
      <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-5">
        <RevealSection delayMs={60}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Foodora Pink "Just Dropped" Container */}
          {settings?.showJustDropped !== false ? (
          <div className={`${settings?.showLimitedEdition === false ? 'lg:col-span-12' : 'lg:col-span-6'} rounded-3xl bg-gradient-to-br from-[#D70F64] via-[#E11D6F] to-[#9D174D] text-white p-5 sm:p-6 flex flex-col justify-between shadow-md`}>
            <div className="flex items-center justify-between mb-4 gap-2">
              <div className="flex items-center gap-2">
                <h2 className="font-script text-3xl sm:text-4xl text-white">
                  {lang === 'bn' ? 'সদ্য এসেছে' : 'Just Dropped'}
                </h2>
                <Sparkles className="w-5 h-5 text-[#F9C823] animate-float-slow" />
              </div>
              <div className="flex items-center gap-2">
                <div className="flex md:hidden items-center gap-1">
                  <button
                    type="button"
                    aria-label={lang === 'bn' ? 'আগের নতুন পণ্য' : 'Previous dropped item'}
                    onClick={() =>
                      justDroppedSliderRef.current?.scrollBy({ left: -200, behavior: 'smooth' })
                    }
                    className="w-7 h-7 rounded-full bg-white/20 hover:bg-white hover:text-[#D70F64] text-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={lang === 'bn' ? 'পরের নতুন পণ্য' : 'Next dropped item'}
                    onClick={() =>
                      justDroppedSliderRef.current?.scrollBy({ left: 200, behavior: 'smooth' })
                    }
                    className="w-7 h-7 rounded-full bg-white/20 hover:bg-white hover:text-[#D70F64] text-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                <Link
                  href="/new-arrivals"
                  className="text-xs font-extrabold uppercase tracking-wider border-b-2 border-white/80 pb-0.5 hover:text-[#F9C823] hover:border-[#F9C823] transition-colors whitespace-nowrap"
                >
                  {lang === 'bn' ? 'সব দেখুন' : 'VIEW ALL'}
                </Link>
              </div>
            </div>

            <div
              ref={justDroppedSliderRef}
              className="flex overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar gap-3 pb-1 md:grid md:grid-cols-3 md:gap-3.5 md:overflow-visible md:pb-0"
            >
              {droppedList.map((item, dIdx) => {
                const price = item.discountedPrice ?? item.originalPrice;
                const firstVariant = item.variants.find((v) => v.isActive && v.stockQuantity > 0);
                const itemTitle = lang === 'bn' && item.nameBn ? item.nameBn : item.name;
                const miniSurfaces = [
                  'edge-surface-rose',
                  'edge-surface-amber',
                  'edge-surface-mint',
                ];
                return (
                  <div
                    key={item.id}
                    className={`w-[58%] sm:w-[38%] md:w-auto shrink-0 snap-start relative text-[#111827] rounded-[20px] p-2 flex flex-col justify-between group transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5 shadow-[0_8px_20px_-10px_rgba(0,0,0,0.35)] hover:shadow-[0_14px_26px_-10px_rgba(0,0,0,0.42)] samsung-edge-glitter ${miniSurfaces[dIdx % miniSurfaces.length]}`}
                  >
                    <span className="absolute top-3 left-3 z-10 px-2 h-5 rounded-md bg-[#111827] text-[#F9C823] text-[9px] font-extrabold uppercase tracking-wider flex items-center justify-center shadow-xs">
                      {lang === 'bn' ? 'নতুন' : 'NEW'}
                    </span>
                    <Link
                      href={`/products/${item.slug}`}
                      className="block aspect-square rounded-[13px] overflow-hidden bg-white/70"
                    >
                      <img
                        src={item.mainImageUrl}
                        alt={itemTitle}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                      />
                    </Link>
                    <div className="pt-2.5 px-1 pb-0.5 space-y-1.5">
                      <Link
                        href={`/products/${item.slug}`}
                        className="block text-[11.5px] sm:text-xs font-extrabold text-[#111827] line-clamp-1 hover:text-[#D70F64] transition-colors"
                      >
                        {itemTitle}
                      </Link>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11.5px] sm:text-xs font-mono font-black text-[#D70F64] tabular-nums">
                          {formatBdt(price, lang)}
                        </span>
                        {firstVariant ? (
                          <button
                            type="button"
                            onClick={() => addToCart(item, firstVariant, 1)}
                            className="text-[10px] font-extrabold px-2.5 py-1 rounded-lg bg-[#111827] text-white hover:bg-[#D70F64] transition-colors cursor-pointer active:scale-95 shadow-2xs"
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
          ) : null}

          {/* Right Sunny Yellow "Limited Edition" Container with 3D Pink Pedestal */}
          {settings?.showLimitedEdition !== false ? (
          <div className={`${settings?.showJustDropped === false ? 'lg:col-span-12' : 'lg:col-span-6'} rounded-3xl bg-gradient-to-br from-[#FDE047] via-[#F9C823] to-[#F59E0B] text-[#111827] p-6 sm:p-7 grid grid-cols-1 sm:grid-cols-12 items-center gap-5 shadow-md overflow-hidden relative group`}>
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
                  className="inline-flex items-center gap-2 bg-white hover:bg-[#111827] hover:text-white text-[#111827] px-5 py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider shadow-sm transition-all duration-200 hover:-translate-y-0.5"
                >
                  {lang === 'bn' ? 'এখনই দেখুন' : 'DISCOVER NOW'} <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </div>
            </div>

            <div className="sm:col-span-6 flex flex-col items-center justify-end relative">
              <Link
                href={limitedEditionItem ? `/products/${limitedEditionItem.slug}` : '/panjabi'}
                className="block w-full max-w-[200px] relative z-10"
              >
                <div className="aspect-square rounded-2xl p-[2px] samsung-edge-glitter-frame mx-auto w-[86%] relative z-10 -mb-3 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-2">
                  <div className="w-full h-full rounded-[14px] overflow-hidden bg-white">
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
                </div>
                {/* 3D Foodora Pink Display Pedestal matching Yellow Box Pedestal in Reference */}
                <div className="pt-4 pb-2.5 px-3 bg-gradient-to-b from-[#E21B70] to-[#B80B54] rounded-xl text-center shadow-lg border-t-2 border-white/40 transition-shadow duration-300 group-hover:shadow-xl">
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
          ) : null}
        </div>
        </RevealSection>
      </section>
      ) : null}

      {/* 6. 4-COLUMN TRUST STRIP (Directly matching Uploaded Design Order) */}
      {settings?.showTrustStrip !== false ? (
      <section className="border-t border-b border-[#F1DCE6] dark:border-[#1E293B] bg-gradient-to-r from-[#FFF5F9] via-[#FFFBEB] to-[#F0F9FF] dark:from-[#121625] dark:via-[#141720] dark:to-[#0F1926] py-7 mt-2 transition-colors duration-200">
        <RevealSection className="mx-auto max-w-[1440px] px-4 sm:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {[
            {
              Icon: Truck,
              title: lang === 'bn' ? 'ফ্রি ডেলিভারি' : 'FREE SHIPPING',
              desc: lang === 'bn' ? 'ঢাকায় ৩,০০০৳+ অর্ডারে ফ্রি' : 'Inside Dhaka over ৳3,000',
              card: 'bg-white/90 border-[#FBCFE8] dark:bg-[#1C1420] dark:border-[#9D174D]/40',
              badge: 'bg-gradient-to-br from-[#E21B70] to-[#B80B54] text-white',
            },
            {
              Icon: RotateCcw,
              title: lang === 'bn' ? 'সহজ এক্সচেঞ্জ' : 'EASY RETURNS',
              desc: lang === 'bn' ? '৭ দিনের মধ্যে সাইজ পরিবর্তন' : 'Simple 7-day size exchange',
              card: 'bg-white/90 border-[#FDE68A] dark:bg-[#1F1A11] dark:border-[#92400E]/40',
              badge: 'bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white',
            },
            {
              Icon: ShieldCheck,
              title: lang === 'bn' ? 'নিরাপদ পেমেন্ট' : 'SECURE PAYMENT',
              desc: lang === 'bn' ? 'COD, বিকাশ, নগদ, রকেট ও উপায়' : 'COD, bKash, Nagad, Rocket, Upay & Cards',
              card: 'bg-white/90 border-[#A7F3D0] dark:bg-[#10201C] dark:border-[#047857]/40',
              badge: 'bg-gradient-to-br from-[#10B981] to-[#0D9488] text-white',
            },
            {
              Icon: Headphones,
              title: lang === 'bn' ? 'সরাসরি সাপোর্ট' : 'STYLE SUPPORT',
              desc: lang === 'bn' ? 'ঢাকা টিম সবসময় আপনার পাশে' : "We're here to help in Dhaka",
              card: 'bg-white/90 border-[#BAE6FD] dark:bg-[#111D2E] dark:border-[#0369A1]/40',
              badge: 'bg-gradient-to-br from-[#0EA5E9] to-[#4F46E5] text-white',
            },
          ].map(({ Icon, title, desc, card, badge }) => (
            <div
              key={title}
              className={`group flex items-center gap-3.5 rounded-[18px] border ${card} px-4 py-3.5 shadow-[0_2px_10px_-6px_rgba(17,24,39,0.1)] hover:shadow-[0_10px_22px_-12px_rgba(17,24,39,0.2)] hover:-translate-y-0.5 transition-all duration-200`}
            >
              <div className={`w-10 h-10 rounded-2xl ${badge} flex items-center justify-center shrink-0 shadow-sm transition-transform duration-300 group-hover:scale-110`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#111827] dark:text-white">
                  {title}
                </h3>
                <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] mt-0.5 leading-snug">{desc}</p>
              </div>
            </div>
          ))}
        </RevealSection>
      </section>
      ) : null}

      {/* 7.5 HOW TO ORDER VIDEO GUIDE (YOUTUBE EMBED) */}
      <section
        id="how-to-order-video"
        className="mx-auto max-w-[1440px] px-4 sm:px-8 pb-8 scroll-mt-20"
      >
        <OrderGuideVideoSection />
      </section>

      {/* 8. FREE INTERACTIVE BANGLADESH DELIVERY HUBS & SHOWROOM MAP */}
      {settings?.showStoreMapSection !== false ? (
        <section
          id="delivery-map-section"
          className="mx-auto max-w-[1440px] px-4 sm:px-8 pb-10 scroll-mt-20"
        >
          <FreeBangladeshMap />
        </section>
      ) : null}

      {/* Foodora-Style Floating Quick-Checkout Bag Pill Bar whenever items are in cart */}
      {cartCount > 0 ? (
        <div className="fixed bottom-4 left-3 right-16 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 z-30 no-print flex justify-start sm:justify-center">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="flex items-center gap-2 sm:gap-3.5 rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-3.5 sm:px-5 py-2.5 sm:py-3 shadow-2xl border-2 border-white transition-all cursor-pointer max-w-full"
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

      {/* Modal: "SEE THE STORY" Lookbook Story + Order Guide Video */}
      {storyOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'bn' ? 'নতুন সিজন লুকবুক' : 'New Season Lookbook'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setStoryOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#131A2A] dark:text-[#F1F5F9] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-7 shadow-2xl space-y-5 relative border border-[#F1DCE6] dark:border-white/10">
            <button
              type="button"
              onClick={() => setStoryOpen(false)}
              aria-label="Close story"
              className="absolute top-4 right-4 z-10 p-2 rounded-full bg-[#FFF5F9] hover:bg-[#FFE4EF] text-[#111827] dark:bg-white/10 dark:hover:bg-white/20 dark:text-white cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="pr-10">
              <span className="inline-block bg-[#F9C823] text-[#111827] px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider">
                {lang === 'bn' ? 'ভিডিও গাইড ও লুকবুক' : 'Video Guide & Lookbook'}
              </span>
              <h3 className="font-script text-3xl sm:text-4xl text-[#D70F64] dark:text-[#FF7EB3] mt-2">
                {lang === 'bn' ? 'ঢাকা স্টুডিও ফ্যাশন স্টোরি' : 'Meet Your New Season in Dhaka'}
              </h3>
              <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] mt-1.5 leading-relaxed">
                {lang === 'bn'
                  ? '১ মিনিটে দেখে নিন কীভাবে STYLEORA থেকে অর্ডার করবেন, এবং ঘুরে দেখুন নতুন কালেকশন।'
                  : 'Watch our 1-minute HD ordering walkthrough and explore the latest Banani studio collections.'}
              </p>
            </div>
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[#F1DCE6] dark:border-white/15 bg-[#0F172A] shadow-lg">
              <iframe
                src={ORDER_GUIDE_EMBED_URL}
                title={
                  lang === 'bn'
                    ? 'STYLEORA কীভাবে অর্ডার করবেন ভিডিও গাইড'
                    : 'How to order on STYLEORA video guide'
                }
                className="absolute inset-0 h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                {
                  img: '/images/hero_cartoon_women.jpg',
                  label: lang === 'bn' ? 'নারীদের কালেকশন' : 'Womenswear',
                  href: '/women',
                },
                {
                  img: '/images/hero_cartoon_streetwear.jpg',
                  label: lang === 'bn' ? 'পুরুষদের কালেকশন' : 'Menswear',
                  href: '/men',
                },
                {
                  img: '/images/hero_panjabi_editorial.jpg',
                  label: lang === 'bn' ? 'পাঞ্জাবি এডিট' : 'Panjabi Edit',
                  href: '/panjabi',
                },
              ].map((s) => (
                <Link
                  key={s.href}
                  href={s.href}
                  onClick={() => setStoryOpen(false)}
                  className="group rounded-2xl overflow-hidden border border-[#F1DCE6] dark:border-white/10 bg-white dark:bg-white/[0.04]"
                >
                  <div className="aspect-[3/4] overflow-hidden">
                    <img
                      src={s.img}
                      alt={s.label}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <p className="py-2 text-center text-[11px] sm:text-xs font-bold text-[#111827] dark:text-[#F1F5F9]">
                    {s.label}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal: "Fashion Articles" Style Guide Reader */}
      {articlesOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'bn' ? 'ফ্যাশন আর্টিকেল ও স্টাইল গাইড' : 'Fashion Articles & Style Guides'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setArticlesOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#131A2A] dark:text-[#F1F5F9] rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-5 relative max-h-[85vh] overflow-y-auto border border-transparent dark:border-white/10">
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

      {/* Modal: Storefront QR Share Card */}
      {storeQrOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'bn' ? 'স্টোর QR কোড' : 'Store QR Code'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setStoreQrOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#131A2A] dark:text-[#F1F5F9] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 relative border border-transparent dark:border-white/10">
            <button
              type="button"
              onClick={() => setStoreQrOpen(false)}
              aria-label="Close store QR modal"
              className="absolute top-4 right-4 p-2 rounded-full bg-[#FFF5F9] hover:bg-[#FFE4EF] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <QrCodeCard
              value={originUrl}
              title={`${settings?.brandName || 'STYLEORA'} Bangladesh Shop`}
              titleBn={`${settings?.brandName || 'STYLEORA'} অনলাইন শপ`}
              subtitle="Scan to browse our full Bangladesh collection directly from mobile."
              subtitleBn="মোবাইল ক্যামেরা দিয়ে স্ক্যান করে সরাসরি শপিং করুন।"
              downloadFileName="styleora-shop-qr.png"
              className="border-0 p-0 shadow-none"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
