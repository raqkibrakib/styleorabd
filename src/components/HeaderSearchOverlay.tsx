'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Clock,
  Loader2,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import type { Lang, Product } from '@/types/fashion';
import { formatBdt, toBengaliDigits } from '@/lib/bangladesh';
import {
  addRecentSearchItem,
  getSuggestedSearchLabel,
  POPULAR_SEARCH_CHIPS,
  RECENT_SEARCHES_KEY,
} from '@/lib/product-search';

interface HeaderSearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Lang;
  placeholder: string;
}

export function HeaderSearchOverlay({
  isOpen,
  onClose,
  lang,
  placeholder,
}: HeaderSearchOverlayProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(RECENT_SEARCHES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setRecentSearches(parsed.filter((x): x is string => typeof x === 'string').slice(0, 6));
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setActiveIndex(-1);
      return;
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const saveRecentSearch = useCallback((term: string) => {
    setRecentSearches((prev) => {
      const updated = addRecentSearchItem(prev, term);
      try {
        window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage write errors
      }
      return updated;
    });
  }, []);

  const removeRecentSearch = (term: string) => {
    setRecentSearches((prev) => {
      const updated = prev.filter((item) => item !== term);
      try {
        window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
      } catch {
        // Ignore
      }
      return updated;
    });
  };

  const clearAllRecent = () => {
    setRecentSearches([]);
    try {
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setTotalMatches(0);
      setLoading(false);
      setHasSearched(false);
      setActiveIndex(-1);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    const debounceId = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/products?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Search failed');
        const data = (await res.json()) as { products?: Product[]; total?: number };
        const items = Array.isArray(data.products) ? data.products : [];
        setResults(items.slice(0, 6));
        setTotalMatches(typeof data.total === 'number' ? data.total : items.length);
        setHasSearched(true);
        setActiveIndex(-1);
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setResults([]);
          setTotalMatches(0);
          setHasSearched(true);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 140);

    return () => {
      window.clearTimeout(debounceId);
      controller.abort();
    };
  }, [query, isOpen]);

  const navigateToFullSearch = useCallback(
    (term?: string) => {
      const target = (term ?? query).trim();
      if (!target) return;
      saveRecentSearch(target);
      onClose();
      router.push(`/search?q=${encodeURIComponent(target)}`);
    },
    [query, saveRecentSearch, onClose, router]
  );

  const navigateToProduct = useCallback(
    (product: Product) => {
      if (query.trim()) {
        saveRecentSearch(query.trim());
      }
      onClose();
      router.push(`/products/${product.slug}`);
    },
    [query, saveRecentSearch, onClose, router]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown' && results.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
      return;
    }
    if (e.key === 'ArrowUp' && results.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && results[activeIndex]) {
        navigateToProduct(results[activeIndex]);
      } else {
        navigateToFullSearch();
      }
    }
  };

  if (!isOpen) return null;

  const trimmedQuery = query.trim();

  return (
    <div
      data-testid="header-search-overlay"
      className="relative"
    >
      {/* Subtle backdrop below header to allow one-click dismissal */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/35 backdrop-blur-[1px] z-30"
      />

      <div className="relative z-40 bg-white border-b border-[#F1DCE6] text-[#111827] shadow-xl animate-dropdown-in">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 py-4 space-y-4">
          {/* Primary Search Input Bar */}
          <div
            role="search"
            className="flex items-center gap-2.5 rounded-2xl border-2 border-[#F1DCE6] focus-within:border-[#D70F64] bg-[#FFF5F9]/55 px-3.5 py-2 transition-colors"
          >
            <Search className="w-5 h-5 text-[#D70F64] shrink-0" />
            <input
              ref={inputRef}
              type="text"
              data-testid="header-search-input"
              aria-label={lang === 'bn' ? 'পোশাক খুঁজুন' : 'Search products'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              className="flex-1 min-w-0 bg-transparent text-sm sm:text-base outline-none text-[#111827] placeholder:text-[#64748B]"
            />

            {loading ? (
              <Loader2 className="w-4 h-4 text-[#D70F64] animate-spin shrink-0" />
            ) : null}

            {query ? (
              <button
                type="button"
                data-testid="header-search-clear"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label={lang === 'bn' ? 'সার্চ লেখা মুছুন' : 'Clear search input'}
                className="p-1.5 rounded-full text-[#475569] hover:text-[#111827] hover:bg-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            ) : null}

            <button
              type="button"
              data-testid="header-search-submit"
              onClick={() => navigateToFullSearch()}
              disabled={!trimmedQuery}
              className="bg-[#D70F64] hover:bg-[#B80B54] disabled:opacity-50 text-white px-4 sm:px-5 py-2 rounded-xl text-xs uppercase tracking-wider font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              {lang === 'bn' ? 'খুঁজুন' : 'Search'}
            </button>

            <button
              type="button"
              data-testid="header-search-close"
              onClick={onClose}
              aria-label={lang === 'bn' ? 'সার্চ বন্ধ করুন' : 'Close search'}
              className="inline-flex items-center justify-center p-1.5 sm:p-2 rounded-xl text-[#475569] hover:text-[#111827] hover:bg-[#FFF5F9] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Empty Query: Recent + Popular Suggestions */}
          {!trimmedQuery ? (
            <div className="space-y-4 pb-1">
              {recentSearches.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                      <Clock className="w-3.5 h-3.5 text-[#D70F64]" />
                      {lang === 'bn' ? 'সাম্প্রতিক খোঁজ' : 'Recent Searches'}
                    </span>
                    <button
                      type="button"
                      onClick={clearAllRecent}
                      className="text-[11px] font-semibold text-[#D70F64] hover:underline cursor-pointer"
                    >
                      {lang === 'bn' ? 'সব মুছুন' : 'Clear all'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((term) => (
                      <div
                        key={term}
                        className="inline-flex items-center gap-1 rounded-full bg-[#FFF5F9] border border-[#F1DCE6] hover:border-[#D70F64] pl-3 pr-1.5 py-1 text-xs font-semibold text-[#111827] transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => setQuery(term)}
                          className="cursor-pointer hover:text-[#D70F64]"
                        >
                          {term}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeRecentSearch(term)}
                          aria-label={`Remove ${term}`}
                          className="p-0.5 rounded-full text-[#64748B] hover:text-[#111827] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                  <TrendingUp className="w-3.5 h-3.5 text-[#D70F64]" />
                  {lang === 'bn' ? 'জনপ্রিয় ক্যাটাগরি ও খোঁজ' : 'Popular Searches'}
                </span>
                <div className="flex flex-wrap gap-2" data-testid="header-popular-chips">
                  {POPULAR_SEARCH_CHIPS.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      data-testid={`header-chip-${chip.id}`}
                      onClick={() => setQuery(lang === 'bn' ? chip.labelBn : chip.query)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#F1DCE6] hover:border-[#D70F64] hover:bg-[#FFF5F9] px-3.5 py-1.5 text-xs font-semibold text-[#111827] transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-[#D70F64]" />
                      {getSuggestedSearchLabel(chip, lang)}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-[11px] text-[#64748B]">
                {lang === 'bn'
                  ? 'টিপস: বাংলা বা ইংরেজিতে লিখুন — যেমন “পাঞ্জাবি”, “black hoodie”, “linen shirt”, বা “অফার”।'
                  : 'Tip: Search in English or বাংলা — try “পাঞ্জাবি”, “black hoodie”, “linen shirt”, or “sale”.'}
              </p>
            </div>
          ) : (
            /* Live Instant Results */
            <div className="space-y-3" data-testid="header-instant-results">
              <div className="flex items-center justify-between text-xs text-[#475569]">
                <span className="font-semibold">
                  {loading
                    ? lang === 'bn'
                      ? 'পোশাক খোঁজা হচ্ছে...'
                      : 'Searching catalog...'
                    : lang === 'bn'
                    ? `“${trimmedQuery}” এর জন্য ${toBengaliDigits(totalMatches)}টি ফলাফল`
                    : `${totalMatches} match${totalMatches === 1 ? '' : 'es'} for “${trimmedQuery}”`}
                </span>
                {totalMatches > 0 ? (
                  <Link
                    href={`/search?q=${encodeURIComponent(trimmedQuery)}`}
                    onClick={() => {
                      saveRecentSearch(trimmedQuery);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 font-bold text-[#D70F64] hover:underline whitespace-nowrap"
                  >
                    {lang === 'bn' ? 'সব দেখুন' : 'View all'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ) : null}
              </div>

              {results.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[58vh] overflow-y-auto pr-1">
                  {results.map((product, idx) => {
                    const effectivePrice = product.discountedPrice ?? product.originalPrice;
                    const totalStock = product.variants
                      .filter((v) => v.isActive)
                      .reduce((sum, v) => sum + v.stockQuantity, 0);
                    const isHighlighted = activeIndex === idx;

                    return (
                      <button
                        key={product.id}
                        type="button"
                        data-testid={`header-result-item-${product.id}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => navigateToProduct(product)}
                        style={{ animationDelay: `${idx * 35}ms` }}
                        className={`w-full text-left flex items-center gap-3 p-2.5 rounded-2xl border transition-all duration-200 cursor-pointer animate-fade-up ${
                          isHighlighted
                            ? 'bg-[#FFF5F9] border-[#D70F64] shadow-xs -translate-y-0.5'
                            : 'bg-white border-[#F1DCE6] hover:border-[#D70F64]/60 hover:bg-[#FFF5F9]/50'
                        }`}
                      >
                        <div className="relative w-14 h-[72px] rounded-xl overflow-hidden bg-[#F8FAFC] shrink-0 border border-[#F1DCE6]">
                          <img
                            src={product.mainImageUrl}
                            alt={lang === 'bn' ? product.nameBn : product.name}
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] truncate">
                              {product.categoryName}
                            </span>
                            {product.discountPercentage > 0 ? (
                              <span className="text-[10px] font-extrabold text-[#D70F64] font-mono tabular-nums shrink-0">
                                -{lang === 'bn' ? toBengaliDigits(product.discountPercentage) : product.discountPercentage}%
                              </span>
                            ) : null}
                          </div>

                          <p className="text-sm font-bold text-[#111827] truncate">
                            {lang === 'bn' && product.nameBn ? product.nameBn : product.name}
                          </p>

                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                              <span className="text-xs font-extrabold text-[#D70F64]">
                                {formatBdt(effectivePrice, lang)}
                              </span>
                              {product.discountedPrice ? (
                                <span className="text-[11px] text-[#94A3B8] line-through">
                                  {formatBdt(product.originalPrice, lang)}
                                </span>
                              ) : null}
                            </div>
                            <span
                              className={`text-[10px] font-semibold shrink-0 ${
                                totalStock > 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                              }`}
                            >
                              {totalStock > 0
                                ? lang === 'bn'
                                  ? 'স্টকে আছে'
                                  : 'In Stock'
                                : lang === 'bn'
                                ? 'স্টক শেষ'
                                : 'Out of Stock'}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : hasSearched && !loading ? (
                <div className="rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-4 text-center space-y-3">
                  <p className="text-sm font-semibold text-[#111827]">
                    {lang === 'bn'
                      ? `“${trimmedQuery}” এর সাথে মিলে এমন কোনো পোশাক পাওয়া যায়নি।`
                      : `No products matched “${trimmedQuery}”.`}
                  </p>
                  <p className="text-xs text-[#475569]">
                    {lang === 'bn'
                      ? 'বানান পরিবর্তন করে দেখুন অথবা নিচের জনপ্রিয় ক্যাটাগরি থেকে বাছাই করুন:'
                      : 'Try a simpler keyword or explore one of our popular categories:'}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {POPULAR_SEARCH_CHIPS.slice(0, 5).map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setQuery(lang === 'bn' ? chip.labelBn : chip.query)}
                        className="rounded-full bg-white border border-[#F1DCE6] hover:border-[#D70F64] px-3 py-1 text-xs font-semibold text-[#111827] cursor-pointer"
                      >
                        {getSuggestedSearchLabel(chip, lang)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {totalMatches > results.length ? (
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => navigateToFullSearch()}
                    className="inline-flex items-center gap-2 rounded-full bg-[#111827] hover:bg-[#D70F64] text-white px-5 py-2 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    {lang === 'bn'
                      ? `সব ${toBengaliDigits(totalMatches)}টি ফলাফল দেখুন`
                      : `View all ${totalMatches} results`}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
