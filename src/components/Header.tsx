'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  Heart,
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
import { BANGLADESH_DISTRICTS, DHAKA_AREAS, UI_COPY } from '@/lib/bangladesh';

export function Header() {
  const router = useRouter();
  const {
    lang,
    setLang,
    deliveryLocation,
    setDeliveryLocation,
    user,
    settings,
    cartCount,
    setIsCartOpen,
    wishlistIds,
    showToast,
  } = useStore();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [draftDistrict, setDraftDistrict] = useState(deliveryLocation.district);
  const [draftArea, setDraftArea] = useState(deliveryLocation.area);

  useEffect(() => {
    if (!locationModalOpen && !mobileMenuOpen && !searchOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLocationModalOpen(false);
        setMobileMenuOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [locationModalOpen, mobileMenuOpen, searchOpen]);

  const t = UI_COPY[lang];
  const brandName = settings?.brandName || 'STYLEORA';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    setSearchOpen(false);
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const handleSaveLocation = (e: React.FormEvent) => {
    e.preventDefault();
    setDeliveryLocation({
      district: draftDistrict,
      area: draftArea.trim() || 'Sadar',
    });
    setLocationModalOpen(false);
    showToast(
      lang === 'bn'
        ? `ডেলিভারি এলাকা সেট হয়েছে: ${draftArea || 'সদর'}, ${draftDistrict}`
        : `Delivery set to ${draftArea || 'Sadar'}, ${draftDistrict}`
    );
  };

  const showAnnouncement = settings?.announcementEnabled !== false;
  const announcementMsg =
    lang === 'bn'
      ? settings?.announcementTextBn ||
        '৩,০০০৳+ অর্ডারে ঢাকায় ফ্রি এক্সপ্রেস ডেলিভারি · STYLE15 কোডে ১৫% ছাড়'
      : settings?.announcementText ||
        'Complimentary Express Delivery inside Dhaka on orders over ৳3,000 · Use code STYLE15 for 15% off';

  return (
    <header className="sticky top-0 z-40 w-full bg-[#D70F64] text-white no-print shadow-xs">
      {showAnnouncement ? (
        <div className="bg-[#111827] text-white text-[11px] font-semibold py-1.5 px-4 text-center tracking-wide border-b border-white/10">
          <span className="text-[#F9C823] mr-1.5 font-extrabold">★</span>
          <span>{announcementMsg}</span>
        </div>
      ) : null}
      <div className="mx-auto max-w-[1440px] px-3 sm:px-8 h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Hamburger Icon + Brand Wordmark + Foodora-style Delivery Area Trigger */}
        <div className="flex items-center gap-1.5 sm:gap-3.5 shrink-0">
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
            className="font-editorial text-base sm:text-2xl tracking-[0.08em] sm:tracking-[0.14em] font-extrabold text-white uppercase whitespace-nowrap"
          >
            {brandName}
          </Link>

          <button
            type="button"
            onClick={() => {
              setDraftDistrict(deliveryLocation.district);
              setDraftArea(deliveryLocation.area);
              setLocationModalOpen(true);
            }}
            className="hidden xl:inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white px-3 py-1 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
            title={lang === 'bn' ? 'ডেলিভারি এলাকা পরিবর্তন করুন' : 'Choose Delivery Area (Bangladesh)'}
          >
            <MapPin className="w-3.5 h-3.5 text-[#F9C823] shrink-0" />
            <span>
              {deliveryLocation.area}, {deliveryLocation.district}
            </span>
            <span className="hidden 2xl:inline text-[#F9C823] font-bold">
              · {deliveryLocation.district === 'Dhaka' ? (lang === 'bn' ? '২৪–৪৮ ঘণ্টা' : '24–48H') : lang === 'bn' ? '২–৪ দিন' : '2–4D'}
            </span>
          </button>
        </div>

        {/* Center: Clean 5-Link Navigation */}
        <nav className="hidden lg:flex items-center gap-4 2xl:gap-7 text-[12px] 2xl:text-[13px] font-semibold tracking-[0.02em] text-white/95">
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
        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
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
              className={`px-1.5 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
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
              className={`px-1.5 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer ${
                lang === 'en'
                  ? 'bg-white text-[#D70F64] shadow-xs'
                  : 'text-white hover:text-[#F9C823]'
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search products"
            className="p-1 sm:p-1.5 rounded-full text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <Search className="w-[18px] h-[18px] sm:w-[19px] sm:h-[19px]" />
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
            className="relative p-1 sm:p-1.5 rounded-full text-white hover:bg-white/15 transition-colors"
            title={t.wishlist}
          >
            <Heart className="w-[18px] h-[18px] sm:w-[19px] sm:h-[19px]" />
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
            className="inline-flex items-center gap-1 rounded-full bg-[#F9C823] hover:bg-[#ffe066] text-[#111827] px-2 sm:px-2.5 py-1 text-[11px] font-extrabold tracking-wide transition-colors whitespace-nowrap shrink-0 shadow-xs"
            title={lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Panel'}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{lang === 'bn' ? 'অ্যাডমিন' : 'Admin'}</span>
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
            className="p-1 sm:p-1.5 rounded-full text-white hover:bg-white/15 transition-colors inline-flex items-center"
            title={user ? user.fullName : t.account}
          >
            {user && ['super_admin', 'admin'].includes(user.role) ? (
              <ShieldCheck className="w-[18px] h-[18px] sm:w-[19px] sm:h-[19px] text-[#F9C823]" />
            ) : (
              <User className="w-[18px] h-[18px] sm:w-[19px] sm:h-[19px]" />
            )}
          </Link>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Open shopping bag"
            className="relative p-1 sm:p-1.5 rounded-full text-white hover:bg-white/15 transition-colors flex items-center cursor-pointer"
          >
            <ShoppingBag className="w-[18px] h-[18px] sm:w-[19px] sm:h-[19px]" />
            <span className="absolute -top-0.5 -right-0.5 bg-[#111827] text-white text-[10px] font-bold min-w-[17px] h-[17px] px-1 rounded-full flex items-center justify-center font-mono tabular-nums">
              {cartCount}
            </span>
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {searchOpen ? (
        <div className="bg-white border-b border-[#F1DCE6] px-4 sm:px-8 py-3 text-[#111827] shadow-sm">
          <form onSubmit={handleSearchSubmit} className="mx-auto max-w-3xl flex items-center gap-3">
            <Search className="w-4 h-4 text-[#475569] shrink-0" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="flex-1 bg-transparent text-sm outline-none text-[#111827] placeholder:text-[#64748B]"
            />
            <button
              type="submit"
              className="bg-[#D70F64] hover:bg-[#B80B54] text-white px-5 py-2 rounded-full text-xs uppercase tracking-wider font-bold transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'খুঁজুন' : 'Search'}
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="p-1.5 text-[#475569] hover:text-[#111827] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : null}

      {/* Foodora-Style Delivery Area Picker Modal */}
      {locationModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'bn' ? 'ডেলিভারি এলাকা বাছাই করুন' : 'Choose Delivery Area'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLocationModalOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 text-[#111827]"
        >
          <form
            onSubmit={handleSaveLocation}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 relative"
          >
            <button
              type="button"
              onClick={() => setLocationModalOpen(false)}
              aria-label="Close delivery location picker"
              className="absolute top-5 right-5 p-2 rounded-full bg-[#FFF5F9] hover:bg-[#FFE4EF] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-full bg-[#D70F64]/10 text-[#D70F64] flex items-center justify-center">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-editorial text-lg">
                  {lang === 'bn' ? 'ডেলিভারি এলাকা বাছাই করুন' : 'Delivery Area (Bangladesh)'}
                </h3>
                <p className="text-xs text-[#475569]">
                  {lang === 'bn'
                    ? 'দ্রুত ডেলিভারি ও অটো-ফিল চেকআউটের জন্য এলাকা সেট করুন'
                    : 'Fast Foodora-style dispatch & auto-filled checkout'}
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#475569] mb-1">
                  {lang === 'bn' ? 'জেলা' : 'District'}
                </label>
                <select
                  value={draftDistrict}
                  onChange={(e) => {
                    const nextD = e.target.value;
                    setDraftDistrict(nextD);
                    setDraftArea(nextD === 'Dhaka' ? 'Banani' : 'Sadar');
                  }}
                  className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
                >
                  {BANGLADESH_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#475569] mb-1">
                  {lang === 'bn' ? 'থানা / এলাকা' : 'Thana / Area'}
                </label>
                {draftDistrict === 'Dhaka' ? (
                  <select
                    value={draftArea}
                    onChange={(e) => setDraftArea(e.target.value)}
                    className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
                  >
                    {DHAKA_AREAS.map((ar) => (
                      <option key={ar} value={ar}>
                        {ar}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={draftArea}
                    onChange={(e) => setDraftArea(e.target.value)}
                    placeholder={lang === 'bn' ? 'এলাকা / সদর' : 'Area / Sadar'}
                    className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
                  />
                )}
              </div>

              <div className="rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-3.5 text-xs space-y-1">
                <p className="font-bold text-[#D70F64] flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5" />
                  {draftDistrict === 'Dhaka'
                    ? lang === 'bn'
                      ? 'ঢাকায় ২৪–৪৮ ঘণ্টায় এক্সপ্রেস হোম ডেলিভারি'
                      : 'Express 24–48H Dhaka Hub Dispatch'
                    : lang === 'bn'
                    ? 'সারাদেশে ২–৪ দিনে Steadfast / Pathao কুরিয়ার'
                    : 'Nationwide Steadfast / Pathao Courier (2–4 Days)'}
                </p>
                <p className="text-[#475569]">
                  {draftDistrict === 'Dhaka'
                    ? lang === 'bn'
                      ? 'ডেলিভারি চার্জ ৭০৳ (৩,০০০৳+ অর্ডারে সম্পূর্ণ ফ্রি)'
                      : '৳70 delivery fee (Free on orders ৳3,000+)'
                    : lang === 'bn'
                    ? 'ডেলিভারি চার্জ ১৩০৳ (৪,৫০০৳+ অর্ডারে সম্পূর্ণ ফ্রি)'
                    : '৳130 nationwide fee (Free on orders ৳4,500+)'}
                </p>
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white py-3 text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {lang === 'bn' ? 'ডেলিভারি এলাকা সেট করুন' : 'Set Delivery Location'}
            </button>
          </form>
        </div>
      ) : null}

      {/* Full Navigation Slide-Out Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex">
          <div className="w-80 max-w-[85vw] bg-white text-[#111827] h-full border-r border-[#F1DCE6] p-6 overflow-y-auto flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-[#F1DCE6]">
                <span className="font-editorial text-xl tracking-[0.16em] uppercase text-[#D70F64] font-extrabold">
                  {brandName}
                </span>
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
                    setDraftDistrict(deliveryLocation.district);
                    setDraftArea(deliveryLocation.area);
                    setLocationModalOpen(true);
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-xl bg-[#FFF5F9] border border-[#F1DCE6] px-3 py-2 text-xs font-semibold text-[#111827] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <MapPin className="w-3.5 h-3.5 text-[#D70F64] shrink-0" />
                    <span className="truncate">
                      {deliveryLocation.area}, {deliveryLocation.district}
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
