'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  RotateCcw,
  ShoppingBag,
  Shuffle,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { Product, ProductVariant } from '@/types/fashion';
import { useStore } from '@/components/StoreProvider';
import { formatBdt, toBengaliDigits } from '@/lib/bangladesh';
import {
  buildOutfitsForVibe,
  calculateOutfitTotals,
  evaluateStyleQuiz,
  getProductsForVibe,
  STYLE_QUIZ_QUESTIONS,
  STYLE_VIBES,
  type VibeId,
} from '@/lib/outfit-studio';

interface InteractiveOutfitStudioProps {
  products: Product[];
  onOpenArticles: () => void;
}

function getDefaultVariant(product: Product): ProductVariant | undefined {
  return product.variants.find((v) => v.isActive && v.stockQuantity > 0) || product.variants[0];
}

export function InteractiveOutfitStudio({
  products,
  onOpenArticles,
}: InteractiveOutfitStudioProps) {
  const { lang, addToCart, showToast } = useStore();
  const [studioMode, setStudioMode] = useState<'mix' | 'quiz'>('mix');
  const [selectedVibe, setSelectedVibe] = useState<VibeId>('festive');
  const [comboIdx, setComboIdx] = useState(0);
  const [primaryOffset, setPrimaryOffset] = useState(0);
  const [pairingOffset, setPairingOffset] = useState(0);
  const [selectedVariantMap, setSelectedVariantMap] = useState<Record<number, number>>({});
  const [lookAddedFeedback, setLookAddedFeedback] = useState(false);

  // 30s Style Quiz state
  const [quizStep, setQuizStep] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizCompleted, setQuizCompleted] = useState(false);

  const vibePool = useMemo(() => getProductsForVibe(products, selectedVibe), [products, selectedVibe]);
  const combos = useMemo(() => buildOutfitsForVibe(products, selectedVibe), [products, selectedVibe]);
  const activeCombo = combos[comboIdx % Math.max(combos.length, 1)];

  const primaryProduct = useMemo(() => {
    if (!activeCombo) return undefined;
    if (primaryOffset === 0 || vibePool.length === 0) return activeCombo.primary;
    const baseIdx = vibePool.findIndex((p) => p.id === activeCombo.primary.id);
    const nextIdx = (Math.max(baseIdx, 0) + primaryOffset + vibePool.length) % vibePool.length;
    return vibePool[nextIdx];
  }, [activeCombo, primaryOffset, vibePool]);

  const pairingProduct = useMemo(() => {
    if (!activeCombo) return undefined;
    if (pairingOffset === 0 || vibePool.length <= 1) return activeCombo.pairing;
    const candidates = vibePool.filter((p) => p.id !== primaryProduct?.id);
    if (candidates.length === 0) return activeCombo.pairing;
    const baseIdx = candidates.findIndex((p) => p.id === activeCombo.pairing.id);
    const nextIdx = (Math.max(baseIdx, 0) + pairingOffset + candidates.length) % candidates.length;
    return candidates[nextIdx];
  }, [activeCombo, pairingOffset, vibePool, primaryProduct]);

  useEffect(() => {
    setComboIdx(0);
    setPrimaryOffset(0);
    setPairingOffset(0);
    setLookAddedFeedback(false);
  }, [selectedVibe]);

  const activeItems = useMemo(() => {
    const items: Product[] = [];
    if (primaryProduct) items.push(primaryProduct);
    if (pairingProduct && pairingProduct.id !== primaryProduct?.id) {
      items.push(pairingProduct);
    }
    return items;
  }, [primaryProduct, pairingProduct]);

  const totals = useMemo(() => calculateOutfitTotals(activeItems), [activeItems]);

  const quizResult = useMemo(() => {
    if (!quizCompleted) return null;
    return evaluateStyleQuiz(quizAnswers, products);
  }, [quizCompleted, quizAnswers, products]);

  const handleShuffle = () => {
    if (combos.length > 1) {
      setComboIdx((prev) => (prev + 1) % combos.length);
      setPrimaryOffset(0);
      setPairingOffset(0);
    } else if (vibePool.length > 1) {
      setPrimaryOffset((prev) => prev + 1);
      setPairingOffset((prev) => prev + 1);
    }
    setLookAddedFeedback(false);
  };

  const getChosenVariant = (product: Product): ProductVariant | undefined => {
    const chosenId = selectedVariantMap[product.id];
    if (chosenId) {
      const found = product.variants.find((v) => v.id === chosenId && v.isActive && v.stockQuantity > 0);
      if (found) return found;
    }
    return getDefaultVariant(product);
  };

  const handleAddCompleteLook = () => {
    let addedCount = 0;
    for (const item of activeItems) {
      const variant = getChosenVariant(item);
      if (variant) {
        addToCart(item, variant, 1);
        addedCount++;
      }
    }
    if (addedCount > 0) {
      setLookAddedFeedback(true);
      window.setTimeout(() => setLookAddedFeedback(false), 2400);
      showToast(
        lang === 'bn'
          ? `সম্পূর্ণ ম্যাচিং লুকের ${toBengaliDigits(addedCount)}টি পোশাক ব্যাগে যোগ হয়েছে!`
          : `Added ${addedCount} matching pieces from your styled look to bag!`
      );
    }
  };

  const handleSelectQuizOption = (questionId: string, value: string) => {
    const nextAnswers = { ...quizAnswers, [questionId]: value };
    setQuizAnswers(nextAnswers);
    if (quizStep < STYLE_QUIZ_QUESTIONS.length - 1) {
      setQuizStep((prev) => prev + 1);
    } else {
      setQuizCompleted(true);
    }
  };

  const handleResetQuiz = () => {
    setQuizAnswers({});
    setQuizStep(0);
    setQuizCompleted(false);
  };

  const activeVibeMeta = STYLE_VIBES.find((v) => v.id === selectedVibe) || STYLE_VIBES[0];

  if (!primaryProduct) return null;

  return (
    <div
      data-testid="interactive-outfit-studio"
      className="rounded-3xl bg-gradient-to-br from-[#FFF5F9] via-white to-[#FFFBEB] border border-[#F1DCE6] p-5 sm:p-7 shadow-sm space-y-5"
    >
      {/* Top Studio Header & Interactive Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#F1DCE6]">
        <div>
          <div className="inline-flex items-center gap-2 bg-[#FCE7F1] text-[#D70F64] px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider">
            <Wand2 className="w-3.5 h-3.5" />
            <span>
              {lang === 'bn'
                ? 'ইন্টারঅ্যাক্টিভ স্টাইল স্টুডিও · মিক্স অ্যান্ড ম্যাচ'
                : 'Interactive Outfit Studio · Play & Style'}
            </span>
          </div>
          <h2 className="mt-2 font-script text-3xl sm:text-4xl text-[#111827] leading-tight">
            {lang === 'bn'
              ? 'নিজের মতো করে আউটফিট সাজান ও ম্যাচ করুন'
              : 'Mix, Match & Discover Your Dhaka Vibe'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label={lang === 'bn' ? 'স্টুডিও মোড' : 'Style studio mode'}
            className="inline-flex items-center rounded-full bg-white border border-[#F1DCE6] p-1 shadow-2xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'mix'}
              data-testid="studio-tab-mix"
              onClick={() => setStudioMode('mix')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                studioMode === 'mix'
                  ? 'bg-[#D70F64] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#111827]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'ম্যাচিং স্টুডিও' : 'Mix & Match'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'quiz'}
              data-testid="studio-tab-quiz"
              onClick={() => setStudioMode('quiz')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                studioMode === 'quiz'
                  ? 'bg-[#111827] text-[#F9C823] shadow-xs'
                  : 'text-[#475569] hover:text-[#111827]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? '৩০ সেকেন্ডের কুইজ' : '30s Style Quiz'}</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="studio-articles-btn"
            onClick={onOpenArticles}
            className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#FFF5F9] border border-[#F1DCE6] hover:border-[#D70F64] px-4 py-2 text-xs font-bold text-[#111827] hover:text-[#D70F64] transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#D70F64]" />
            <span>{lang === 'bn' ? 'ফ্যাশন গাইড' : 'Style Guides'}</span>
          </button>
        </div>
      </div>

      {studioMode === 'mix' ? (
        <div data-testid="outfit-studio-mix" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Column: 4 Tactile Vibe Cards + Combo Controls */}
          <div className="lg:col-span-4 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-2.5">
              {STYLE_VIBES.map((vibe) => {
                const active = vibe.id === selectedVibe;
                return (
                  <button
                    key={vibe.id}
                    type="button"
                    data-testid={`vibe-btn-${vibe.id}`}
                    onClick={() => setSelectedVibe(vibe.id)}
                    style={
                      active
                        ? ({ '--edge-surface': '#D70F64' } as React.CSSProperties)
                        : undefined
                    }
                    className={`text-left rounded-2xl p-3.5 border transition-all duration-200 cursor-pointer samsung-edge-glitter ${
                      active
                        ? 'bg-[#D70F64] text-white shadow-md -translate-y-0.5'
                        : 'bg-white text-[#111827] hover:bg-[#FFF5F9]'
                    }`}
                  >
                    <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                      <span className="text-xs sm:text-sm font-extrabold leading-snug">
                        {lang === 'bn' ? vibe.labelBn : vibe.label}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          active ? 'bg-[#F9C823] text-[#111827]' : 'bg-[#FFF5F9] text-[#D70F64]'
                        }`}
                      >
                        {lang === 'bn' ? vibe.badgeTextBn : vibe.badgeText}
                      </span>
                    </div>
                    <p
                      className={`text-[11px] mt-1 line-clamp-2 ${
                        active ? 'text-white/90' : 'text-[#64748B]'
                      }`}
                    >
                      {lang === 'bn' ? vibe.taglineBn : vibe.tagline}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Styling Summary & Bundle CTA Card */}
            <div className="rounded-2xl bg-[#111827] text-white p-4 sm:p-5 space-y-3.5 shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#F9C823]">
                    {lang === 'bn' ? activeCombo?.titleBn : activeCombo?.title}
                  </span>
                  <p className="text-xs text-white/85 mt-1 leading-relaxed">
                    {lang === 'bn' ? activeCombo?.stylingNoteBn : activeCombo?.stylingNote}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="studio-shuffle-btn"
                  onClick={handleShuffle}
                  aria-label={lang === 'bn' ? 'নতুন কম্বো দেখুন' : 'Shuffle outfit look'}
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-[#F9C823] text-white hover:text-[#111827] px-3 py-1.5 text-[11px] font-extrabold transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'অন্য লুক' : 'Shuffle'}</span>
                </button>
              </div>

              <div className="flex items-baseline justify-between border-t border-white/15 pt-3">
                <div>
                  <span className="text-[11px] text-white/75 block">
                    {lang === 'bn' ? 'ম্যাচিং সেট মূল্য' : 'Complete Look Total'}
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span
                      data-testid="studio-total-price"
                      className="text-lg font-mono font-extrabold text-[#F9C823]"
                    >
                      {formatBdt(totals.saleTotal, lang)}
                    </span>
                    {totals.savings > 0 ? (
                      <span className="text-xs font-mono line-through text-white/50">
                        {formatBdt(totals.originalTotal, lang)}
                      </span>
                    ) : null}
                  </div>
                </div>
                {totals.savings > 0 ? (
                  <span className="text-[11px] font-extrabold bg-[#DCFCE7] text-[#166534] px-2.5 py-1 rounded-full">
                    {lang === 'bn'
                      ? `${formatBdt(totals.savings, lang)} সাশ্রয়`
                      : `Save ${formatBdt(totals.savings, lang)}`}
                  </span>
                ) : null}
              </div>

              <button
                type="button"
                data-testid="studio-add-look-btn"
                onClick={handleAddCompleteLook}
                className="w-full h-11 rounded-full bg-[#D70F64] hover:bg-[#E21B70] text-white text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.98]"
              >
                {lookAddedFeedback ? (
                  <>
                    <Check className="w-4 h-4 text-[#F9C823]" />
                    <span>{lang === 'bn' ? 'পুরো লুক ব্যাগে যোগ হয়েছে!' : 'Look Added to Bag!'}</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4 text-[#F9C823]" />
                    <span>
                      {lang === 'bn'
                        ? 'পুরো ম্যাচিং লুক ব্যাগে নিন'
                        : 'Add Complete Look to Bag'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Column: Interactive 2-Piece Swappable Outfit Stage */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
            {activeItems.map((piece, slotIndex) => {
              const activeVariant = getChosenVariant(piece);
              const uniqueSizes = Array.from(
                new Map(
                  piece.variants
                    .filter((v) => v.isActive && v.stockQuantity > 0)
                    .map((v) => [v.size, v])
                ).values()
              ).slice(0, 5);
              const price = piece.discountedPrice ?? piece.originalPrice;
              const slotLabel =
                slotIndex === 0
                  ? lang === 'bn'
                    ? '১. মূল পোশাক (টপ / পাঞ্জাবি)'
                    : '1. Hero Piece'
                  : lang === 'bn'
                  ? '২. ম্যাচিং পেয়ারিং'
                  : '2. Style Pairing';

              const onSwap = (dir: -1 | 1) => {
                if (slotIndex === 0) setPrimaryOffset((prev) => prev + dir);
                else setPairingOffset((prev) => prev + dir);
              };

              return (
                <div
                  key={`${slotIndex}-${piece.id}`}
                  data-testid={`studio-slot-${slotIndex}`}
                  className="bg-white rounded-2xl border border-[#F1DCE6] p-4 flex flex-col justify-between gap-3 shadow-xs hover:shadow-md transition-shadow samsung-edge-glitter"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#D70F64]">
                      {slotLabel}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        data-testid={`studio-swap-prev-${slotIndex}`}
                        onClick={() => onSwap(-1)}
                        aria-label={lang === 'bn' ? 'আগের পোশাক দেখুন' : 'Previous piece'}
                        className="w-7 h-7 rounded-full border border-[#F1DCE6] hover:border-[#D70F64] hover:text-[#D70F64] flex items-center justify-center text-[#111827] transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        data-testid={`studio-swap-next-${slotIndex}`}
                        onClick={() => onSwap(1)}
                        aria-label={lang === 'bn' ? 'পরের পোশাক দেখুন' : 'Next piece'}
                        className="w-7 h-7 rounded-full border border-[#F1DCE6] hover:border-[#D70F64] hover:text-[#D70F64] flex items-center justify-center text-[#111827] transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <Link
                    href={`/products/${piece.slug}`}
                    className="group relative block aspect-[4/4.2] rounded-xl overflow-hidden bg-[#FFF5F9]"
                  >
                    <img
                      src={piece.mainImageUrl}
                      alt={lang === 'bn' && piece.nameBn ? piece.nameBn : piece.name}
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute bottom-2.5 left-2.5 rounded-full bg-white/95 text-[#111827] px-2.5 py-1 text-[10px] font-extrabold shadow-xs">
                      {lang === 'bn' ? activeVibeMeta.badgeTextBn : activeVibeMeta.badgeText}
                    </span>
                  </Link>

                  <div className="space-y-2.5">
                    <div>
                      <Link
                        href={`/products/${piece.slug}`}
                        className="block text-sm font-bold text-[#111827] hover:text-[#D70F64] line-clamp-1 transition-colors"
                      >
                        {lang === 'bn' && piece.nameBn ? piece.nameBn : piece.name}
                      </Link>
                      <div className="flex items-baseline gap-2 mt-0.5">
                        <span className="text-sm font-mono font-extrabold text-[#D70F64]">
                          {formatBdt(price, lang)}
                        </span>
                        {piece.discountedPrice && piece.discountedPrice < piece.originalPrice ? (
                          <span className="text-xs font-mono line-through text-[#94A3B8]">
                            {formatBdt(piece.originalPrice, lang)}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {/* Quick Interactive Size Selector */}
                    {uniqueSizes.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold text-[#64748B] mr-0.5">
                          {lang === 'bn' ? 'সাইজ:' : 'Size:'}
                        </span>
                        {uniqueSizes.map((variant) => {
                          const selected = activeVariant?.id === variant.id;
                          return (
                            <button
                              key={variant.id}
                              type="button"
                              onClick={() =>
                                setSelectedVariantMap((prev) => ({
                                  ...prev,
                                  [piece.id]: variant.id,
                                }))
                              }
                              className={`min-w-[28px] h-7 px-2 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-[#111827] text-white border-[#111827]'
                                  : 'bg-[#FFF5F9] text-[#475569] border-[#F1DCE6] hover:border-[#D70F64]'
                              }`}
                            >
                              {variant.size}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div data-testid="outfit-studio-quiz" className="bg-white rounded-2xl border border-[#F1DCE6] p-5 sm:p-7 shadow-xs">
          {!quizCompleted ? (
            <div className="max-w-3xl mx-auto space-y-5">
              {/* Quiz Progress Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center rounded-full bg-[#D70F64] text-white text-xs font-mono font-extrabold px-3 py-1">
                    {lang === 'bn'
                      ? `ধাপ ${toBengaliDigits(quizStep + 1)} / ${toBengaliDigits(STYLE_QUIZ_QUESTIONS.length)}`
                      : `Step ${quizStep + 1} of ${STYLE_QUIZ_QUESTIONS.length}`}
                  </span>
                  {quizStep > 0 ? (
                    <button
                      type="button"
                      onClick={() => setQuizStep((prev) => Math.max(0, prev - 1))}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#64748B] hover:text-[#111827] cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'আগের প্রশ্ন' : 'Back'}</span>
                    </button>
                  ) : null}
                </div>
                <div className="w-32 sm:w-48 h-2 rounded-full bg-[#FFF5F9] overflow-hidden border border-[#F1DCE6]">
                  <div
                    className="h-full bg-[#D70F64] transition-all duration-300"
                    style={{
                      width: `${((quizStep + 1) / STYLE_QUIZ_QUESTIONS.length) * 100}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <h3 className="font-editorial text-xl sm:text-2xl text-[#111827]">
                  {lang === 'bn'
                    ? STYLE_QUIZ_QUESTIONS[quizStep].promptBn
                    : STYLE_QUIZ_QUESTIONS[quizStep].prompt}
                </h3>
                <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                  {lang === 'bn'
                    ? 'যেকোনো একটি কার্ডে ট্যাপ করুন — সাথে সাথে আপনার পার্সোনালাইজড ম্যাচ তৈরি হবে।'
                    : 'Tap the option that fits best to reveal your personal Dhaka wardrobe match.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STYLE_QUIZ_QUESTIONS[quizStep].options.map((opt) => {
                  const chosen = quizAnswers[STYLE_QUIZ_QUESTIONS[quizStep].id] === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      data-testid={`quiz-opt-${STYLE_QUIZ_QUESTIONS[quizStep].id}-${opt.value}`}
                      onClick={() =>
                        handleSelectQuizOption(STYLE_QUIZ_QUESTIONS[quizStep].id, opt.value)
                      }
                      style={
                        chosen
                          ? ({ '--edge-surface': '#FFF5F9' } as React.CSSProperties)
                          : undefined
                      }
                      className={`group text-left rounded-2xl border p-4 transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 samsung-edge-glitter ${
                        chosen ? 'bg-[#FFF5F9] shadow-sm' : 'bg-white hover:bg-[#FFF5F9]/60'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-extrabold text-[#111827] group-hover:text-[#D70F64]">
                          {lang === 'bn' ? opt.labelBn : opt.label}
                        </p>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          {lang === 'bn' ? opt.hintBn : opt.hint}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#D70F64] group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : quizResult ? (
            <div data-testid="quiz-result-card" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#D70F64] to-[#B80B54] text-white p-5 sm:p-6 space-y-3 shadow-md">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F9C823] text-[#111827] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider">
                  <Sparkles className="w-3 h-3" />
                  <span>{lang === 'bn' ? 'আপনার স্টাইল পারসোনা' : 'Your Style Persona'}</span>
                </span>
                <h3 className="font-script text-3xl text-white leading-tight">
                  {lang === 'bn' ? quizResult.persona.titleBn : quizResult.persona.title}
                </h3>
                <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
                  {lang === 'bn' ? quizResult.persona.summaryBn : quizResult.persona.summary}
                </p>
                <div className="rounded-xl bg-white/15 border border-white/20 p-3 text-xs text-white/95">
                  <strong className="text-[#F9C823] block mb-0.5">
                    {lang === 'bn' ? 'স্টাইলিং টিপস:' : 'Stylist Note:'}
                  </strong>
                  {lang === 'bn' ? quizResult.persona.stylingTipBn : quizResult.persona.stylingTip}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="quiz-load-studio-btn"
                    onClick={() => {
                      setSelectedVibe(quizResult.persona.vibe);
                      setStudioMode('mix');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#111827] hover:bg-[#F9C823] px-4 py-2 text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'স্টুডিওতে ম্যাচ করুন' : 'Open in Studio'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="quiz-reset-btn"
                    onClick={handleResetQuiz}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white px-4 py-2 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'আবার খেলুন' : 'Retake Quiz'}</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {quizResult.picks.map((pick) => {
                  const firstVar = getDefaultVariant(pick);
                  const salePrice = pick.discountedPrice ?? pick.originalPrice;
                  const title = lang === 'bn' && pick.nameBn ? pick.nameBn : pick.name;
                  return (
                    <div
                      key={pick.id}
                      className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9]/50 p-3 flex flex-col justify-between gap-2.5 samsung-edge-glitter"
                    >
                      <Link
                        href={`/products/${pick.slug}`}
                        className="block aspect-[4/4.4] rounded-xl overflow-hidden bg-white"
                      >
                        <img
                          src={pick.mainImageUrl}
                          alt={title}
                          className="w-full h-full object-cover object-top hover:scale-105 transition-transform duration-300"
                        />
                      </Link>
                      <div>
                        <Link
                          href={`/products/${pick.slug}`}
                          className="text-xs font-bold text-[#111827] hover:text-[#D70F64] line-clamp-1 block"
                        >
                          {title}
                        </Link>
                        <div className="flex items-center justify-between gap-1 mt-1.5">
                          <span className="text-xs font-mono font-extrabold text-[#D70F64]">
                            {formatBdt(salePrice, lang)}
                          </span>
                          {firstVar ? (
                            <button
                              type="button"
                              onClick={() => addToCart(pick, firstVar, 1)}
                              className="rounded-full bg-[#111827] hover:bg-[#D70F64] text-white px-2.5 py-1 text-[10px] font-extrabold transition-colors cursor-pointer"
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
        </div>
      )}
    </div>
  );
}
