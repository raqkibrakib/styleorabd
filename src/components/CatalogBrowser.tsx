'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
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
import {
  getSuggestedSearchLabel,
  POPULAR_SEARCH_CHIPS,
  searchAndRankProducts,
} from '@/lib/product-search';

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
  const router = useRouter();
  const { lang } = useStore();
  const activeCollectionKey = (collectionKey || lockedCollection || '').toLowerCase();
  const translatedMeta = activeCollectionKey ? COLLECTION_TRANSLATIONS[activeCollectionKey] : undefined;

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSize, setSelectedSize] = useState<string>('all');
  const [selectedColor, setSelectedColor] = useState<string>('all');
  const [maxPrice, setMaxPrice] = useState<number>(6000);
  const [onlyDiscounted, setOnlyDiscounted] = useState<boolean>(initialDiscountOnly);
  const [searchQuery, setSearchQuery] = useState<string>(initialSearch);
  const [sortBy, setSortBy] = useState<string>(
    initialSearch.trim() ? 'relevance' : 'bestseller'
  );
  const [filtersOpen, setFiltersOpen] = useState<boolean>(false);
  const [mobileCatalogMode, setMobileCatalogMode] = useState<'slider' | 'grid'>(
    isSearchPage ? 'grid' : 'slider'
  );
  const sliderTrackRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSearchQuery(initialSearch);
    if (initialSearch.trim()) {
      setSortBy('relevance');
    }
  }, [initialSearch]);

  const activeSearchTrimmed = searchQuery.trim();

  const displayTitle = isSearchPage
    ? activeSearchTrimmed
      ? lang === 'bn'
        ? `অনুসন্ধান: “${activeSearchTrimmed}”`
        : `Search: “${activeSearchTrimmed}”`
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
      ? 'বাংলা বা ইংরেজিতে পোশাক, কাপড়, কালার, সাইজ বা বাজেট লিখে মুহূর্তেই খুঁজুন।'
      : 'Search by garment, fabric, color, size, or Bengali/English keywords across STYLEORA.'
    : translatedMeta
    ? lang === 'bn'
      ? translatedMeta.subBn
      : translatedMeta.subEn
    : subtitle;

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

    if (activeSearchTrimmed) {
      list = searchAndRankProducts(list, activeSearchTrimmed);
    }

    switch (sortBy) {
      case 'relevance':
        if (!activeSearchTrimmed) {
          list.sort((a, b) => b.soldCount - a.soldCount);
        }
        break;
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
      case 'bestseller':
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
    activeSearchTrimmed,
    sortBy,
  ]);

  const syncSearchUrl = (nextQuery: string) => {
    if (!isSearchPage) return;
    const clean = nextQuery.trim();
    router.replace(clean ? `/search?q=${encodeURIComponent(clean)}` : '/search', {
      scroll: false,
    });
  };

  const applySearchValue = (value: string) => {
    setSearchQuery(value);
    if (value.trim()) {
      setSortBy('relevance');
    } else if (sortBy === 'relevance') {
      setSortBy('bestseller');
    }
    syncSearchUrl(value);
  };

  const resetFilters = () => {
    setSelectedCategory('all');
    setSelectedSize('all');
    setSelectedColor('all');
    setMaxPrice(6000);
    setOnlyDiscounted(false);
    setSearchQuery('');
    setSortBy('bestseller');
    syncSearchUrl('');
  };

  const hasActiveFilters =
    Boolean(activeSearchTrimmed) ||
    selectedCategory !== 'all' ||
    selectedSize !== 'all' ||
    selectedColor !== 'all' ||
    onlyDiscounted ||
    maxPrice < 6000;

  const activeCategoryLabel =
    selectedCategory !== 'all'
      ? categories.find((c) => c.slug === selectedCategory)
      : undefined;

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-8 sm:py-12">
      <div className="rounded-3xl bg-[#FFF5F9] p-6 sm:p-8 mb-6 border border-[#F1DCE6] space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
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

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              data-testid="catalog-filters-toggle"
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
              {activeSearchTrimmed ? (
                <option value="relevance">
                  {lang === 'bn' ? 'সেরা মিল (প্রাসঙ্গিক)' : 'Sort: Best Match'}
                </option>
              ) : null}
              <option value="bestseller">{lang === 'bn' ? 'সর্বাধিক বিক্রিত' : 'Sort: Best Selling'}</option>
              <option value="newest">{lang === 'bn' ? 'নতুন কালেকশন' : 'Sort: Newest'}</option>
              <option value="price_asc">{lang === 'bn' ? 'কম থেকে বেশি দাম' : 'Price: Low to High'}</option>
              <option value="price_desc">{lang === 'bn' ? 'বেশি থেকে কম দাম' : 'Price: High to Low'}</option>
              <option value="rating">{lang === 'bn' ? 'সেরা রেটিং' : 'Customer Rating'}</option>
            </select>

            <span
              data-testid="catalog-result-count"
              className="text-xs font-mono font-bold text-[#D70F64] bg-white px-3.5 py-2 rounded-full border border-[#F1DCE6] tabular-nums"
            >
              {lang === 'bn' ? `${toBengaliDigits(filtered.length)}টি পণ্য` : `${filtered.length} items`}
            </span>
          </div>
        </div>

        {/* Always-Visible User-Friendly Search Input & Quick Chips */}
        <div className="space-y-3 pt-1">
          <div
            role="search"
            className="flex items-center gap-2.5 rounded-2xl bg-white border-2 border-[#F1DCE6] focus-within:border-[#D70F64] px-3.5 py-2 shadow-2xs transition-colors"
          >
            <Search className="w-4 h-4 sm:w-5 sm:h-5 text-[#D70F64] shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              data-testid="catalog-search-input"
              aria-label={lang === 'bn' ? 'কালেকশনে সার্চ করুন' : 'Search within collection'}
              value={searchQuery}
              onChange={(e) => {
                const next = e.target.value;
                setSearchQuery(next);
                if (next.trim() && sortBy === 'bestseller') {
                  setSortBy('relevance');
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  syncSearchUrl(searchQuery);
                } else if (e.key === 'Escape' && searchQuery) {
                  e.preventDefault();
                  applySearchValue('');
                }
              }}
              placeholder={
                lang === 'bn'
                  ? 'পোশাক, কাপড় বা কালার লিখুন — যেমন: পাঞ্জাবি, লিনেন শার্ট, কালো হুডি...'
                  : 'Search by item, fabric, or color — e.g. Panjabi, Linen Shirt, Black Hoodie...'
              }
              className="flex-1 min-w-0 bg-transparent text-sm outline-none text-[#111827] placeholder:text-[#64748B]"
            />

            {searchQuery ? (
              <button
                type="button"
                data-testid="catalog-search-clear"
                onClick={() => {
                  applySearchValue('');
                  searchInputRef.current?.focus();
                }}
                aria-label={lang === 'bn' ? 'সার্চ মুছুন' : 'Clear search'}
                className="p-1.5 rounded-full text-[#475569] hover:text-[#111827] hover:bg-[#FFF5F9] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            ) : null}

            {isSearchPage ? (
              <button
                type="button"
                data-testid="catalog-search-submit"
                onClick={() => syncSearchUrl(searchQuery)}
                className="bg-[#D70F64] hover:bg-[#B80B54] text-white px-4 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                {lang === 'bn' ? 'খুঁজুন' : 'Search'}
              </button>
            ) : null}
          </div>

          {isSearchPage || !activeSearchTrimmed ? (
            <div className="flex flex-wrap items-center gap-2" data-testid="catalog-popular-chips">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mr-1">
                {lang === 'bn' ? 'দ্রুত খুঁজুন:' : 'Quick searches:'}
              </span>
              {POPULAR_SEARCH_CHIPS.slice(0, 6).map((chip) => {
                const chipTerm = lang === 'bn' ? chip.labelBn : chip.query;
                const isSelected =
                  activeSearchTrimmed.toLowerCase() === chipTerm.toLowerCase() ||
                  activeSearchTrimmed.toLowerCase() === chip.query.toLowerCase();
                return (
                  <button
                    key={chip.id}
                    type="button"
                    data-testid={`catalog-chip-${chip.id}`}
                    onClick={() => applySearchValue(isSelected ? '' : chipTerm)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#D70F64] text-white border-[#D70F64]'
                        : 'bg-white text-[#111827] border-[#F1DCE6] hover:border-[#D70F64] hover:text-[#D70F64]'
                    }`}
                  >
                    <Sparkles className="w-3 h-3" />
                    {getSuggestedSearchLabel(chip, lang)}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>

      {/* Expandable Filter Panel */}
      {filtersOpen ? (
        <div className="mb-6 p-6 rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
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

      {/* Active Filter Summary Bar */}
      {hasActiveFilters ? (
        <div
          data-testid="catalog-active-filters"
          className="mb-6 flex flex-wrap items-center gap-2 text-xs"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            {lang === 'bn' ? 'সক্রিয় ফিল্টার:' : 'Active:'}
          </span>

          {activeSearchTrimmed ? (
            <button
              type="button"
              onClick={() => applySearchValue('')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF5F9] border border-[#D70F64]/40 text-[#111827] px-3 py-1 font-semibold hover:border-[#D70F64] cursor-pointer"
            >
              <span>
                {lang === 'bn' ? 'খোঁজ:' : 'Query:'} “{activeSearchTrimmed}”
              </span>
              <X className="w-3 h-3 text-[#D70F64]" />
            </button>
          ) : null}

          {activeCategoryLabel ? (
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF5F9] border border-[#F1DCE6] px-3 py-1 font-semibold hover:border-[#D70F64] cursor-pointer"
            >
              <span>
                {lang === 'bn' && activeCategoryLabel.nameBn
                  ? activeCategoryLabel.nameBn
                  : activeCategoryLabel.name}
              </span>
              <X className="w-3 h-3 text-[#D70F64]" />
            </button>
          ) : null}

          {selectedSize !== 'all' ? (
            <button
              type="button"
              onClick={() => setSelectedSize('all')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF5F9] border border-[#F1DCE6] px-3 py-1 font-semibold hover:border-[#D70F64] cursor-pointer"
            >
              <span>
                {lang === 'bn' ? 'সাইজ:' : 'Size:'} {selectedSize}
              </span>
              <X className="w-3 h-3 text-[#D70F64]" />
            </button>
          ) : null}

          {selectedColor !== 'all' ? (
            <button
              type="button"
              onClick={() => setSelectedColor('all')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF5F9] border border-[#F1DCE6] px-3 py-1 font-semibold hover:border-[#D70F64] cursor-pointer"
            >
              <span>
                {lang === 'bn' ? 'কালার:' : 'Color:'} {selectedColor}
              </span>
              <X className="w-3 h-3 text-[#D70F64]" />
            </button>
          ) : null}

          {onlyDiscounted ? (
            <button
              type="button"
              onClick={() => setOnlyDiscounted(false)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF5F9] border border-[#F1DCE6] px-3 py-1 font-semibold hover:border-[#D70F64] cursor-pointer"
            >
              <span>{lang === 'bn' ? 'শুধু ডিসকাউন্ট' : 'On Sale'}</span>
              <X className="w-3 h-3 text-[#D70F64]" />
            </button>
          ) : null}

          {maxPrice < 6000 ? (
            <button
              type="button"
              onClick={() => setMaxPrice(6000)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF5F9] border border-[#F1DCE6] px-3 py-1 font-semibold hover:border-[#D70F64] cursor-pointer"
            >
              <span>
                {lang === 'bn' ? 'সর্বোচ্চ' : 'Max'} {formatBdt(maxPrice, lang)}
              </span>
              <X className="w-3 h-3 text-[#D70F64]" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-bold text-[#D70F64] hover:underline px-2 py-1 cursor-pointer"
          >
            {lang === 'bn' ? 'সব মুছুন' : 'Clear all'}
          </button>
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <div
          data-testid="catalog-empty-state"
          className="rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] py-14 px-6 text-center space-y-5"
        >
          <div className="space-y-2">
            <p className="font-editorial text-2xl text-[#111827]">
              {activeSearchTrimmed
                ? lang === 'bn'
                  ? `“${activeSearchTrimmed}” এর সাথে কোনো পোশাক মেলেনি।`
                  : `No garments found for “${activeSearchTrimmed}”.`
                : lang === 'bn'
                ? 'ফিল্টারের সাথে কোনো পোশাক মেলেনি।'
                : 'No garments match your selected filters.'}
            </p>
            <p className="text-sm text-[#475569] max-w-md mx-auto">
              {lang === 'bn'
                ? 'সহজ শব্দ ব্যবহার করে আবার চেষ্টা করুন অথবা নিচের জনপ্রিয় কালেকশন থেকে বেছে নিন:'
                : 'Try a different keyword or jump straight into one of our popular categories:'}
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2 max-w-xl mx-auto">
            {POPULAR_SEARCH_CHIPS.slice(0, 6).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSelectedSize('all');
                  setSelectedColor('all');
                  setMaxPrice(6000);
                  setOnlyDiscounted(false);
                  applySearchValue(lang === 'bn' ? chip.labelBn : chip.query);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#F1DCE6] hover:border-[#D70F64] px-3.5 py-1.5 text-xs font-semibold text-[#111827] transition-colors cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-[#D70F64]" />
                {getSuggestedSearchLabel(chip, lang)}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="catalog-empty-reset"
            onClick={resetFilters}
            className="bg-[#D70F64] hover:bg-[#B80B54] text-white px-7 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            {lang === 'bn' ? 'সব ফিল্টার মুছুন' : 'Clear All Filters'}
          </button>
        </div>
      ) : (
        <>
          <div className="flex lg:hidden items-center justify-between gap-2 mb-3 rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] px-3 py-2">
            <div className="inline-flex items-center rounded-full bg-white border border-[#F1DCE6] p-0.5 text-[11px] font-bold">
              <button
                type="button"
                data-testid="catalog-mode-slider"
                onClick={() => setMobileCatalogMode('slider')}
                className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                  mobileCatalogMode === 'slider' ? 'bg-[#D70F64] text-white' : 'text-[#475569]'
                }`}
              >
                {lang === 'bn' ? 'স্লাইডার' : 'Slider'}
              </button>
              <button
                type="button"
                data-testid="catalog-mode-grid"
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
                  data-testid="catalog-slider-prev"
                  aria-label={lang === 'bn' ? 'আগের পণ্য' : 'Previous products'}
                  onClick={() =>
                    sliderTrackRef.current?.scrollBy({ left: -280, behavior: 'smooth' })
                  }
                  className="w-8 h-8 rounded-full bg-white border border-[#F1DCE6] hover:border-[#D70F64] hover:text-[#D70F64] flex items-center justify-center text-[#111827] cursor-pointer shadow-2xs"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  data-testid="catalog-slider-next"
                  aria-label={lang === 'bn' ? 'পরের পণ্য' : 'Next products'}
                  onClick={() =>
                    sliderTrackRef.current?.scrollBy({ left: 280, behavior: 'smooth' })
                  }
                  className="w-8 h-8 rounded-full bg-white border border-[#F1DCE6] hover:border-[#D70F64] hover:text-[#D70F64] flex items-center justify-center text-[#111827] cursor-pointer shadow-2xs"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            ) : null}
          </div>

          <div
            ref={sliderTrackRef}
            data-testid="catalog-product-track"
            className={
              mobileCatalogMode === 'slider'
                ? 'flex overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar gap-3.5 pb-2 lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible lg:pb-0'
                : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4'
            }
          >
            {filtered.map((product) =>
              mobileCatalogMode === 'slider' ? (
                <div
                  key={product.id}
                  className="w-[66%] sm:w-[40%] md:w-[30%] shrink-0 snap-start lg:w-auto lg:shrink"
                >
                  <ProductCard product={product} />
                </div>
              ) : (
                <ProductCard key={product.id} product={product} />
              )
            )}
          </div>
        </>
      )}
    </div>
  );
}
