'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Plus, Sparkles } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { formatBdt, toBengaliDigits } from '@/lib/bangladesh';
import type { Product, ProductVariant } from '@/types/fashion';

let cachedSliderProducts: Product[] | null = null;

interface CartUpsellSliderProps {
  compact?: boolean;
  onNavigate?: () => void;
}

export function CartUpsellSlider({ compact = false, onNavigate }: CartUpsellSliderProps) {
  const { lang, cart, addToCart } = useStore();
  const [products, setProducts] = useState<Product[]>(cachedSliderProducts || []);
  const [loading, setLoading] = useState(!cachedSliderProducts);
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedSizes, setSelectedSizes] = useState<Record<number, string>>({});
  const trackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (cachedSliderProducts && cachedSliderProducts.length > 0) return;
    let cancelled = false;
    fetch('/api/products?sort=bestseller', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data?.products) ? (data.products as Product[]) : [];
        cachedSliderProducts = list;
        setProducts(list);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const recommendations = useMemo(() => {
    const inCartProductIds = new Set(cart.map((c) => c.productId));
    const filtered = products.filter(
      (p) => !inCartProductIds.has(p.id) && p.variants.some((v) => v.isActive && v.stockQuantity > 0)
    );
    const pool = filtered.length > 0 ? filtered : products;
    return pool.slice(0, 10);
  }, [cart, products]);

  const pageCount = Math.max(1, Math.ceil(recommendations.length / (compact ? 2 : 3)));

  useEffect(() => {
    if (activeSlide >= pageCount) setActiveSlide(0);
  }, [activeSlide, pageCount]);

  // Smooth auto-slide while not hovered or interacting
  useEffect(() => {
    if (isPaused || pageCount <= 1) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => {
        const next = (prev + 1) % pageCount;
        const el = trackRef.current;
        if (el) {
          const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
          const targetLeft = pageCount > 1 ? (maxScroll * next) / (pageCount - 1) : 0;
          el.scrollTo({ left: targetLeft, behavior: 'smooth' });
        }
        return next;
      });
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isPaused, pageCount]);

  const goToSlide = (index: number) => {
    const clamped = ((index % pageCount) + pageCount) % pageCount;
    setActiveSlide(clamped);
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const targetLeft = pageCount > 1 ? (maxScroll * clamped) / (pageCount - 1) : 0;
    el.scrollTo({ left: targetLeft, behavior: 'smooth' });
  };

  const handleTrackScroll = () => {
    const el = trackRef.current;
    if (!el || pageCount <= 1) return;
    const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
    const ratio = el.scrollLeft / maxScroll;
    const approx = Math.round(ratio * (pageCount - 1));
    if (approx !== activeSlide) {
      setActiveSlide(Math.max(0, Math.min(pageCount - 1, approx)));
    }
  };

  if (loading && recommendations.length === 0) {
    return (
      <div className="rounded-2xl border border-[#F1DCE6] bg-white p-3.5 animate-pulse space-y-2">
        <div className="h-3.5 w-36 bg-[#FFF5F9] rounded-full" />
        <div className="flex gap-2.5 overflow-hidden">
          <div className="w-40 h-28 rounded-xl bg-[#FFF5F9] shrink-0" />
          <div className="w-40 h-28 rounded-xl bg-[#FFF5F9] shrink-0" />
        </div>
      </div>
    );
  }

  if (recommendations.length === 0) return null;

  return (
    <section
      data-testid="cart-upsell-slider"
      aria-label={lang === 'bn' ? 'আরও পছন্দ হতে পারে স্লাইডার' : 'Recommended items slider'}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className={`rounded-2xl border border-[#F1DCE6] bg-white ${
        compact ? 'p-3.5 space-y-2.5' : 'p-5 sm:p-6 space-y-4 shadow-2xs'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#D70F64] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {lang === 'bn' ? 'কার্টে আরও যোগ করুন (স্লাইডার)' : 'Quick-Add Style Slider'}
            </span>
          </p>
          {!compact ? (
            <p className="text-xs text-[#64748B] mt-0.5">
              {lang === 'bn'
                ? 'ডানে-বামে স্লাইড করে সাইজ বেছে ১-ক্লিকে পছন্দের পোশাক ব্যাগে যোগ করুন'
                : 'Slide horizontally, pick your size, and add trending styles in one click'}
            </p>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[10px] font-mono font-bold text-[#64748B] mr-1">
            {lang === 'bn'
              ? `${toBengaliDigits(activeSlide + 1)}/${toBengaliDigits(pageCount)}`
              : `${activeSlide + 1}/${pageCount}`}
          </span>
          <button
            type="button"
            data-testid="cart-slider-prev"
            aria-label={lang === 'bn' ? 'আগের আইটেম' : 'Previous items'}
            onClick={() => goToSlide(activeSlide - 1)}
            className="w-7 h-7 rounded-full border border-[#F1DCE6] bg-[#FFF5F9] hover:border-[#D70F64] hover:text-[#D70F64] flex items-center justify-center text-[#111827] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            data-testid="cart-slider-next"
            aria-label={lang === 'bn' ? 'পরের আইটেম' : 'Next items'}
            onClick={() => goToSlide(activeSlide + 1)}
            className="w-7 h-7 rounded-full border border-[#F1DCE6] bg-[#FFF5F9] hover:border-[#D70F64] hover:text-[#D70F64] flex items-center justify-center text-[#111827] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        onScroll={handleTrackScroll}
        data-testid="cart-slider-track"
        className="flex gap-2.5 sm:gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar pb-1"
      >
        {recommendations.map((product) => {
          const title = lang === 'bn' && product.nameBn ? product.nameBn : product.name;
          const inStockVariants = product.variants.filter((v) => v.isActive && v.stockQuantity > 0);
          const uniqueSizes = Array.from(new Set(inStockVariants.map((v) => v.size))).slice(0, 4);
          const chosenSize = selectedSizes[product.id] || uniqueSizes[0] || '';
          const activeVariant: ProductVariant | undefined =
            inStockVariants.find((v) => v.size === chosenSize) ||
            inStockVariants[0] ||
            product.variants[0];
          const unitPrice = Math.round(
            (product.discountedPrice ?? product.originalPrice) + (activeVariant?.priceAdjustment || 0)
          );

          return (
            <div
              key={product.id}
              data-testid="cart-slider-card"
              className={`snap-start shrink-0 rounded-xl border border-[#F1DCE6] bg-[#FFF5F9]/55 hover:border-[#D70F64]/60 transition-colors p-2.5 flex flex-col justify-between ${
                compact ? 'w-[186px]' : 'w-[224px] sm:w-[244px]'
              }`}
            >
              <div className="flex gap-2.5 items-start">
                <Link
                  href={`/products/${product.slug}`}
                  onClick={onNavigate}
                  className={`${
                    compact ? 'w-14 h-16' : 'w-16 h-20'
                  } rounded-lg overflow-hidden bg-white border border-[#F1DCE6] shrink-0`}
                >
                  <img
                    src={product.mainImageUrl}
                    alt={title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/products/${product.slug}`}
                    onClick={onNavigate}
                    className="text-[11px] sm:text-xs font-bold text-[#111827] line-clamp-2 hover:text-[#D70F64] leading-snug"
                  >
                    {title}
                  </Link>
                  <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-xs font-extrabold text-[#D70F64]">
                      {formatBdt(unitPrice, lang)}
                    </span>
                    {product.discountPercentage > 0 ? (
                      <span className="text-[9px] font-mono font-extrabold bg-[#FFE4EF] text-[#D70F64] px-1.5 py-0.5 rounded-full">
                        -{lang === 'bn' ? toBengaliDigits(product.discountPercentage) : product.discountPercentage}%
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              {uniqueSizes.length > 0 ? (
                <div className="flex items-center gap-1 mt-2 flex-wrap">
                  {uniqueSizes.map((sz) => {
                    const isActiveSize = sz === chosenSize;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSelectedSizes((prev) => ({ ...prev, [product.id]: sz }))}
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold transition-colors cursor-pointer ${
                          isActiveSize
                            ? 'bg-[#D70F64] text-white'
                            : 'bg-white border border-[#F1DCE6] text-[#475569] hover:border-[#D70F64]'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {activeVariant ? (
                <button
                  type="button"
                  data-testid="cart-slider-add-btn"
                  disabled={activeVariant.stockQuantity <= 0}
                  onClick={() => addToCart(product, activeVariant, 1)}
                  className="mt-2 w-full h-7 rounded-lg bg-[#111827] hover:bg-[#D70F64] disabled:opacity-50 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-[#F9C823]" />
                  <span>{lang === 'bn' ? 'কার্টে যোগ' : 'Add to Bag'}</span>
                </button>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Slider Pagination Dots */}
      {pageCount > 1 ? (
        <div className="flex items-center justify-center gap-1.5 pt-0.5">
          {Array.from({ length: pageCount }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Slide ${idx + 1}`}
              onClick={() => goToSlide(idx)}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === activeSlide ? 'w-5 bg-[#D70F64]' : 'w-1.5 bg-[#F1DCE6] hover:bg-[#D70F64]/50'
              }`}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
