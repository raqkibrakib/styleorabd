'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Eye, Heart, ShoppingBag, Star, X } from 'lucide-react';
import type { Product } from '@/types/fashion';
import { useStore } from '@/components/StoreProvider';
import { ProductImageGallery } from '@/components/ProductImageGallery';
import { dedupeGalleryImages } from '@/lib/gallery-zoom';
import {
  formatBdt,
  getCardBorderTheme,
  getCategoryLabel,
  toBengaliDigits,
} from '@/lib/bangladesh';

export function ProductCard({
  product,
  edgeGlitter = true,
  themeIndex,
}: {
  product: Product;
  edgeGlitter?: boolean;
  themeIndex?: number;
}) {
  const { lang, wishlistIds, toggleWishlist, addToCart } = useStore();
  const [hovered, setHovered] = useState(false);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState(false);
  const [quickViewOpen, setQuickViewOpen] = useState(false);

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

  const activeVariants = useMemo(
    () => product.variants.filter((v) => v.isActive && v.stockQuantity > 0),
    [product.variants]
  );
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

  const totalStock = activeVariants.reduce((sum, v) => sum + v.stockQuantity, 0);
  const effectivePrice = product.discountedPrice ?? product.originalPrice;
  const title = lang === 'bn' && product.nameBn ? product.nameBn : product.name;
  const theme = getCardBorderTheme(themeIndex ?? product.id);
  const galleryItems = useMemo(
    () => dedupeGalleryImages(product.mainImageUrl, title, product.galleryImages),
    [product.mainImageUrl, title, product.galleryImages]
  );

  const handleAddToCart = () => {
    if (!chosenVariant) return;
    addToCart(product, chosenVariant, 1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  const [imgFailed, setImgFailed] = useState(false);
  const savingsAmount =
    product.discountedPrice && product.discountedPrice < product.originalPrice
      ? product.originalPrice - product.discountedPrice
      : 0;
  const isLowStock = totalStock > 0 && totalStock <= 5;
  const hasSecondImage = Boolean(secondImage && secondImage !== product.mainImageUrl);

  return (
    <>
      <article
        data-testid="product-card"
        className={`group relative flex flex-col rounded-[20px] p-2 ${theme.cardSurface} shadow-[0_2px_10px_-4px_rgba(17,24,39,0.08)] ${theme.hoverShadow} transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5`}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Subtle inner specular edge for jewel-like finish */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-white/90 to-transparent rounded-full"
        />

        {/* Luminous pearl-prism border strictly around the product image */}
        <div
          className={`rounded-[15px] p-[2px] ${
            edgeGlitter
              ? 'samsung-edge-glitter-frame'
              : `${theme.frameGradient} shadow-xs group-hover:shadow-lg`
          } transition-shadow duration-300`}
        >
          <div className={`relative aspect-[4/5] w-full overflow-hidden rounded-[13px] bg-[#F3F1ED] dark:bg-[#1E293B]`}>
            <Link href={`/products/${product.slug}`} className="block relative w-full h-full">
              {imgFailed ? (
                <div className={`w-full h-full flex flex-col items-center justify-center p-4 text-center ${theme.softTint}`}>
                  <ShoppingBag className={`w-7 h-7 mb-1.5 opacity-60 ${theme.categoryText}`} />
                  <span className="text-[11px] font-bold text-[#334155] line-clamp-2">{title}</span>
                </div>
              ) : (
                <>
                  <img
                    src={product.mainImageUrl}
                    alt={title}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className={`w-full h-full object-cover object-top transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04] ${
                      hovered && hasSecondImage ? 'opacity-0' : 'opacity-100'
                    }`}
                  />
                  {hasSecondImage ? (
                    <img
                      src={secondImage}
                      alt={title}
                      referrerPolicy="no-referrer"
                      className={`absolute inset-0 w-full h-full object-cover object-top transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04] ${
                        hovered ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  ) : null}
                </>
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/15 via-black/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
              />
            </Link>

            {product.discountPercentage > 0 ? (
              <span className="absolute top-2 left-2 bg-[#D70F64] text-white px-2 h-6 inline-flex items-center rounded-lg text-[10px] font-mono font-extrabold tracking-tight shadow-sm tabular-nums">
                -{lang === 'bn' ? toBengaliDigits(product.discountPercentage) : product.discountPercentage}%
              </span>
            ) : product.isNewArrival ? (
              <span className="absolute top-2 left-2 bg-[#111827] text-[#F9C823] px-2 h-6 inline-flex items-center rounded-lg text-[9.5px] font-extrabold uppercase tracking-wider shadow-sm">
                {lang === 'bn' ? 'নতুন' : 'NEW'}
              </span>
            ) : null}

            <div className="absolute top-2 right-2 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => void toggleWishlist(product.id)}
                aria-label={lang === 'bn' ? 'উইশলিস্টে রাখুন' : 'Save to wishlist'}
                className="p-1.5 rounded-full bg-white/95 dark:bg-[#0F172A]/85 backdrop-blur-xs hover:bg-[#FFF5F9] dark:hover:bg-[#1E293B] text-[#111827] dark:text-[#F8FAFC] shadow-sm border border-white/70 dark:border-white/15 cursor-pointer transition-all duration-200 hover:scale-110 active:scale-90"
              >
                <Heart
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    isWishlisted ? 'fill-[#D70F64] text-[#D70F64] animate-pop' : ''
                  }`}
                />
              </button>
              <button
                type="button"
                data-testid="quick-view-btn"
                onClick={() => {
                  setQuickViewOpen(true);
                }}
                aria-label={lang === 'bn' ? `দ্রুত দেখুন: ${title}` : `Quick view ${product.name}`}
                className="p-1.5 rounded-full bg-white/95 dark:bg-[#0F172A]/85 backdrop-blur-xs hover:bg-[#FFF5F9] dark:hover:bg-[#1E293B] text-[#111827] dark:text-[#F8FAFC] shadow-sm border border-white/70 dark:border-white/15 cursor-pointer transition-all duration-200 hover:scale-110 active:scale-90"
                title={lang === 'bn' ? 'দ্রুত প্রিভিউ' : 'Quick View'}
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
            </div>

            {activeVariants.length === 0 ? (
              <div className="absolute inset-x-0 bottom-0 bg-[#111827]/85 backdrop-blur-xs py-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-white">
                {lang === 'bn' ? 'স্টক শেষ' : 'Sold Out'}
              </div>
            ) : isLowStock ? (
              <div className="absolute left-2 bottom-2 bg-[#111827]/82 backdrop-blur-xs text-[#FDE68A] px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums shadow-xs">
                {lang === 'bn'
                  ? `মাত্র ${toBengaliDigits(totalStock)}টি বাকি`
                  : `Only ${totalStock} left`}
              </div>
            ) : null}
          </div>
        </div>

        {/* Cohesive tinted details below image */}
        <div className="px-1.5 pt-3 pb-1 space-y-2 flex-1 flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-[10.5px]">
              <span className={`font-extrabold uppercase tracking-[0.06em] truncate ${theme.categoryText}`}>
                {getCategoryLabel(product.categorySlug, lang, product.categoryName)}
              </span>
              <span className="inline-flex items-center gap-0.5 font-mono text-[#334155] dark:text-[#CBD5E1] font-semibold shrink-0 tabular-nums">
                <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
                {lang === 'bn'
                  ? toBengaliDigits(product.ratingAvg.toFixed(1))
                  : product.ratingAvg.toFixed(1)}
              </span>
            </div>

            <Link
              href={`/products/${product.slug}`}
              className="block text-[13.5px] font-extrabold text-[#111827] dark:text-[#F8FAFC] hover:text-[#D70F64] dark:hover:text-[#F472B6] transition-colors line-clamp-1 leading-snug"
            >
              {title}
            </Link>

            <div className="flex items-center justify-between gap-1.5 pt-0.5">
              <div className="flex items-baseline gap-1.5 font-mono tabular-nums min-w-0">
                <span className="text-[14px] font-black text-[#111827] dark:text-white tracking-tight">
                  {formatBdt(effectivePrice, lang)}
                </span>
                {savingsAmount > 0 ? (
                  <span className="text-[10.5px] text-[#64748B] dark:text-[#94A3B8] line-through truncate">
                    {formatBdt(product.originalPrice, lang)}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {uniqueColors.slice(0, 3).map(([name, hex]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setSelectedColor(name)}
                    aria-label={`${name} color`}
                    title={name}
                    className={`w-3 h-3 rounded-full border border-white dark:border-[#0F172A] shadow-xs cursor-pointer transition-all duration-150 ${
                      currentColor === name
                        ? 'ring-2 ring-[#111827] dark:ring-[#F9C823] scale-110'
                        : 'ring-1 ring-[#CBD5E1] dark:ring-white/25 hover:ring-[#64748B]'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-1.5 border-t border-black/6 dark:border-white/10">
            {availableSizes.length > 0 ? (
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1 flex-wrap">
                  {availableSizes.slice(0, 4).map((sz) => {
                    const active = currentSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSelectedSize(sz)}
                        className={`min-w-[26px] px-1.5 py-0.5 rounded-lg text-[10px] font-mono font-bold border transition-all duration-150 cursor-pointer ${
                          active
                            ? 'bg-[#111827] dark:bg-[#F9C823] text-white dark:text-[#111827] border-[#111827] dark:border-[#F9C823] shadow-2xs'
                            : 'bg-white/90 dark:bg-white/10 text-[#334155] dark:text-[#E2E8F0] border-black/10 dark:border-white/15 hover:border-[#D70F64] hover:text-[#D70F64] dark:hover:text-[#F9C823]'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[10px] font-mono font-semibold text-[#64748B] dark:text-[#94A3B8] shrink-0 tabular-nums">
                  {lang === 'bn' ? `${toBengaliDigits(totalStock)}টি` : `${totalStock}`}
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
              className={`relative overflow-hidden w-full rounded-xl py-2.5 px-3 text-[11px] font-extrabold tracking-wide inline-flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed ${
                justAdded
                  ? 'bg-emerald-600 text-white animate-pop shadow-sm'
                  : `${theme.ctaClass} shadow-sm hover:shadow-md`
              }`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/35"
              />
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
            <div className="bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F1F5F9] rounded-[21px] p-5 sm:p-7 relative grid grid-cols-1 sm:grid-cols-12 gap-5 max-h-[90vh] overflow-y-auto">
              <button
                type="button"
                onClick={() => setQuickViewOpen(false)}
                aria-label="Close quick view"
                className="absolute top-4 right-4 z-10 p-2 rounded-full bg-[#FFF5F9] dark:bg-white/10 hover:bg-[#FFE4EF] dark:hover:bg-white/20 text-[#111827] dark:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="sm:col-span-6">
                <ProductImageGallery
                  key={`qv-${product.id}-${quickViewOpen}`}
                  images={galleryItems}
                  productName={title}
                  lang={lang}
                  variant="compact"
                />
              </div>

              <div className="sm:col-span-6 flex flex-col justify-between space-y-4">
                <div className="space-y-2.5 pr-6">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#D70F64] dark:text-[#F472B6]">
                    {getCategoryLabel(product.categorySlug, lang, product.categoryName)} ·{' '}
                    {product.material}
                  </p>
                  <h3 className="font-editorial text-2xl font-bold text-[#111827] dark:text-white leading-snug">
                    {title}
                  </h3>
                  <div className="flex items-baseline gap-2.5 font-mono tabular-nums">
                    <span className="text-xl font-extrabold text-[#D70F64] dark:text-[#F472B6]">
                      {formatBdt(effectivePrice, lang)}
                    </span>
                    {product.discountedPrice && product.discountedPrice < product.originalPrice ? (
                      <span className="text-sm text-[#64748B] dark:text-[#94A3B8] line-through">
                        {formatBdt(product.originalPrice, lang)}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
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
