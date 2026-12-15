'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Copy,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { CartUpsellSlider } from '@/components/CartUpsellSlider';
import {
  buildWhatsAppCartMessage,
  formatBdt,
  getCardBorderTheme,
  toBengaliDigits,
} from '@/lib/bangladesh';

export default function CartPage() {
  const {
    lang,
    settings,
    deliveryLocation,
    cart,
    cartCount,
    cartSubtotal,
    updateCartQty,
    removeFromCart,
    showToast,
  } = useStore();

  const [couponInput, setCouponInput] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [copiedBag, setCopiedBag] = useState(false);

  const isInsideDhaka = deliveryLocation.district.toLowerCase() === 'dhaka';
  const freeThreshold = isInsideDhaka ? 3000 : 4500;
  const deliveryEstimate =
    cartSubtotal >= freeThreshold || cartSubtotal === 0 ? 0 : isInsideDhaka ? 70 : 130;
  const remainingForFree = Math.max(0, freeThreshold - cartSubtotal);
  const progressPct = Math.min(100, Math.round((cartSubtotal / freeThreshold) * 100));
  const estimatedTotal = Math.max(0, cartSubtotal - couponDiscount + deliveryEstimate);

  const applyCouponCode = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: clean,
          district: deliveryLocation.district,
          items: cart.map((c) => ({
            productId: c.productId,
            variantId: c.variantId,
            quantity: c.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || (lang === 'bn' ? 'কুপন কোডটি সঠিক নয়' : 'Coupon invalid'));
        setCouponDiscount(0);
        setAppliedCoupon('');
      } else {
        setCouponInput(data.code || clean);
        setCouponDiscount(data.discountBdt || 0);
        setAppliedCoupon(data.code || clean);
        showToast(
          lang === 'bn' ? `কুপন ${data.code} প্রয়োগ হয়েছে` : `Coupon ${data.code} applied`
        );
      }
    } catch {
      showToast(lang === 'bn' ? 'কুপন যাচাই করা যায়নি' : 'Failed to verify coupon');
    }
  };

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    await applyCouponCode(couponInput);
  };

  const whatsappText = buildWhatsAppCartMessage({
    lang,
    brandName: settings?.brandName || 'STYLEORA',
    items: cart,
    subtotal: cartSubtotal,
    deliveryCharge: deliveryEstimate,
    area: deliveryLocation.area,
    district: deliveryLocation.district,
  });
  const whatsappUrl = `https://wa.me/${(settings?.whatsappNumber || '8801700000000').replace(/[^\d]/g, '')}?text=${encodeURIComponent(whatsappText)}`;

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-10 sm:py-14">
      <div className="border-b border-[#F1DCE6] pb-6 mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#6B7280] mb-1">
            <Link href="/" className="hover:text-[#D70F64]">
              {lang === 'bn' ? 'হোম' : 'Home'}
            </Link>{' '}
            / {lang === 'bn' ? 'শপিং ব্যাগ' : 'Shopping Bag'}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#111827]">
            {lang === 'bn'
              ? `আপনার শপিং ব্যাগ (${toBengaliDigits(cartCount)})`
              : `Your Shopping Bag (${cartCount})`}
          </h1>
        </div>
        <Link
          href="/shop"
          className="text-xs font-bold uppercase tracking-wider text-[#D70F64] hover:underline"
        >
          {lang === 'bn' ? 'আরও শপিং করুন →' : 'Continue Shopping →'}
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-4">
          {cart.length === 0 ? (
            <div className="space-y-6">
              <div className="rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] py-16 text-center space-y-4 px-4">
                <div className="w-16 h-16 rounded-full bg-[#FFE4EF] text-[#D70F64] mx-auto flex items-center justify-center">
                  <ShoppingBag className="w-8 h-8" />
                </div>
                <h2 className="font-editorial text-2xl font-bold text-[#111827]">
                  {lang === 'bn' ? 'আপনার ব্যাগটি বর্তমানে খালি' : 'Your bag is currently empty'}
                </h2>
                <p className="text-sm text-[#6B7280]">
                  {lang === 'bn'
                    ? 'নিচের স্লাইডার থেকে ১-ক্লিকে পোশাক যোগ করুন অথবা সব কালেকশন দেখুন।'
                    : 'Add styles in one click from the slider below or browse all products.'}
                </p>
                <Link
                  href="/shop"
                  className="inline-block rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-7 py-3 text-xs uppercase tracking-wider font-bold transition-colors"
                >
                  {lang === 'bn' ? 'সব পোশাক দেখুন' : 'Browse All Products'}
                </Link>
              </div>
              <CartUpsellSlider />
            </div>
          ) : (
            <>
            {/* Free Shipping Progress Card */}
            <div className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs">
                <div className="w-9 h-9 rounded-xl bg-white border border-[#F1DCE6] flex items-center justify-center text-[#D70F64] shrink-0">
                  <Truck className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-bold text-[#111827]">
                    {remainingForFree === 0
                      ? lang === 'bn'
                        ? `${deliveryLocation.district}-য় ফ্রি ডেলিভারি আনলক হয়েছে!`
                        : `Unlocked FREE delivery to ${deliveryLocation.district}!`
                      : lang === 'bn'
                      ? `ফ্রি ডেলিভারির জন্য আর ${formatBdt(remainingForFree, lang)} যোগ করুন`
                      : `Add ${formatBdt(remainingForFree, lang)} more for free delivery`}
                  </p>
                  <p className="text-[#475569] inline-flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 text-[#D70F64]" />
                    {deliveryLocation.area}, {deliveryLocation.district}
                  </p>
                </div>
              </div>
              <div className="w-full sm:w-44 h-2 rounded-full bg-white overflow-hidden border border-[#F1DCE6]">
                <div
                  className="h-full bg-[#D70F64] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Individual User-Friendly Cart Cards */}
            <div className="space-y-3.5">
              {cart.map((item) => {
                const title =
                  lang === 'bn' && item.productNameBn ? item.productNameBn : item.productName;
                const theme = getCardBorderTheme(item.productId);
                return (
                  <div
                    key={item.id}
                    data-testid="cart-page-card"
                    className={`rounded-[20px] p-[2px] ${theme.frameGradient} shadow-xs`}
                  >
                    <div className="rounded-[18px] bg-white p-4 sm:p-5 flex gap-4 sm:gap-5">
                      <Link
                        href={`/products/${item.productSlug}`}
                        className="w-24 h-28 sm:w-28 sm:h-32 rounded-xl overflow-hidden bg-[#FFF5F9] border border-[#F1DCE6] shrink-0"
                      >
                        <img
                          src={item.imageUrl}
                          alt={title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      </Link>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <Link
                              href={`/products/${item.productSlug}`}
                              className="text-base font-bold text-[#111827] hover:text-[#D70F64] transition-colors line-clamp-1"
                            >
                              {title}
                            </Link>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] mt-1">
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className="w-3 h-3 rounded-full border border-[#CBD5E1]"
                                  style={{ backgroundColor: item.colorHex }}
                                />
                                {item.color}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono font-semibold text-[#111827]">
                                {lang === 'bn' ? 'সাইজ' : 'Size'} {item.size}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">
                                {formatBdt(item.unitPrice, lang)} / {lang === 'bn' ? 'পিস' : 'pc'}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.variantId)}
                            className="text-xs text-[#6B7280] hover:text-[#D70F64] inline-flex items-center gap-1 px-2.5 py-1 rounded-full hover:bg-[#FFF5F9] cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> {lang === 'bn' ? 'সরান' : 'Remove'}
                          </button>
                        </div>

                        <div className="flex items-center justify-between pt-3">
                          <div className="inline-flex items-center rounded-xl border border-[#F1DCE6] overflow-hidden bg-[#FFF5F9]">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.variantId, item.quantity - 1)}
                              aria-label="Decrease quantity"
                              className="w-9 h-9 flex items-center justify-center hover:bg-[#FFE4EF] text-[#111827] cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-4 text-xs font-mono font-bold tabular-nums">
                              {lang === 'bn' ? toBengaliDigits(item.quantity) : item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.variantId, item.quantity + 1)}
                              aria-label="Increase quantity"
                              className="w-9 h-9 flex items-center justify-center hover:bg-[#FFE4EF] text-[#111827] cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="text-right font-mono tabular-nums">
                            <span className="text-base font-extrabold text-[#D70F64]">
                              {formatBdt(item.unitPrice * item.quantity, lang)}
                            </span>
                            {item.originalPrice > item.unitPrice ? (
                              <p className="text-xs text-[#64748B] line-through">
                                {formatBdt(item.originalPrice * item.quantity, lang)}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <CartUpsellSlider />
            </>
          )}
        </div>

          <aside className="lg:col-span-4 rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] p-6 space-y-5 h-fit sticky top-24">
            <h2 className="text-xs uppercase tracking-[0.14em] font-extrabold text-[#D70F64] border-b border-[#F1DCE6] pb-3">
              {lang === 'bn' ? 'অর্ডার সামারি' : 'Order Summary'}
            </h2>

            <div className="space-y-2">
              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder={lang === 'bn' ? 'প্রোমো কোড (STYLE15)' : 'Promo code (STYLE15)'}
                  className="flex-1 rounded-full border border-[#F1DCE6] bg-white px-4 py-2 text-xs uppercase font-mono outline-none focus:border-[#D70F64]"
                />
                <button
                  type="submit"
                  className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-5 py-2 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'প্রয়োগ' : 'Apply'}
                </button>
              </form>
              <div className="flex items-center gap-1.5 text-[11px]">
                <span className="text-[#475569]">{lang === 'bn' ? 'কুপন:' : 'Try:'}</span>
                {['STYLE15', 'DHAKAFREE'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => void applyCouponCode(c)}
                    className="px-2.5 py-0.5 rounded-full bg-white border border-[#F1DCE6] font-mono font-bold text-[#D70F64] hover:border-[#D70F64] cursor-pointer"
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 text-sm border-t border-[#F1DCE6] pt-4">
              <div className="flex justify-between">
                <span className="text-[#6B7280]">{lang === 'bn' ? 'সাবটোটাল' : 'Subtotal'}</span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatBdt(cartSubtotal, lang)}
                </span>
              </div>
              {couponDiscount > 0 ? (
                <div className="flex justify-between text-[#15803D] font-medium">
                  <span>
                    {lang === 'bn' ? `ডিসকাউন্ট (${appliedCoupon})` : `Discount (${appliedCoupon})`}
                  </span>
                  <span className="font-mono tabular-nums">-{formatBdt(couponDiscount, lang)}</span>
                </div>
              ) : null}
              <div className="flex justify-between">
                <span className="text-[#6B7280]">
                  {lang === 'bn'
                    ? `ডেলিভারি (${deliveryLocation.district})`
                    : `Delivery (${deliveryLocation.district})`}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {deliveryEstimate === 0
                    ? lang === 'bn'
                      ? 'ফ্রি'
                      : 'FREE'
                    : formatBdt(deliveryEstimate, lang)}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#F1DCE6] text-base font-bold text-[#111827]">
                <span>{lang === 'bn' ? 'মোট সম্ভাব্য বিল' : 'Estimated Total'}</span>
                <span className="font-mono text-[#D70F64] tabular-nums">
                  {formatBdt(estimatedTotal, lang)}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              {cart.length > 0 ? (
                <Link
                  href={
                    appliedCoupon ? `/checkout?coupon=${encodeURIComponent(appliedCoupon)}` : '/checkout'
                  }
                  className="w-full rounded-full inline-flex items-center justify-center gap-2 bg-[#D70F64] text-white py-3.5 text-xs uppercase tracking-[0.14em] font-bold hover:bg-[#B80B54] transition-colors shadow-sm"
                >
                  <span>{lang === 'bn' ? 'চেকআউট করুন' : 'Proceed to Checkout'}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <Link
                  href="/shop"
                  className="w-full rounded-full inline-flex items-center justify-center gap-2 bg-[#111827] text-white py-3.5 text-xs uppercase tracking-[0.14em] font-bold hover:bg-[#D70F64] transition-colors shadow-sm"
                >
                  <span>{lang === 'bn' ? 'পোশাক বাছাই করুন' : 'Shop Products'}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}

              <div className="grid grid-cols-2 gap-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-emerald-600 bg-white text-emerald-700 hover:bg-emerald-50 py-2.5 px-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'হোয়াটসঅ্যাপ' : 'WhatsApp'}
                </a>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(whatsappText);
                      setCopiedBag(true);
                      showToast(lang === 'bn' ? 'ব্যাগের তালিকা কপি হয়েছে' : 'Bag list copied');
                      window.setTimeout(() => setCopiedBag(false), 1800);
                    } catch {
                      showToast(lang === 'bn' ? 'কপি করা যায়নি' : 'Copy unavailable');
                    }
                  }}
                  className="rounded-full border border-[#F1DCE6] bg-white text-[#111827] hover:border-[#D70F64] py-2.5 px-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copiedBag ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {lang === 'bn' ? 'তালিকা কপি' : 'Copy Bag'}
                </button>
              </div>
            </div>
          </aside>
        </div>
    </div>
  );
}
