'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertCircle,
  Loader2,
  MapPin,
  Send,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { formatBdt } from '@/lib/bangladesh';
import type { Product } from '@/types/fashion';

interface StylistMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  stylingTip?: string;
  products?: Product[];
  isError?: boolean;
}

const QUICK_PROMPTS_BN = [
  'ঈদ বা দাওয়াতের জন্য পাঞ্জাবি সাজেশন দাও',
  'ঢাকার গরমে আরামদায়ক লিনেন পোশাক দেখাও',
  '২,৫০০ টাকার নিচে ক্যাজুয়াল শার্ট ও টি-শার্ট',
  'বাচ্চাদের আরামদায়ক কটন পোশাক',
];

const QUICK_PROMPTS_EN = [
  'Suggest festive Panjabis for a wedding or Eid',
  'Breathable linen & cotton styles for Dhaka weather',
  'Best casual shirts & tees under ৳2,500',
  'Soft organic cotton outfits for kids',
];

export function AiStylistWidget() {
  const pathname = usePathname();
  const { lang, deliveryLocation, addToCart } = useStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<StylistMessage[]>([]);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  if (pathname?.startsWith('/admin') || pathname?.startsWith('/delivery')) {
    return null;
  }

  const quickPrompts = lang === 'bn' ? QUICK_PROMPTS_BN : QUICK_PROMPTS_EN;

  const sendPrompt = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (trimmed.length < 2 || sending) return;

    const userMsg: StylistMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg]
      .filter((m) => !m.isError)
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/ai/stylist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          lang,
          district: deliveryLocation.district,
          area: deliveryLocation.area,
          history: nextHistory.slice(0, -1),
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text:
              data.error ||
              (lang === 'bn'
                ? 'AI স্টাইলিস্ট এখন রেসপন্স করতে পারছে না। অনুগ্রহ করে পরে আবার চেষ্টা করুন।'
                : 'AI Stylist is currently unavailable. Please try again later.'),
            isError: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply || '',
          stylingTip: data.stylingTip || '',
          products: Array.isArray(data.recommendedProducts) ? data.recommendedProducts : [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text:
            lang === 'bn'
              ? 'নেটওয়ার্ক সমস্যার কারণে AI স্টাইলিস্টের সাথে সংযোগ হয়নি।'
              : 'Network error connecting to AI Stylist.',
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="ai-stylist-widget fixed bottom-16 right-3 lg:bottom-16 lg:right-5 z-30 no-print">
      {!open ? (
        <button
          type="button"
          data-testid="ai-stylist-trigger"
          onClick={() => setOpen(true)}
          aria-label={lang === 'bn' ? 'AI ফ্যাশন স্টাইলিস্ট খুলুন' : 'Open AI Fashion Stylist'}
          className="ai-stylist-trigger inline-flex items-center justify-center gap-2 rounded-full bg-[#111827] hover:bg-[#D70F64] text-white w-11 h-11 lg:w-auto lg:h-auto lg:px-4 lg:py-2.5 text-xs font-extrabold tracking-wide shadow-xl hover:shadow-2xl border border-white/20 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
        >
          <Sparkles className="ai-stylist-sparkle w-4 h-4 text-[#F9C823] shrink-0" />
          <span className="hidden lg:inline">
            {lang === 'bn' ? 'AI ফ্যাশন স্টাইলিস্ট' : 'AI Stylist'}
          </span>
        </button>
      ) : (
        <div
          role="dialog"
          aria-label={lang === 'bn' ? 'STYLEORA AI ফ্যাশন স্টাইলিস্ট' : 'STYLEORA AI Fashion Stylist'}
          data-testid="ai-stylist-panel"
          className="ai-stylist-panel w-[calc(100vw-2rem)] sm:w-[390px] max-h-[78vh] flex flex-col rounded-3xl border border-[#F1DCE6] bg-white shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="bg-[#111827] text-white px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#F9C823] shrink-0" />
                <h2 className="text-sm font-extrabold tracking-wide truncate">
                  {lang === 'bn' ? 'STYLEORA AI স্টাইলিস্ট' : 'STYLEORA AI Stylist'}
                </h2>
              </div>
              <p className="text-[10px] text-white/75 flex items-center gap-1 mt-0.5 truncate">
                <MapPin className="w-3 h-3 text-[#F9C823] shrink-0" />
                <span>
                  {lang === 'bn'
                    ? `${deliveryLocation.area}, ${deliveryLocation.district} অনুযায়ী সাজেশন`
                    : `Tailored for ${deliveryLocation.area}, ${deliveryLocation.district}`}
                </span>
              </p>
            </div>
            <button
              type="button"
              data-testid="ai-stylist-close"
              onClick={() => setOpen(false)}
              aria-label="Close AI Stylist"
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FFF5F9]/50 min-h-[240px]">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="rounded-2xl bg-white border border-[#F1DCE6] p-3.5 text-xs text-[#334155] leading-relaxed">
                  {lang === 'bn'
                    ? `হ্যালো! আপনার বর্তমান লোকেশন (${deliveryLocation.area}, ${deliveryLocation.district}), বাজেট ও পছন্দ অনুযায়ী সেরা পোশাক খুঁজে পেতে নিচের যেকোনো একটি বিষয় বাছুন বা প্রশ্ন লিখুন:`
                    : `Hi! Ask me for outfit ideas, fabric recommendations, or budget picks from STYLEORA tailored for ${deliveryLocation.area}, ${deliveryLocation.district}.`}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickPrompts.map((qp) => (
                    <button
                      key={qp}
                      type="button"
                      onClick={() => void sendPrompt(qp)}
                      className="text-left rounded-2xl border border-[#F1DCE6] bg-white hover:border-[#D70F64] hover:text-[#D70F64] px-3 py-1.5 text-[11px] font-semibold text-[#111827] transition-colors cursor-pointer"
                    >
                      {qp}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'} space-y-2`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-[#D70F64] text-white'
                        : m.isError
                        ? 'bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C]'
                        : 'bg-white border border-[#F1DCE6] text-[#111827]'
                    }`}
                  >
                    {m.isError ? (
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{m.text}</span>
                      </div>
                    ) : (
                      <>
                        <p className="whitespace-pre-wrap">{m.text}</p>
                        {m.stylingTip ? (
                          <p className="mt-2 pt-2 border-t border-[#F1DCE6] text-[11px] font-semibold text-[#D70F64]">
                            {lang === 'bn' ? 'স্টাইলিং টিপস: ' : 'Styling Tip: '}
                            <span className="text-[#475569] font-normal">{m.stylingTip}</span>
                          </p>
                        ) : null}
                      </>
                    )}
                  </div>

                  {m.products && m.products.length > 0 ? (
                    <div className="w-full space-y-2">
                      {m.products.map((prod) => {
                        const firstInStock =
                          prod.variants.find((v) => v.isActive && v.stockQuantity > 0) ||
                          prod.variants[0];
                        return (
                          <div
                            key={prod.id}
                            className="rounded-2xl border border-[#F1DCE6] bg-white p-2.5 flex items-center gap-2.5 shadow-xs"
                          >
                            <Link
                              href={`/products/${prod.slug}`}
                              className="w-12 h-14 rounded-xl overflow-hidden bg-[#FFF5F9] shrink-0"
                            >
                              <img
                                src={prod.mainImageUrl}
                                alt={prod.name}
                                className="w-full h-full object-cover"
                              />
                            </Link>
                            <div className="min-w-0 flex-1">
                              <Link
                                href={`/products/${prod.slug}`}
                                className="block text-xs font-bold text-[#111827] hover:text-[#D70F64] truncate"
                              >
                                {lang === 'bn' && prod.nameBn ? prod.nameBn : prod.name}
                              </Link>
                              <p className="text-[11px] font-mono font-bold text-[#D70F64]">
                                {formatBdt(prod.discountedPrice ?? prod.originalPrice, lang)}
                              </p>
                            </div>
                            {firstInStock ? (
                              <button
                                type="button"
                                onClick={() => addToCart(prod, firstInStock, 1)}
                                className="shrink-0 rounded-full bg-[#111827] hover:bg-[#D70F64] text-white px-2.5 py-1.5 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <ShoppingBag className="w-3 h-3" />
                                <span>{lang === 'bn' ? 'কার্ট' : 'Add'}</span>
                              </button>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              ))
            )}

            {sending ? (
              <div className="inline-flex items-center gap-2 rounded-2xl bg-white border border-[#F1DCE6] px-3 py-2 text-xs text-[#475569]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D70F64]" />
                <span>
                  {lang === 'bn' ? 'আপনার জন্য পোশাক খুঁজছে...' : 'Curating outfits for you...'}
                </span>
              </div>
            ) : null}
            <div ref={listEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendPrompt(input);
            }}
            className="p-3 border-t border-[#F1DCE6] bg-white flex items-center gap-2"
          >
            <input
              type="text"
              data-testid="ai-stylist-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'যেমন: ৩,০০০ টাকায় ঈদের পাঞ্জাবি দেখাও...'
                  : 'e.g. Linen shirt under ৳2,500...'
              }
              className="flex-1 rounded-full border border-[#F1DCE6] bg-[#FFF5F9]/60 px-3.5 py-2 text-xs text-[#111827] outline-none focus:border-[#D70F64]"
            />
            <button
              type="submit"
              data-testid="ai-stylist-send"
              disabled={sending || input.trim().length < 2}
              aria-label="Send to AI Stylist"
              className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] disabled:opacity-50 text-white p-2.5 transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
