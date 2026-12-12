'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Eye, Heart, ShoppingBag, Star, X } from 'lucide-react';
import type { Product } from '@/types/fashion';
import { useStore } from '@/components/StoreProvider';
import {
  formatBdt,
  getCardBorderTheme,
  getCategoryLabel,
  toBengaliDigits,
} from '@/lib/bangladesh';

export function ProductCard({ product }: { product: Product }) {
  const { lang, wishlistIds, toggleWishlist, addToCart } = useStore();
  const [hovered, setHovered] = useState(false);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState(false);
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  useEffect(() => {
    if (!quickViewOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickViewOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickViewOpen]);

  const isWishlisted = wishlistIds.includes(product.id);
  const secondImage = product.galleryImages?.[1]?.imageUrl || product.mainImageUrl;
  const displayImage = hovered ? secondImage : product.mainImageUrl;

  const activeVariants = useMemo(
    () => product.variants.filter((v) => v.isActive && v.stockQuantity > 0),
    [product.variants]
  );
  const totalStock = activeVariants.reduce((sum, v) => sum + v.stockQuantity, 0);
  const uniqueColors = Array.from(
    new Map(product.variants.map((v) => [v.color, v.colorHex])).entries()
  );
  const availableSizes = Array.from(new Set(activeVariants.map((v) => v.size)));

  const currentColor = selectedColor || uniqueColors[0]?.[0] || '';
  const currentSize = selectedSize || availableSizes[0] || '';

  const chosenVariant =
    activeVariants.find(
      (v) =>
        (!currentSize || v.size === currentSize) &&
        (!currentColor || v.color === currentColor)
    ) ||
    activeVariants.find((v) => v.size === currentSize) ||
    activeVariants[0];

  const effectivePrice = product.discountedPrice ?? product.originalPrice;
  const title = lang === 'bn' && product.nameBn ? product.nameBn : product.name;
  const theme = getCardBorderTheme(product.id);
  const galleryUrls = Array.from(
    new Set([
      product.mainImageUrl,
      ...(product.galleryImages?.map((g) => g.imageUrl) || []),
    ])
  ).filter(Boolean);

  const handleAddToCart = () => {
    if (!chosenVariant) return;
    addToCart(product, chosenVariant, 1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <>
      <article
        data-testid="product-card"
        className="group flex flex-col rounded-2xl bg-white transition-all duration-200 hover:-translate-y-0.5"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <div
          className={`rounded-2xl p-[3px] ${theme.frameGradient} shadow-xs group-hover:shadow-md transition-shadow duration-200`}
        >
          <div className={`relative aspect-square w-full overflow-hidden rounded-[13px] ${theme.softTint}`}>
            <Link href={`/products/${product.slug}`} className="block w-full h-full">
              <img
                src={displayImage}
                alt={title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
              />
            </Link>

            {product.discountPercentage > 0 ? (
              <span className="absolute top-2 left-2 bg-[#D70F64] text-white px-2 h-6 rounded-full text-[10px] font-mono font-bold flex items-center justify-center shadow-sm">
                -{lang === 'bn' ? toBengaliDigits(product.discountPercentage) : product.discountPercentage}%
              </span>
            ) : product.isNewArrival ? (
              <span className="absolute top-2 left-2 bg-[#111827] text-[#F9C823] px-2 h-6 rounded-full text-[9px] font-bold uppercase tracking-wide flex items-center justify-center shadow-sm">
                {lang === 'bn' ? 'নতুন' : 'NEW'}
              </span>
            ) : null}

            <div className="absolute top-2 right-2 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => void toggleWishlist(product.id)}
                aria-label={lang === 'bn' ? 'উইশলিস্টে রাখুন' : 'Save to wishlist'}
                className="p-1.5 rounded-full bg-white/95 hover:bg-[#FFF5F9] text-[#111827] shadow-sm transition-colors cursor-pointer"
              >
                <Heart
                  className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-[#D70F64] text-[#D70F64]' : ''}`}
                />
              </button>
              <button
                type="button"
                data-testid="quick-view-btn"
                onClick={() => {
                  setActivePhotoIdx(0);
                  setQuickViewOpen(true);
                }}
                aria-label={lang === 'bn' ? `দ্রুত দেখুন: ${title}` : `Quick view ${product.name}`}
                className="p-1.5 rounded-full bg-white/95 hover:bg-[#FFF5F9] text-[#111827] shadow-sm transition-colors cursor-pointer"
                title={lang === 'bn' ? 'দ্রুত প্রিভিউ' : 'Quick View'}
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
            </div>

            {activeVariants.length === 0 ? (
              <div className="absolute inset-x-0 bottom-0 bg-white/92 py-1 text-center text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                {lang === 'bn' ? 'স্টক শেষ' : 'Sold Out'}
              </div>
            ) : null}
          </div>
        </div>

        <div className="px-0.5 pt-2.5 pb-1 space-y-2 flex-1 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[10px] text-[#475569]">
                <span className="font-bold text-[#D70F64] truncate">
                  {getCategoryLabel(product.categorySlug, lang, product.categoryName)}
                </span>
                <span className="inline-flex items-center gap-0.5 font-mono font-semibold text-[#111827] shrink-0 tabular-nums">
                  <Star className="w-2.5 h-2.5 fill-[#F9C823] text-[#F9C823]" />
                  {lang === 'bn'
                    ? toBengaliDigits(product.ratingAvg.toFixed(1))
                    : product.ratingAvg.toFixed(1)}
                </span>
              </div>

              <Link
                href={`/products/${product.slug}`}
                className="block text-[13px] font-bold text-[#111827] hover:text-[#D70F64] transition-colors line-clamp-1 mt-0.5"
              >
                {title}
              </Link>

              <div className="flex items-center justify-between gap-2 mt-1.5">
                <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                  <span className="text-[13px] font-extrabold text-[#111827]">
                    {formatBdt(effectivePrice, lang)}
                  </span>
                  {product.discountedPrice && product.discountedPrice < product.originalPrice ? (
                    <span className="text-[10px] text-[#64748B] line-through">
                      {formatBdt(product.originalPrice, lang)}
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-1">
                  {uniqueColors.slice(0, 3).map(([name, hex]) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setSelectedColor(name)}
                      aria-label={`${name} color`}
                      title={name}
                      className={`w-3 h-3 rounded-full border cursor-pointer transition-transform ${
                        currentColor === name
                          ? 'border-[#111827] scale-110 ring-1 ring-[#D70F64]'
                          : 'border-[#CBD5E1]'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Interactive Size Selector + Unmistakable Add to Cart CTA */}
            <div className="space-y-1.5 pt-1">
              {availableSizes.length > 0 ? (
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1 overflow-x-auto">
                    {availableSizes.slice(0, 4).map((sz) => {
                      const active = currentSize === sz;
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setSelectedSize(sz)}
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#111827] text-white border-[#111827]'
                              : 'bg-[#FFF5F9] text-[#475569] border-[#F1DCE6] hover:border-[#D70F64]'
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-[9px] text-[#64748B] font-mono shrink-0">
                    {totalStock > 0
                      ? lang === 'bn'
                        ? `${toBengaliDigits(totalStock)}টি`
                        : `${totalStock}`
                      : ''}
                  </span>
                </div>
              ) : null}

              <button
                type="button"
                data-testid="add-to-cart-btn"
                disabled={!chosenVariant}
                onClick={handleAddToCart}
                aria-label={
                  lang === 'bn'
                    ? `কার্টে যোগ করুন: ${title}`
                    : `Add to Cart: ${product.name}`
                }
                className={`w-full rounded-xl py-2 px-2.5 text-[11px] font-extrabold tracking-wide inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  justAdded
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#D70F64] hover:bg-[#B80B54] text-white shadow-2xs'
                }`}
              >
                {justAdded ? (
                  <>
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>{lang === 'bn' ? 'কার্টে যুক্ত ✓' : 'Added ✓'}</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {chosenVariant
                        ? lang === 'bn'
                          ? 'কার্টে যোগ করুন'
                          : 'Add to Cart'
                        : lang === 'bn'
                        ? 'স্টক শেষ'
                        : 'Out of Stock'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
      </article>

      {/* Modern Quick View Modal */}
      {quickViewOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickViewOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 no-print"
        >
          <div className={`w-full max-w-2xl rounded-3xl p-[3px] ${theme.frameGradient} shadow-2xl`}>
            <div className="bg-white rounded-[21px] p-5 sm:p-7 relative grid grid-cols-1 sm:grid-cols-12 gap-5 max-h-[90vh] overflow-y-auto">
              <button
                type="button"
                onClick={() => setQuickViewOpen(false)}
                aria-label="Close quick view"
                className="absolute top-4 right-4 z-10 p-2 rounded-full bg-[#FFF5F9] hover:bg-[#FFE4EF] text-[#111827] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="sm:col-span-6 space-y-2.5">
                <div className="aspect-[4/4.5] rounded-2xl overflow-hidden bg-[#FFF5F9] border border-[#F1DCE6]">
                  <img
                    src={galleryUrls[activePhotoIdx] || product.mainImageUrl}
                    alt={title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                {galleryUrls.length > 1 ? (
                  <div className="flex gap-2 overflow-x-auto">
                    {galleryUrls.map((url, idx) => (
                      <button
                        key={url + idx}
                        type="button"
                        onClick={() => setActivePhotoIdx(idx)}
                        className={`w-12 h-14 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                          activePhotoIdx === idx ? 'border-[#D70F64]' : 'border-[#F1DCE6]'
                        }`}
                      >
                        <img
                          src={url}
                          alt={`${title} ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="sm:col-span-6 flex flex-col justify-between space-y-4">
                <div className="space-y-2.5 pr-6">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#D70F64]">
                    {getCategoryLabel(product.categorySlug, lang, product.categoryName)} ·{' '}
                    {product.material}
                  </p>
                  <h3 className="font-editorial text-2xl font-bold text-[#111827] leading-snug">
                    {title}
                  </h3>
                  <div className="flex items-baseline gap-2.5 font-mono tabular-nums">
                    <span className="text-xl font-extrabold text-[#D70F64]">
                      {formatBdt(effectivePrice, lang)}
                    </span>
                    {product.discountedPrice && product.discountedPrice < product.originalPrice ? (
                      <span className="text-sm text-[#64748B] line-through">
                        {formatBdt(product.originalPrice, lang)}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    {product.shortDescription || product.description}
                  </p>

                  {uniqueColors.length > 0 ? (
                    <div className="pt-1">
                      <p className="text-[11px] font-bold text-[#111827] mb-1.5">
                        {lang === 'bn' ? 'কালার:' : 'Color:'}{' '}
                        <span className="font-normal text-[#475569]">{currentColor}</span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {uniqueColors.map(([name, hex]) => (
                          <button
                            key={name}
                            type="button"
                            onClick={() => setSelectedColor(name)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border cursor-pointer ${
                              currentColor === name
                                ? 'border-[#D70F64] bg-[#FFF5F9] font-bold text-[#111827]'
                                : 'border-[#F1DCE6] text-[#475569]'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full border border-[#CBD5E1]"
                              style={{ backgroundColor: hex }}
                            />
                            {name}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {availableSizes.length > 0 ? (
                    <div className="pt-1">
                      <p className="text-[11px] font-bold text-[#111827] mb-1.5">
                        {lang === 'bn' ? 'সাইজ:' : 'Size:'}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {availableSizes.map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setSelectedSize(sz)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border cursor-pointer ${
                              currentSize === sz
                                ? 'bg-[#111827] text-white border-[#111827]'
                                : 'bg-white border-[#F1DCE6] text-[#111827] hover:border-[#D70F64]'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    disabled={!chosenVariant}
                    onClick={() => {
                      handleAddToCart();
                      setQuickViewOpen(false);
                    }}
                    className="w-full rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white py-3 text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {lang === 'bn' ? 'কার্টে যোগ করুন' : 'Add to Cart'}
                  </button>
                  <Link
                    href={`/products/${product.slug}`}
                    onClick={() => setQuickViewOpen(false)}
                    className="block text-center text-xs font-bold text-[#D70F64] hover:underline py-1"
                  >
                    {lang === 'bn' ? 'সম্পূর্ণ বিবরণ ও সাইজ গাইড দেখুন →' : 'View Full Details & Size Guide →'}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
