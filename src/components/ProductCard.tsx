'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Heart, Plus, ShoppingBag, Star } from 'lucide-react';
import type { Product } from '@/types/fashion';
import { useStore } from '@/components/StoreProvider';
import { formatBdt, toBengaliDigits } from '@/lib/bangladesh';

export function ProductCard({ product }: { product: Product }) {
  const { lang, wishlistIds, toggleWishlist, addToCart } = useStore();
  const [hovered, setHovered] = useState(false);

  const isWishlisted = wishlistIds.includes(product.id);
  const secondImage = product.galleryImages?.[1]?.imageUrl || product.mainImageUrl;
  const displayImage = hovered ? secondImage : product.mainImageUrl;

  const activeVariants = product.variants.filter((v) => v.isActive && v.stockQuantity > 0);
  const totalStock = activeVariants.reduce((sum, v) => sum + v.stockQuantity, 0);
  const uniqueColors = Array.from(
    new Map(product.variants.map((v) => [v.color, v.colorHex])).entries()
  );

  const effectivePrice = product.discountedPrice ?? product.originalPrice;
  const title = lang === 'bn' && product.nameBn ? product.nameBn : product.name;
  const firstAvailable = activeVariants[0];

  return (
    <article
      className="group flex flex-col rounded-2xl bg-white border border-[#F1DCE6] p-2 hover:border-[#D70F64]/50 hover:shadow-md transition-all duration-200"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#FFF5F9]">
        <Link href={`/products/${product.slug}`} className="block w-full h-full">
          <img
            src={displayImage}
            alt={title}
            className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
          />
        </Link>

        {/* Compact Circular Foodora Pink Tag */}
        {product.discountPercentage > 0 ? (
          <span className="absolute top-2 left-2 bg-[#D70F64] text-white w-8 h-8 rounded-full text-[9px] font-mono font-bold flex items-center justify-center shadow-sm">
            -{lang === 'bn' ? toBengaliDigits(product.discountPercentage) : product.discountPercentage}%
          </span>
        ) : product.isNewArrival ? (
          <span className="absolute top-2 left-2 bg-[#E21B70] text-white px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide flex items-center justify-center shadow-sm">
            {lang === 'bn' ? 'নতুন' : 'NEW'}
          </span>
        ) : null}

        <button
          type="button"
          onClick={() => void toggleWishlist(product.id)}
          aria-label={lang === 'bn' ? 'উইশলিস্টে রাখুন' : 'Save to wishlist'}
          className="absolute top-2 right-2 p-1.5 rounded-full bg-white/95 hover:bg-white text-[#111827] shadow-sm transition-colors cursor-pointer"
        >
          <Heart
            className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-[#D70F64] text-[#D70F64]' : ''}`}
          />
        </button>

        {/* Compact Foodora-style Quick-Add Size Bar on Hover (Desktop) */}
        {activeVariants.length > 0 ? (
          <div className="absolute inset-x-1.5 bottom-1.5 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 hidden sm:flex items-center justify-between gap-1 rounded-lg bg-white/95 backdrop-blur-sm border border-[#F1DCE6] p-1 shadow-sm">
            <div className="flex items-center gap-0.5 overflow-x-auto">
              {Array.from(new Set(activeVariants.map((v) => v.size)))
                .slice(0, 4)
                .map((size) => {
                  const firstMatch = activeVariants.find((v) => v.size === size);
                  if (!firstMatch) return null;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => addToCart(product, firstMatch, 1)}
                      className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold hover:bg-[#D70F64] hover:text-white transition-colors cursor-pointer"
                      title={lang === 'bn' ? `${size} সাইজ যোগ করুন` : `Quick add ${size}`}
                    >
                      {size}
                    </button>
                  );
                })}
            </div>
            <ShoppingBag className="w-3 h-3 text-[#D70F64] mr-0.5 shrink-0" />
          </div>
        ) : (
          <div className="absolute inset-x-0 bottom-0 bg-white/90 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
            {lang === 'bn' ? 'স্টক শেষ' : 'Sold Out'}
          </div>
        )}
      </div>

      <div className="px-1 pt-2 pb-0.5 space-y-1 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-[10px] text-[#475569]">
            <span className="font-bold text-[#D70F64] truncate">{product.categoryName}</span>
            <span className="inline-flex items-center gap-0.5 font-mono font-semibold text-[#111827] shrink-0">
              <Star className="w-2.5 h-2.5 fill-[#F9C823] text-[#F9C823]" />
              {lang === 'bn' ? toBengaliDigits(product.ratingAvg.toFixed(1)) : product.ratingAvg.toFixed(1)}
            </span>
          </div>

          <Link
            href={`/products/${product.slug}`}
            className="block text-[13px] font-bold text-[#111827] hover:text-[#D70F64] transition-colors line-clamp-1 mt-0.5"
          >
            {title}
          </Link>
        </div>

        <div className="flex items-center justify-between pt-1">
          <div>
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
            <div className="flex items-center gap-1 mt-0.5">
              {uniqueColors.slice(0, 3).map(([name, hex]) => (
                <span
                  key={name}
                  title={name}
                  className="w-2.5 h-2.5 rounded-full border border-[#CBD5E1]"
                  style={{ backgroundColor: hex }}
                />
              ))}
              <span className="text-[9px] text-[#64748B] ml-0.5">
                {totalStock > 0
                  ? lang === 'bn'
                    ? `${toBengaliDigits(totalStock)}টি`
                    : `${totalStock} left`
                  : lang === 'bn'
                  ? 'নেই'
                  : 'Out'}
              </span>
            </div>
          </div>

          {firstAvailable ? (
            <button
              type="button"
              data-testid="quick-add-btn"
              onClick={() => addToCart(product, firstAvailable, 1)}
              aria-label={lang === 'bn' ? `ব্যাগে যোগ করুন: ${title}` : `Quick add ${product.name}`}
              className="w-7 h-7 rounded-full bg-[#FFF5F9] border border-[#F1DCE6] hover:bg-[#D70F64] hover:border-[#D70F64] text-[#D70F64] hover:text-white flex items-center justify-center shadow-2xs transition-colors cursor-pointer shrink-0"
              title={lang === 'bn' ? 'এক ক্লিকে ব্যাগে যোগ করুন' : '1-Tap Add to Bag'}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
