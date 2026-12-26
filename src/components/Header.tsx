'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  Heart,
  Loader2,
  MapPin,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
  Truck,
  ShieldCheck,
} from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { BrandLogo } from '@/components/BrandLogo';
import { HeaderSearchOverlay } from '@/components/HeaderSearchOverlay';
import { ThemeToggle } from '@/components/ThemeToggle';
import { UI_COPY } from '@/lib/bangladesh';
import { formatDeliveryDisplayLabel } from '@/lib/gps-location';

export function Header() {
  const {
    lang,
    setLang,
    deliveryLocation,
    detectingLocation,
    openLocationPicker,
    user,
    settings,
    cartCount,
    setIsCartOpen,
    wishlistIds,
  } = useStore();
  const displayLocationLabel = formatDeliveryDisplayLabel(deliveryLocation);
  const showLocatingSpinner = detectingLocation && !deliveryLocation.source;

  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (mobileMenuOpen || searchOpen)) {
        setMobileMenuOpen(false);
        setSearchOpen(false);
        return;
      }

      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
          return;
        }
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen, searchOpen]);

  const t = UI_COPY[lang];
  const brandName = settings?.brandName || 'STYLEORA';

  const showAnnouncement = settings?.announcementEnabled !== false;
  const announcementMsg =
    lang === 'bn'
      ? settings?.announcementTextBn ||
        '৩,০০০৳+ অর্ডারে ঢাকায় ফ্রি এক্সপ্রেস ডেলিভারি · STYLE15 কোডে ১৫% ছাড়'
      : settings?.announcementText ||
        'Complimentary Express Delivery inside Dhaka on orders over ৳3,000 · Use code STYLE15 for 15% off';

  return (
    <header
      className={`sticky top-0 ${searchOpen ? 'z-50' : 'z-40'} w-full bg-[#D70F64] text-white no-print shadow-xs`}
    >
      <div className="relative z-40 bg-[#D70F64]">
        {showAnnouncement ? (
          <div className="relative bg-[#0B1D2E] text-white text-[10.5px] sm:text-[11px] font-semibold leading-snug py-1.5 px-3 sm:px-4 text-center tracking-wide border-b border-white/10 overflow-hidden">
            <div aria-hidden="true" className="header-glow-track-dark" />
            <div className="relative z-10 text-balance">
              <span className="text-[#F9C823] mr-1.5 font-extrabold">★</span>
              <span>{announcementMsg}</span>
            </div>
          </div>
        ) : null}
        <div className="relative border-b border-black/15">
          <div aria-hidden="true" className="header-glow-track" />
          <div className="relative z-10 mx-auto max-w-[1440px] w-full px-2 min-[400px]:px-2.5 sm:px-5 lg:px-6 xl:px-8 h-14 sm:h-16 flex items-center justify-between gap-1 min-[400px]:gap-1.5 sm:gap-2 xl:gap-3">
        {/* Left: Hamburger Icon + Brand Wordmark + Foodora-style Delivery Area Trigger */}
        <div className="flex items-center gap-1 sm:gap-3.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            className="p-1 sm:p-1.5 rounded-lg text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link
            href="/"
            aria-label={brandName}
            className="group inline-flex items-center shrink-0"
          >
            <BrandLogo brandName={brandName} variant="header" size="md" />
          </Link>

          <button
            type="button"
            data-testid="header-location-trigger"
            onClick={openLocationPicker}
            className="hidden xl:inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer border border-white/20"
            title={lang === 'bn' ? 'GPS ও ম্যাপ দিয়ে ডেলিভারি এলাকা বাছাই করুন' : 'Pick Delivery Area & GPS'}
          >
            {showLocatingSpinner ? (
              <Loader2 className="w-3.5 h-3.5 text-[#F9C823] shrink-0 animate-spin" />
            ) : (
              <MapPin className="w-3.5 h-3.5 text-[#F9C823] shrink-0" />
            )}
            <span className="max-w-[175px] truncate">
              {showLocatingSpinner
                ? lang === 'bn'
                  ? 'এলাকা খোঁজা হচ্ছে...'
                  : 'Locating area...'
                : displayLocationLabel}
            </span>
            <ChevronDown className="w-3 h-3 text-white/80 shrink-0" />
            <span className="hidden 2xl:inline text-[#F9C823] font-bold">
              · {deliveryLocation.district === 'Dhaka' ? (lang === 'bn' ? '২৪–৪৮ ঘণ্টা' : '24–48H') : lang === 'bn' ? '২–৪ দিন' : '2–4D'}
            </span>
          </button>
        </div>

        {/* Center: Clean 5-Link Navigation */}
        <nav className="hidden lg:flex items-center gap-3 xl:gap-5 2xl:gap-7 text-[11.5px] xl:text-[12.5px] 2xl:text-[13px] font-semibold tracking-[0.01em] text-white/95 min-w-0">
          <Link
            href="/shop"
            className="hover:text-[#F9C823] transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'bn' ? 'সব পোশাক' : 'Shop'}
          </Link>
          <Link
            href="/new-arrivals"
            className="hover:text-[#F9C823] transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'bn' ? 'নতুন কালেকশন' : 'New In'}
          </Link>
          <Link
            href="/panjabi"
            className="hover:text-[#F9C823] transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'bn' ? 'পাঞ্জাবি ও স্পেশাল' : 'Collections'}
          </Link>
          <Link
            href="/#outfit-inspiration"
            className="hover:text-[#F9C823] transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'bn' ? 'স্টাইল গাইড' : 'Inspiration'}
          </Link>
          <Link
            href="/shop?discounted=true"
            className="bg-[#F9C823] hover:bg-[#e8b816] text-[#111827] px-3 py-1 rounded-full text-xs font-extrabold tracking-wide transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            {lang === 'bn' ? 'অফার ৬০%' : 'Sale'}
          </Link>
        </nav>

        {/* Right: Utility Icons */}
        <div className="flex items-center gap-0.5 sm:gap-1.5 xl:gap-2 shrink-0">
          <div
            role="group"
            aria-label="Language switch"
            className="inline-flex items-center rounded-full bg-white/15 border border-white/30 p-0.5 shrink-0"
          >
            <button
              type="button"
              data-testid="lang-btn-bn"
              aria-pressed={lang === 'bn'}
              onClick={() => setLang('bn')}
              className={`px-1 min-[400px]:px-1.5 sm:px-2.5 py-0.5 rounded-full text-[9.5px] min-[400px]:text-[10px] sm:text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                lang === 'bn'
                  ? 'bg-white text-[#D70F64] shadow-xs'
                  : 'text-white hover:text-[#F9C823]'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              data-testid="lang-btn-en"
              aria-pressed={lang === 'en'}
              onClick={() => setLang('en')}
              className={`px-1 min-[400px]:px-1.5 sm:px-2.5 py-0.5 rounded-full text-[9.5px] min-[400px]:text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer ${
                lang === 'en'
                  ? 'bg-white text-[#D70F64] shadow-xs'
                  : 'text-white hover:text-[#F9C823]'
              }`}
            >
              EN
            </button>
          </div>

          <ThemeToggle />

          <button
            type="button"
            data-testid="header-search-trigger"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search products"
            aria-expanded={searchOpen}
            title={lang === 'bn' ? 'পোশাক খুঁজুন (/)' : 'Search products (/)'}
            className="p-0.5 min-[400px]:p-1 sm:p-1.5 rounded-full text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <Search className="w-[17px] h-[17px] min-[400px]:w-[18px] min-[400px]:h-[18px] sm:w-[19px] sm:h-[19px]" />
          </button>

          <Link
            href="/track-order"
            aria-label="Track order"
            className="hidden xl:inline-flex p-1.5 rounded-full text-white hover:bg-white/15 transition-colors"
            title={t.trackOrder}
          >
            <Truck className="w-[19px] h-[19px]" />
          </Link>

          <Link
            href="/account?tab=wishlist"
            aria-label="Wishlist"
            className="relative p-0.5 min-[400px]:p-1 sm:p-1.5 rounded-full text-white hover:bg-white/15 transition-colors"
            title={t.wishlist}
          >
            <Heart className="w-[17px] h-[17px] min-[400px]:w-[18px] min-[400px]:h-[18px] sm:w-[19px] sm:h-[19px]" />
            {wishlistIds.length > 0 ? (
              <span className="absolute -top-0.5 -right-0.5 bg-[#F9C823] text-[#111827] text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center font-mono">
                {wishlistIds.length}
              </span>
            ) : null}
          </Link>

          <Link
            href="/admin"
            data-testid="header-admin-link"
            aria-label={lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Panel'}
            className="inline-flex items-center gap-1 rounded-full bg-[#F9C823] hover:bg-[#ffe066] text-[#111827] px-1.5 min-[400px]:px-2 xl:px-2.5 py-1 text-[11px] font-extrabold tracking-wide transition-colors whitespace-nowrap shrink-0 shadow-xs"
            title={lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Panel'}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">{lang === 'bn' ? 'অ্যাডমিন' : 'Admin'}</span>
          </Link>

          <Link
            href={
              user
                ? ['super_admin', 'admin'].includes(user.role)
                  ? '/admin'
                  : user.role === 'delivery_staff' || user.role === 'delivery_manager'
                  ? '/delivery'
                  : '/account'
                : '/login'
            }
            aria-label="Account"
            className="p-0.5 min-[400px]:p-1 sm:p-1.5 rounded-full text-white hover:bg-white/15 transition-colors inline-flex items-center"
            title={user ? user.fullName : t.account}
          >
            {user && ['super_admin', 'admin'].includes(user.role) ? (
              <ShieldCheck className="w-[17px] h-[17px] min-[400px]:w-[18px] min-[400px]:h-[18px] sm:w-[19px] sm:h-[19px] text-[#F9C823]" />
            ) : (
              <User className="w-[17px] h-[17px] min-[400px]:w-[18px] min-[400px]:h-[18px] sm:w-[19px] sm:h-[19px]" />
            )}
          </Link>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Open shopping bag"
            className="relative p-0.5 min-[400px]:p-1 sm:p-1.5 rounded-full text-white hover:bg-white/15 transition-colors flex items-center cursor-pointer"
          >
            <ShoppingBag className="w-[17px] h-[17px] min-[400px]:w-[18px] min-[400px]:h-[18px] sm:w-[19px] sm:h-[19px]" />
            <span className="absolute top-0 right-0 bg-[#111827] text-white text-[9.5px] font-bold min-w-[16px] h-[16px] px-1 rounded-full flex items-center justify-center font-mono tabular-nums">
              {cartCount}
            </span>
          </button>
        </div>
        </div>
        </div>

        {/* Mobile & Tablet Quick Location & GPS Selector Strip */}
        <div className="xl:hidden border-t border-white/15 bg-[#C00C58] px-3 sm:px-5 lg:px-6 py-1.5">
          <button
            type="button"
            data-testid="mobile-location-trigger"
            onClick={openLocationPicker}
            className="w-full flex items-center justify-between gap-2 text-[11px] font-semibold text-white cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              {showLocatingSpinner ? (
                <Loader2 className="w-3.5 h-3.5 text-[#F9C823] shrink-0 animate-spin" />
              ) : (
                <MapPin className="w-3.5 h-3.5 text-[#F9C823] shrink-0" />
              )}
              <span className="text-white/80">
                {lang === 'bn' ? 'ডেলিভারি:' : 'Deliver to:'}
              </span>
              <strong className="font-bold truncate">
                {showLocatingSpinner
                  ? lang === 'bn'
                    ? 'খোঁজা হচ্ছে...'
                    : 'Locating...'
                  : displayLocationLabel}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-[#F9C823] shrink-0">
              <span>{lang === 'bn' ? 'GPS / পরিবর্তন' : 'GPS / Change'}</span>
              <ChevronDown className="w-3 h-3" />
            </span>
          </button>
        </div>
      </div>

      <HeaderSearchOverlay
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        lang={lang}
        placeholder={t.searchPlaceholder}
      />

      {/* Full Navigation Slide-Out Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex">
          <div className="w-80 max-w-[85vw] bg-white text-[#111827] h-full border-r border-[#F1DCE6] p-6 overflow-y-auto flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-[#F1DCE6]">
                <BrandLogo brandName={brandName} variant="light" size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-1.5 rounded-full hover:bg-[#FFF5F9] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="pt-4 pb-3 border-b border-[#F1DCE6] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                    {lang === 'bn' ? 'ভাষা' : 'Language'}
                  </span>
                  <div className="inline-flex rounded-full bg-[#FFF5F9] border border-[#F1DCE6] p-0.5">
                    <button
                      type="button"
                      data-testid="drawer-lang-bn"
                      onClick={() => setLang('bn')}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                        lang === 'bn' ? 'bg-[#D70F64] text-white' : 'text-[#475569]'
                      }`}
                    >
                      বাংলা
                    </button>
                    <button
                      type="button"
                      data-testid="drawer-lang-en"
                      onClick={() => setLang('en')}
                      className={`px-3 py-1 rounded-full text-[11px] font-mono font-bold cursor-pointer ${
                        lang === 'en' ? 'bg-[#D70F64] text-white' : 'text-[#475569]'
                      }`}
                    >
                      EN
                    </button>
                  </div>
                </div>
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full flex items-center justify-between gap-2 rounded-xl bg-[#D70F64] text-white px-3.5 py-2.5 text-xs font-extrabold tracking-wide shadow-xs"
                >
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#F9C823] shrink-0" />
                    <span>{lang === 'bn' ? 'অ্যাডমিন প্যানেল খুলুন' : 'Open Admin Panel'}</span>
                  </span>
                  <span className="text-[10px] font-mono uppercase text-[#F9C823]">→</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openLocationPicker();
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-xl bg-[#FFF5F9] border border-[#F1DCE6] px-3 py-2 text-xs font-semibold text-[#111827] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <MapPin className="w-3.5 h-3.5 text-[#D70F64] shrink-0" />
                    <span className="truncate">
                      {showLocatingSpinner
                        ? lang === 'bn'
                          ? 'এলাকা খোঁজা হচ্ছে...'
                          : 'Locating...'
                        : displayLocationLabel}
                    </span>
                  </span>
                  <span className="text-[10px] font-bold text-[#D70F64] shrink-0">
                    {lang === 'bn' ? 'পরিবর্তন' : 'Change'}
                  </span>
                </button>
              </div>
              <div className="py-4 space-y-1.5 text-sm font-semibold">
                {(
                  lang === 'bn'
                    ? [
                        ['সব পোশাক দেখুন', '/shop'],
                        ['নতুন কালেকশন', '/new-arrivals'],
                        ['বেস্ট সেলার', '/best-sellers'],
                        ['ট্রেন্ডিং স্টাইল', '/trending'],
                        ['ডিসকাউন্ট অফার', '/shop?discounted=true'],
                        ['পুরুষদের পোশাক', '/men'],
                        ['নারীদের পোশাক', '/women'],
                        ['বাচ্চাদের পোশাক', '/kids'],
                        ['ছেলেদের পোশাক', '/boys'],
                        ['মেয়েদের পোশাক', '/girls'],
                        ['পাঞ্জাবি কালেকশন', '/panjabi'],
                        ['শার্ট কালেকশন', '/shirts'],
                        ['টি-শার্ট', '/t-shirts'],
                        ['জিন্স ও প্যান্ট', '/jeans-pants'],
                        ['হুডি ও জ্যাকেট', '/hoodies-jackets'],
                        ['লাইভ অর্ডার ট্র্যাকিং', '/track-order'],
                      ]
                    : [
                        ['Shop All Styles', '/shop'],
                        ['New Arrivals', '/new-arrivals'],
                        ['Best Sellers', '/best-sellers'],
                        ['Trending Now', '/trending'],
                        ['Discounted Sale', '/shop?discounted=true'],
                        ["Men's Collection", '/men'],
                        ["Women's Collection", '/women'],
                        ["Kids' Collection", '/kids'],
                        ["Boys' Collection", '/boys'],
                        ["Girls' Collection", '/girls'],
                        ['Panjabi Collection', '/panjabi'],
                        ['Shirts', '/shirts'],
                        ['T-Shirts', '/t-shirts'],
                        ['Jeans & Pants', '/jeans-pants'],
                        ['Hoodies & Jackets', '/hoodies-jackets'],
                        ['Live Order Tracking', '/track-order'],
                      ]
                ).map(([label, href]) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-xl hover:bg-[#FFF5F9] hover:text-[#D70F64] text-[#111827] transition-colors"
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-[#F1DCE6] space-y-2 text-xs">
              {user ? (
                <>
                  <Link
                    href="/account"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-2 px-3 rounded-xl font-semibold text-[#111827] hover:bg-[#FFF5F9]"
                  >
                    {lang === 'bn' ? `আমার অ্যাকাউন্ট (${user.fullName})` : `My Account (${user.fullName})`}
                  </Link>
                  {['super_admin', 'admin'].includes(user.role) ? (
                    <Link
                      href="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="block py-2 px-3 rounded-xl font-bold text-[#D70F64] hover:bg-[#FFF5F9]"
                    >
                      {lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Console'}
                    </Link>
                  ) : null}
                  {['delivery_staff', 'delivery_manager', 'admin', 'super_admin'].includes(
                    user.role
                  ) ? (
                    <Link
                      href="/delivery"
                      onClick={() => setMobileMenuOpen(false)}
                      className="block py-2 px-3 rounded-xl font-semibold text-[#D70F64] hover:bg-[#FFF5F9]"
                    >
                      {lang === 'bn' ? 'ডেলিভারি পোর্টাল' : 'Delivery Portal'}
                    </Link>
                  ) : null}
                </>
              ) : (
                <div className="space-y-2">
                  <div className="flex gap-3">
                    <Link
                      href="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex-1 text-center py-2.5 rounded-full bg-[#D70F64] text-white font-bold uppercase tracking-wider"
                    >
                      {lang === 'bn' ? 'লগইন' : 'Sign In'}
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex-1 text-center py-2.5 rounded-full border border-[#D70F64] text-[#D70F64] font-bold uppercase tracking-wider"
                    >
                      {lang === 'bn' ? 'রেজিস্টার' : 'Register'}
                    </Link>
                  </div>
                  <Link
                    href="/login?next=/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block text-center py-2 rounded-full bg-[#FFF5F9] text-[#D70F64] font-bold"
                  >
                    {lang === 'bn' ? 'অ্যাডমিন / স্টোর ওনার লগইন' : 'Store Admin Login'}
                  </Link>
                </div>
              )}
            </div>
          </div>
          <div className="flex-1 bg-black/35 backdrop-blur-[1px]" onClick={() => setMobileMenuOpen(false)} />
        </div>
      ) : null}
    </header>
  );
}
