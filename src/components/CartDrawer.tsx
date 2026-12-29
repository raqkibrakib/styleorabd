'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  Crosshair,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  RotateCcw,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { CartUpsellSlider } from '@/components/CartUpsellSlider';
import { buildWhatsAppCartMessage, formatBdt, toBengaliDigits } from '@/lib/bangladesh';
import { formatDeliveryAddressLine, shouldAutoLocateOnMount } from '@/lib/gps-location';
import type { CartItem } from '@/types/fashion';

export function CartDrawer() {
  const {
    lang,
    settings,
    deliveryLocation,
    detectingLocation,
    detectMyLocation,
    openLocationPicker,
    cart,
    cartCount,
    cartSubtotal,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
    addToCart,
    showToast,
  } = useStore();

  const [promoCode, setPromoCode] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<{ code: string; discountBdt: number } | null>(
    null
  );
  const [lastRemoved, setLastRemoved] = useState<CartItem | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const autoLocatedOnOpenRef = useRef(false);

  useEffect(() => {
    if (!isCartOpen) return;
    if (!autoLocatedOnOpenRef.current && shouldAutoLocateOnMount(deliveryLocation)) {
      autoLocatedOnOpenRef.current = true;
      void detectMyLocation(true);
    }
  }, [isCartOpen, deliveryLocation, detectMyLocation]);

  useEffect(() => {
    if (!isCartOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCartOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCartOpen, setIsCartOpen]);

  if (!isCartOpen) {
    return (
      <button
        type="button"
        data-testid="cart-side-tab"
        onClick={() => setIsCartOpen(true)}
        aria-label={lang === 'bn' ? 'সাইড কার্ট খুলুন' : 'Open side cart'}
        className="fixed right-0 top-[64%] -translate-y-1/2 z-30 hidden md:flex flex-col items-center gap-1 rounded-l-2xl bg-[#111827] hover:bg-[#D70F64] text-white px-2.5 py-3 shadow-xl border border-r-0 border-white/15 transition-colors cursor-pointer no-print"
      >
        <ShoppingBag className="w-4 h-4 text-[#F9C823]" />
        <span className="font-mono text-[11px] font-extrabold tabular-nums">
          {lang === 'bn' ? toBengaliDigits(cartCount) : cartCount}
        </span>
        <span className="text-[9px] font-bold uppercase tracking-wider text-white/85">
          {lang === 'bn' ? 'কার্ট' : 'Bag'}
        </span>
      </button>
    );
  }

  const isInsideDhaka = deliveryLocation.district.toLowerCase() === 'dhaka';
  const freeThreshold = isInsideDhaka ? 3000 : 4500;
  const baseShipping = cartSubtotal >= freeThreshold || cartSubtotal === 0 ? 0 : isInsideDhaka ? 70 : 130;
  const remainingForFree = Math.max(0, freeThreshold - cartSubtotal);
  const progressPct = Math.min(100, Math.round((cartSubtotal / freeThreshold) * 100));

  const applyDrawerPromo = async (codeToTry: string) => {
    const clean = codeToTry.trim().toUpperCase();
    if (!clean || cart.length === 0) return;
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: clean,
          district: deliveryLocation.district,
          customerEmail: '',
          items: cart.map((c) => ({
            productId: c.productId,
            variantId: c.variantId,
            quantity: c.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || (lang === 'bn' ? 'কুপন কোড প্রযোজ্য নয়।' : 'Voucher not applicable yet.'));
        setAppliedDiscount(null);
      } else {
        setPromoCode(data.code);
        setAppliedDiscount({ code: data.code, discountBdt: data.discountBdt || 0 });
        showToast(lang === 'bn' ? `${data.code} কুপন যুক্ত হয়েছে!` : `Voucher ${data.code} ready!`);
      }
    } catch {
      showToast(lang === 'bn' ? 'কুপন যাচাই করা যায়নি।' : 'Could not validate voucher.');
    }
  };

  const estimatedTotal = Math.max(
    0,
    cartSubtotal - (appliedDiscount?.discountBdt || 0) + baseShipping
  );
  const checkoutHref = appliedDiscount
    ? `/checkout?coupon=${encodeURIComponent(appliedDiscount.code)}`
    : '/checkout';

  const fullDeliveryAddress = formatDeliveryAddressLine(deliveryLocation);
  const whatsappText = buildWhatsAppCartMessage({
    lang,
    brandName: settings?.brandName || 'STYLEORA',
    items: cart,
    subtotal: cartSubtotal,
    deliveryCharge: baseShipping,
    area: fullDeliveryAddress || deliveryLocation.area,
    district: deliveryLocation.district,
  });
  const whatsappUrl = `https://wa.me/${(settings?.whatsappNumber || '8801700000000').replace(/[^\d]/g, '')}?text=${encodeURIComponent(whatsappText)}`;

  const handleRemoveWithUndo = (item: CartItem) => {
    setLastRemoved(item);
    removeFromCart(item.variantId);
  };

  const handleUndoRemove = () => {
    if (!lastRemoved) return;
    const item = lastRemoved;
    setLastRemoved(null);
    addToCart(
      {
        id: item.productId,
        sku: item.sku,
        name: item.productName,
        nameBn: item.productNameBn,
        slug: item.productSlug,
        shortDescription: '',
        description: '',
        mainImageUrl: item.imageUrl,
        galleryImages: [],
        categoryId: 1,
        categoryName: '',
        categorySlug: 'all',
        subcategory: '',
        audience: 'unisex',
        gender: 'unisex',
        originalPrice: item.originalPrice,
        discountedPrice: item.unitPrice < item.originalPrice ? item.unitPrice : null,
        discountPercentage: 0,
        material: '',
        brand: 'STYLEORA',
        tags: [],
        isFeatured: false,
        isNewArrival: false,
        isBestSeller: false,
        isTrending: false,
        isPublished: true,
        seoTitle: '',
        seoDescription: '',
        ratingAvg: 5,
        reviewCount: 0,
        soldCount: 0,
        variants: [],
        createdAt: '',
      },
      {
        id: item.variantId,
        productId: item.productId,
        sku: item.sku,
        size: item.size,
        color: item.color,
        colorHex: item.colorHex,
        priceAdjustment: 0,
        stockQuantity: item.maxStock,
        lowStockThreshold: 5,
        isActive: true,
      },
      item.quantity
    );
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
      setCopiedSummary(true);
      showToast(lang === 'bn' ? 'অর্ডার তালিকা কপি হয়েছে' : 'Bag summary copied');
      window.setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      showToast(lang === 'bn' ? 'কপি করা যায়নি' : 'Copy unavailable');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print">
      <div className="flex-1 bg-black/40 backdrop-blur-[1px]" onClick={() => setIsCartOpen(false)} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={lang === 'bn' ? 'শপিং ব্যাগ' : 'Shopping bag'}
        data-testid="cart-drawer"
        className="w-full max-w-md bg-[#FAFAFC] h-full border-l border-[#F1DCE6] flex flex-col justify-between shadow-2xl animate-slide-in-right"
      >
        {/* Pink Header Strip */}
        <div className="p-5 bg-gradient-to-r from-[#E21B70] to-[#D70F64] text-white shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4 text-[#F9C823]" />
              </div>
              <div>
                <h2 className="text-sm uppercase tracking-[0.1em] font-extrabold">
                  {lang === 'bn'
                    ? `আপনার শপিং ব্যাগ (${toBengaliDigits(cartCount)})`
                    : `Your Bag (${cartCount})`}
                </h2>
                <p className="text-[11px] text-white/85">
                  {isInsideDhaka
                    ? lang === 'bn'
                      ? 'ঢাকায় ২৪–৪৮ ঘণ্টায় এক্সপ্রেস ডেলিভারি'
                      : 'Dhaka Express Dispatch · 24–48H'
                    : lang === 'bn'
                    ? 'সারাদেশে ২–৪ দিনে কুরিয়ার'
                    : 'Nationwide Courier · 2–4 Days'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsCartOpen(false)}
              aria-label="Close bag"
              className="p-2 rounded-full text-white/90 hover:bg-white/15 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 text-[11px] bg-white/15 rounded-xl px-2.5 py-2 border border-white/15">
            <button
              type="button"
              data-testid="cart-drawer-location-btn"
              onClick={openLocationPicker}
              className="flex-1 min-w-0 flex items-center gap-1.5 text-left font-semibold hover:text-[#F9C823] transition-colors cursor-pointer"
              title={lang === 'bn' ? 'ডেলিভারি ঠিকানা পরিবর্তন করুন' : 'Change delivery address'}
            >
              <MapPin className="w-3.5 h-3.5 text-[#F9C823] shrink-0" />
              <span className="truncate">
                {detectingLocation
                  ? lang === 'bn'
                    ? 'ঠিকানা অটো-সেট হচ্ছে...'
                    : 'Auto-setting address...'
                  : fullDeliveryAddress}
              </span>
            </button>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="cart-drawer-gps-btn"
                disabled={detectingLocation}
                onClick={() => void detectMyLocation(false)}
                aria-label={lang === 'bn' ? 'জিপিএস দিয়ে ঠিকানা রিফ্রেশ' : 'Refresh GPS address'}
                title={lang === 'bn' ? 'জিপিএস দিয়ে ঠিকানা অটো-সেট করুন' : 'Auto-set address via GPS'}
                className="w-6 h-6 rounded-lg bg-white/20 hover:bg-white/30 disabled:opacity-60 flex items-center justify-center transition-colors cursor-pointer"
              >
                {detectingLocation ? (
                  <Loader2 className="w-3 h-3 animate-spin text-[#F9C823]" />
                ) : (
                  <Crosshair className="w-3 h-3 text-[#F9C823]" />
                )}
              </button>
              <span className="inline-flex items-center gap-1 font-bold text-[#F9C823] shrink-0 pl-1 border-l border-white/20">
                <Truck className="w-3.5 h-3.5" />
                {baseShipping === 0
                  ? lang === 'bn'
                    ? 'ফ্রি'
                    : 'FREE'
                  : formatBdt(baseShipping, lang)}
              </span>
            </div>
          </div>

          <div className="mt-2.5">
            <p className="text-[11px] text-white/95 mb-1.5 font-medium">
              {remainingForFree === 0
                ? lang === 'bn'
                  ? `${deliveryLocation.district}-য় ফ্রি ডেলিভারি আনলক হয়েছে!`
                  : `Unlocked free delivery to ${deliveryLocation.district}!`
                : lang === 'bn'
                ? `ফ্রি ডেলিভারির জন্য আর ${formatBdt(remainingForFree, lang)} যোগ করুন।`
                : `Add ${formatBdt(remainingForFree, lang)} more for free ${deliveryLocation.district} delivery.`}
            </p>
            <div className="w-full h-1.5 rounded-full bg-white/25 overflow-hidden">
              <div
                className="h-full bg-[#F9C823] transition-all duration-300 rounded-full"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Scrollable Cart Cards List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {lastRemoved ? (
            <div className="rounded-2xl border border-[#F9C823] bg-[#FFFBEB] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-[#111827] font-medium truncate">
                {lang === 'bn'
                  ? `সরানো হয়েছে: ${lastRemoved.productNameBn || lastRemoved.productName}`
                  : `Removed: ${lastRemoved.productName}`}
              </span>
              <button
                type="button"
                onClick={handleUndoRemove}
                className="inline-flex items-center gap-1 font-bold text-[#D70F64] hover:underline shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                {lang === 'bn' ? 'ফিরিয়ে আনুন' : 'Undo'}
              </button>
            </div>
          ) : null}

          {cart.length === 0 ? (
            <div className="py-16 text-center space-y-4 rounded-3xl border border-[#F1DCE6] bg-white p-6">
              <div className="w-14 h-14 rounded-full bg-[#FFF5F9] text-[#D70F64] mx-auto flex items-center justify-center">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <p className="text-sm text-[#475569] font-medium">
                {lang === 'bn' ? 'আপনার শপিং ব্যাগ এখন খালি।' : 'Your shopping bag is empty.'}
              </p>
              <Link
                href="/shop"
                onClick={() => setIsCartOpen(false)}
                className="inline-block bg-[#D70F64] hover:bg-[#B80B54] text-white px-7 py-2.5 rounded-full text-xs uppercase tracking-wider font-bold transition-colors"
              >
                {lang === 'bn' ? 'সব পোশাক দেখুন' : 'Explore Collection'}
              </Link>
            </div>
          ) : (
            cart.map((item) => {
              const title = lang === 'bn' && item.productNameBn ? item.productNameBn : item.productName;
              return (
                <div
                  key={item.id}
                  data-testid="cart-item-card"
                  className="rounded-2xl border border-[#F1DCE6] bg-white p-3.5 shadow-2xs hover:border-[#D70F64]/45 transition-all flex gap-3.5"
                >
                  <Link
                    href={`/products/${item.productSlug}`}
                    onClick={() => setIsCartOpen(false)}
                    className="w-20 h-24 rounded-xl bg-[#FFF5F9] shrink-0 overflow-hidden border border-[#F1DCE6]"
                  >
                    <img
                      src={item.imageUrl}
                      alt={title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  </Link>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/products/${item.productSlug}`}
                          onClick={() => setIsCartOpen(false)}
                          className="text-[13px] font-bold text-[#111827] line-clamp-1 hover:text-[#D70F64]"
                        >
                          {title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleRemoveWithUndo(item)}
                          aria-label={lang === 'bn' ? `সরান: ${title}` : `Remove ${title}`}
                          className="p-1 rounded-lg text-[#64748B] hover:text-[#D70F64] hover:bg-[#FFF5F9] transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#475569]">
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-[#CBD5E1]"
                            style={{ backgroundColor: item.colorHex }}
                          />
                          {item.color}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-[#111827]">
                          {lang === 'bn' ? 'সাইজ' : 'Size'} {item.size}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[#64748B]">
                          {formatBdt(item.unitPrice, lang)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2.5">
                      <div className="inline-flex items-center rounded-xl border border-[#F1DCE6] bg-[#FFF5F9] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.variantId, item.quantity - 1)}
                          className="w-8 h-8 flex items-center justify-center hover:bg-[#FFE4EF] text-[#111827] cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center text-xs font-mono font-bold tabular-nums text-[#111827]">
                          {lang === 'bn' ? toBengaliDigits(item.quantity) : item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.variantId, item.quantity + 1)}
                          className="w-8 h-8 flex items-center justify-center hover:bg-[#FFE4EF] text-[#111827] cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="text-right font-mono tabular-nums">
                        <span className="text-sm font-extrabold text-[#D70F64]">
                          {formatBdt(item.unitPrice * item.quantity, lang)}
                        </span>
                        {item.originalPrice > item.unitPrice ? (
                          <p className="text-[10px] text-[#64748B] line-through">
                            {formatBdt(item.originalPrice * item.quantity, lang)}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}

          <CartUpsellSlider compact onNavigate={() => setIsCartOpen(false)} />
        </div>

        {/* Bottom Summary & Modern Actions */}
        {cart.length > 0 ? (
          <div className="p-4 border-t border-[#F1DCE6] bg-white space-y-3 shrink-0 shadow-[0_-6px_20px_rgba(17,24,39,0.05)]">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Tag className="w-3.5 h-3.5 text-[#D70F64] shrink-0" />
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder={lang === 'bn' ? 'কুপন কোড (STYLE15)' : 'Voucher code (STYLE15)'}
                  className="flex-1 rounded-full border border-[#F1DCE6] bg-[#FFF5F9] px-3 py-1.5 text-xs font-mono uppercase outline-none focus:border-[#D70F64]"
                />
                <button
                  type="button"
                  onClick={() => void applyDrawerPromo(promoCode)}
                  className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                >
                  {lang === 'bn' ? 'ব্যবহার' : 'Apply'}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <div className="flex items-center gap-1.5">
                  <span className="text-[#475569] font-semibold">
                    {lang === 'bn' ? 'প্রোমো:' : 'Codes:'}
                  </span>
                  {['STYLE15', 'DHAKAFREE'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => void applyDrawerPromo(c)}
                      className="px-2 py-0.5 rounded-full bg-[#FFF5F9] border border-[#F1DCE6] font-mono font-bold text-[#D70F64] hover:border-[#D70F64] cursor-pointer"
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex items-center gap-1 text-[#475569] hover:text-[#D70F64] font-semibold cursor-pointer"
                >
                  {copiedSummary ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  {lang === 'bn' ? 'তালিকা কপি' : 'Copy Bag'}
                </button>
              </div>
            </div>

            <div className="space-y-1 text-xs pt-2 border-t border-[#F1DCE6]">
              <div className="flex items-center justify-between text-[#475569]">
                <span>{lang === 'bn' ? 'সাবটোটাল' : 'Subtotal'}</span>
                <span className="font-mono font-semibold text-[#111827] tabular-nums">
                  {formatBdt(cartSubtotal, lang)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#475569]">
                <span>
                  {lang === 'bn'
                    ? `ডেলিভারি (${deliveryLocation.district})`
                    : `Delivery (${deliveryLocation.district})`}
                </span>
                <span className="font-mono font-semibold text-[#111827] tabular-nums">
                  {baseShipping === 0
                    ? lang === 'bn'
                      ? 'ফ্রি'
                      : 'FREE'
                    : formatBdt(baseShipping, lang)}
                </span>
              </div>
              {appliedDiscount && appliedDiscount.discountBdt > 0 ? (
                <div className="flex items-center justify-between text-[#D70F64] font-semibold">
                  <span>
                    {lang === 'bn'
                      ? `ছাড় (${appliedDiscount.code})`
                      : `Voucher (${appliedDiscount.code})`}
                  </span>
                  <span className="font-mono tabular-nums">
                    -{formatBdt(appliedDiscount.discountBdt, lang)}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between text-sm font-bold pt-1 text-[#111827]">
                <span>{lang === 'bn' ? 'সর্বমোট' : 'Estimated Total'}</span>
                <span className="font-mono text-base text-[#D70F64] tabular-nums">
                  {formatBdt(estimatedTotal, lang)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-12 gap-2 pt-1">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="col-span-2 flex items-center justify-center rounded-full border border-emerald-600 text-emerald-700 hover:bg-emerald-50 py-3 transition-colors"
                title={lang === 'bn' ? 'হোয়াটসঅ্যাপে অর্ডার' : 'Quick Order via WhatsApp'}
                aria-label="Order via WhatsApp"
              >
                <MessageCircle className="w-4 h-4" />
              </a>
              <Link
                href="/cart"
                onClick={() => setIsCartOpen(false)}
                className="col-span-4 text-center py-3 rounded-full border border-[#D70F64] text-[#D70F64] text-xs uppercase tracking-wider font-bold hover:bg-[#FFF5F9] transition-colors"
              >
                {lang === 'bn' ? 'ব্যাগ দেখুন' : 'Full Bag'}
              </Link>
              <Link
                href={checkoutHref}
                onClick={() => setIsCartOpen(false)}
                className="col-span-6 text-center py-3 rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white text-xs uppercase tracking-wider font-bold transition-colors shadow-xs"
              >
                {lang === 'bn' ? 'অর্ডার করুন' : 'Checkout'}
              </Link>
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
