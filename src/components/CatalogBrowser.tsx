'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { SlidersHorizontal, X } from 'lucide-react';
import type { Category, Product } from '@/types/fashion';
import { ProductCard } from '@/components/ProductCard';
import { useStore } from '@/components/StoreProvider';
import {
  ADULT_SIZES,
  COLLECTION_TRANSLATIONS,
  formatBdt,
  KIDS_SIZES,
  STANDARD_COLORS,
  toBengaliDigits,
} from '@/lib/bangladesh';

interface CatalogBrowserProps {
  title: string;
  subtitle: string;
  initialProducts: Product[];
  categories: Category[];
  initialSearch?: string;
  initialDiscountOnly?: boolean;
  lockedCollection?: string;
  collectionKey?: string;
  isSearchPage?: boolean;
}

export function CatalogBrowser({
  title,
  subtitle,
  initialProducts,
  categories,
  initialSearch = '',
  initialDiscountOnly = false,
  lockedCollection,
  collectionKey,
  isSearchPage = false,
}: CatalogBrowserProps) {
  const { lang } = useStore();
  const activeCollectionKey = (collectionKey || lockedCollection || '').toLowerCase();
  const translatedMeta = activeCollectionKey ? COLLECTION_TRANSLATIONS[activeCollectionKey] : undefined;
  const displayTitle = isSearchPage
    ? initialSearch
      ? lang === 'bn'
        ? `অনুসন্ধান: “${initialSearch}”`
        : `Search: “${initialSearch}”`
      : lang === 'bn'
      ? 'পোশাক খুঁজুন'
      : 'Search Collection'
    : translatedMeta
    ? lang === 'bn'
      ? translatedMeta.titleBn
      : translatedMeta.titleEn
    : title;
  const displaySubtitle = isSearchPage
    ? lang === 'bn'
      ? 'সাইজ, কালার, ক্যাটাগরি বা বাজেট অনুযায়ী স্টাইলোরার পোশাক ফিল্টার করুন।'
      : 'Filter by size, color, category, or price in BDT across STYLEORA apparel.'
    : translatedMeta
    ? lang === 'bn'
      ? translatedMeta.subBn
      : translatedMeta.subEn
    : subtitle;
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSize, setSelectedSize] = useState<string>('all');
  const [selectedColor, setSelectedColor] = useState<string>('all');
  const [maxPrice, setMaxPrice] = useState<number>(6000);
  const [onlyDiscounted, setOnlyDiscounted] = useState<boolean>(initialDiscountOnly);
  const [searchQuery, setSearchQuery] = useState<string>(initialSearch);
  const [sortBy, setSortBy] = useState<string>('bestseller');
  const [filtersOpen, setFiltersOpen] = useState<boolean>(false);

  const allSizes = [...ADULT_SIZES, ...KIDS_SIZES];

  const filtered = useMemo(() => {
    let list = [...initialProducts];

    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.categorySlug === selectedCategory);
    }

    if (selectedSize !== 'all') {
      list = list.filter((p) =>
        p.variants.some((v) => v.isActive && v.size === selectedSize && v.stockQuantity > 0)
      );
    }

    if (selectedColor !== 'all') {
      list = list.filter((p) =>
        p.variants.some(
          (v) => v.isActive && v.color.toLowerCase() === selectedColor.toLowerCase() && v.stockQuantity > 0
        )
      );
    }

    if (onlyDiscounted) {
      list = list.filter((p) => p.discountPercentage > 0);
    }

    list = list.filter((p) => (p.discountedPrice ?? p.originalPrice) <= maxPrice);

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.nameBn.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q)) ||
          p.description.toLowerCase().includes(q)
      );
    }

    switch (sortBy) {
      case 'price_asc':
        list.sort((a, b) => (a.discountedPrice ?? a.originalPrice) - (b.discountedPrice ?? b.originalPrice));
        break;
      case 'price_desc':
        list.sort((a, b) => (b.discountedPrice ?? b.originalPrice) - (a.discountedPrice ?? a.originalPrice));
        break;
      case 'newest':
        list.sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival) || b.id - a.id);
        break;
      case 'rating':
        list.sort((a, b) => b.ratingAvg - a.ratingAvg);
        break;
      default:
        list.sort((a, b) => b.soldCount - a.soldCount);
        break;
    }

    return list;
  }, [
    initialProducts,
    selectedCategory,
    selectedSize,
    selectedColor,
    onlyDiscounted,
    maxPrice,
    searchQuery,
    sortBy,
  ]);

  const resetFilters = () => {
    setSelectedCategory('all');
    setSelectedSize('all');
    setSelectedColor('all');
    setMaxPrice(6000);
    setOnlyDiscounted(false);
    setSearchQuery('');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-8 sm:py-12">
      <div className="rounded-3xl bg-[#FFF5F9] p-6 sm:p-8 mb-7 flex flex-col md:flex-row md:items-end justify-between gap-4 border border-[#F1DCE6]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#D70F64] font-bold mb-2">
            <Link href="/" className="hover:underline">
              {lang === 'bn' ? 'হোম' : 'Home'}
            </Link>{' '}
            / {displayTitle}
          </p>
          <h1 className="font-editorial text-3xl sm:text-5xl text-[#111827]">{displayTitle}</h1>
          <p className="text-sm text-[#475569] mt-2 max-w-xl">{displaySubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className="inline-flex items-center gap-2 rounded-full bg-white border border-[#F1DCE6] px-4 py-2 text-xs font-bold uppercase tracking-wider hover:border-[#D70F64] hover:text-[#D70F64] transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {lang === 'bn'
              ? filtersOpen
                ? 'ফিল্টার লুকান'
                : 'ফিল্টার'
              : filtersOpen
              ? 'Hide Filters'
              : 'Filters'}
          </button>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort products"
            className="rounded-full border border-[#F1DCE6] bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider outline-none focus:border-[#D70F64]"
          >
            <option value="bestseller">{lang === 'bn' ? 'সর্বাধিক বিক্রিত' : 'Sort: Best Selling'}</option>
            <option value="newest">{lang === 'bn' ? 'নতুন কালেকশন' : 'Sort: Newest'}</option>
            <option value="price_asc">{lang === 'bn' ? 'কম থেকে বেশি দাম' : 'Price: Low to High'}</option>
            <option value="price_desc">{lang === 'bn' ? 'বেশি থেকে কম দাম' : 'Price: High to Low'}</option>
            <option value="rating">{lang === 'bn' ? 'সেরা রেটিং' : 'Customer Rating'}</option>
          </select>

          <span className="text-xs font-mono font-bold text-[#D70F64] bg-white px-3 py-2 rounded-full border border-[#F1DCE6]">
            {lang === 'bn' ? `${toBengaliDigits(filtered.length)}টি পণ্য` : `${filtered.length} items`}
          </span>
        </div>
      </div>

      {/* Expandable Filter Panel */}
      {filtersOpen ? (
        <div className="mb-8 p-6 rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
          <div>
            <label className="block text-[11px] uppercase tracking-wider font-bold text-[#475569] mb-2">
              {lang === 'bn' ? 'সার্চ করুন' : 'Search Keyword'}
            </label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'bn' ? 'শার্ট, পাঞ্জাবি, লিনেন...' : 'Shirt, Panjabi, Linen...'}
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
            />
          </div>

          {!lockedCollection ? (
            <div>
              <label className="block text-[11px] uppercase tracking-wider font-bold text-[#475569] mb-2">
                {lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
              >
                <option value="all">{lang === 'bn' ? 'সব ক্যাটাগরি' : 'All Categories'}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {lang === 'bn' && c.nameBn ? c.nameBn : c.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div>
            <label className="block text-[11px] uppercase tracking-wider font-bold text-[#475569] mb-2">
              {lang === 'bn' ? 'সাইজ' : 'Size'}
            </label>
            <select
              value={selectedSize}
              onChange={(e) => setSelectedSize(e.target.value)}
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
            >
              <option value="all">{lang === 'bn' ? 'সব সাইজ' : 'All Sizes'}</option>
              {allSizes.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider font-bold text-[#475569] mb-2">
              {lang === 'bn' ? 'কালার' : 'Color'}
            </label>
            <select
              value={selectedColor}
              onChange={(e) => setSelectedColor(e.target.value)}
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
            >
              <option value="all">{lang === 'bn' ? 'সব কালার' : 'All Colors'}</option>
              {STANDARD_COLORS.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col justify-between">
            <div>
              <label className="block text-[11px] uppercase tracking-wider font-bold text-[#475569] mb-1">
                {lang === 'bn' ? 'সর্বোচ্চ বাজেট:' : 'Max Price:'} {formatBdt(maxPrice, lang)}
              </label>
              <input
                type="range"
                min={500}
                max={6000}
                step={250}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-[#D70F64]"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyDiscounted}
                  onChange={(e) => setOnlyDiscounted(e.target.checked)}
                  className="accent-[#D70F64]"
                />
                {lang === 'bn' ? 'শুধু ডিসকাউন্ট' : 'On Sale Only'}
              </label>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#D70F64] cursor-pointer"
              >
                <X className="w-3 h-3" /> {lang === 'bn' ? 'রিসেট' : 'Reset'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] py-16 px-6 text-center space-y-4">
          <p className="font-editorial text-2xl">
            {lang === 'bn' ? 'ফিল্টারের সাথে কোনো পোশাক মেলেনি।' : 'No garments match your selected filters.'}
          </p>
          <p className="text-sm text-[#475569]">
            {lang === 'bn'
              ? 'সব কালেকশন দেখতে অনুগ্রহ করে ফিল্টার রিসেট করুন।'
              : 'Try clearing your size, color, or price filters to view the full collection.'}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="bg-[#D70F64] hover:bg-[#B80B54] text-white px-7 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            {lang === 'bn' ? 'সব ফিল্টার মুছুন' : 'Clear All Filters'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
