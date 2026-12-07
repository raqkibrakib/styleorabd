'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { MapPin, Minus, Plus, ShoppingBag, Tag, Trash2, Truck, X } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { formatBdt } from '@/lib/bangladesh';

export function CartDrawer() {
  const {
    lang,
    deliveryLocation,
    cart,
    cartCount,
    cartSubtotal,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
    showToast,
  } = useStore();

  const [promoCode, setPromoCode] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<{ code: string; discountBdt: number } | null>(
    null
  );

  if (!isCartOpen) return null;

  const isInsideDhaka = deliveryLocation.district.toLowerCase() === 'dhaka';
  const freeThreshold = isInsideDhaka ? 3000 : 4500;
  const baseShipping = cartSubtotal >= freeThreshold ? 0 : isInsideDhaka ? 70 : 130;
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
        showToast(data.error || 'Voucher not applicable yet.');
        setAppliedDiscount(null);
      } else {
        setPromoCode(data.code);
        setAppliedDiscount({ code: data.code, discountBdt: data.discountBdt || 0 });
        showToast(`Voucher ${data.code} ready!`);
      }
    } catch {
      showToast('Could not validate voucher.');
    }
  };

  const estimatedTotal = Math.max(
    0,
    cartSubtotal - (appliedDiscount?.discountBdt || 0) + baseShipping
  );
  const checkoutHref = appliedDiscount
    ? `/checkout?coupon=${encodeURIComponent(appliedDiscount.code)}`
    : '/checkout';

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print">
      <div className="flex-1 bg-black/35 backdrop-blur-[1px]" onClick={() => setIsCartOpen(false)} />
      <aside className="w-full max-w-md bg-white h-full border-l border-[#F1DCE6] flex flex-col justify-between shadow-2xl">
        <div className="p-5 border-b border-[#F1DCE6] bg-[#D70F64] text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#F9C823]" />
              <h2 className="text-sm uppercase tracking-[0.12em] font-bold">
                {lang === 'bn' ? `আপনার ব্যাগ (${cartCount})` : `Your Bag (${cartCount})`}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setIsCartOpen(false)}
              aria-label="Close bag"
              className="p-1.5 rounded-full text-white/90 hover:bg-white/15 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[11px] bg-white/15 rounded-xl px-3 py-1.5">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <MapPin className="w-3.5 h-3.5 text-[#F9C823]" />
              {deliveryLocation.area}, {deliveryLocation.district}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-[#F9C823]">
              <Truck className="w-3.5 h-3.5" />
              {isInsideDhaka ? (lang === 'bn' ? '২৪–৪৮ ঘণ্টা' : 'ETA 24–48H') : lang === 'bn' ? '২–৪ দিন' : '2–4 Days'}
            </span>
          </div>

          <div className="mt-3">
            <p className="text-xs text-white/95 mb-1.5 font-medium">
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

        <div className="flex-1 overflow-y-auto p-5 divide-y divide-[#F1DCE6]">
          {cart.length === 0 ? (
            <div className="py-20 text-center space-y-4">
              <ShoppingBag className="w-10 h-10 mx-auto text-[#D70F64]" />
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
            cart.map((item) => (
              <div key={item.id} className="py-4 flex gap-4">
                <Link
                  href={`/products/${item.productSlug}`}
                  onClick={() => setIsCartOpen(false)}
                  className="w-20 h-24 rounded-xl bg-[#FFF5F9] shrink-0 overflow-hidden border border-[#F1DCE6]"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.productName}
                    className="w-full h-full object-cover"
                  />
                </Link>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/products/${item.productSlug}`}
                        onClick={() => setIsCartOpen(false)}
                        className="text-sm font-bold text-[#111827] line-clamp-1 hover:text-[#D70F64]"
                      >
                        {lang === 'bn' && item.productNameBn ? item.productNameBn : item.productName}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.variantId)}
                        aria-label="Remove item"
                        className="text-[#475569] hover:text-[#D70F64] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-[#475569] mt-0.5">
                      {item.color} · {lang === 'bn' ? 'সাইজ' : 'Size'} {item.size}
                    </p>
                    <p className="text-[11px] font-mono text-[#64748B] mt-0.5">SKU: {item.sku}</p>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <div className="inline-flex items-center rounded-full border border-[#F1DCE6] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.variantId, item.quantity - 1)}
                        className="px-2.5 py-1 hover:bg-[#FFF5F9] cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-3 text-xs font-mono font-bold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.variantId, item.quantity + 1)}
                        className="px-2.5 py-1 hover:bg-[#FFF5F9] cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <span className="text-sm font-mono font-bold tabular-nums text-[#111827]">
                      {formatBdt(item.unitPrice * item.quantity, lang)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 ? (
          <div className="p-5 border-t border-[#F1DCE6] bg-[#FFF5F9] space-y-3">
            {/* Foodora-style Quick Voucher Row */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Tag className="w-3.5 h-3.5 text-[#D70F64] shrink-0" />
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder={lang === 'bn' ? 'কুপন কোড (STYLE15)' : 'Voucher code (STYLE15)'}
                  className="flex-1 rounded-full border border-[#F1DCE6] bg-white px-3 py-1.5 text-xs font-mono uppercase outline-none focus:border-[#D70F64]"
                />
                <button
                  type="button"
                  onClick={() => void applyDrawerPromo(promoCode)}
                  className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                >
                  {lang === 'bn' ? 'ব্যবহার' : 'Apply'}
                </button>
              </div>
              <div className="flex items-center gap-1.5 text-[10px]">
                <span className="text-[#475569] font-semibold">
                  {lang === 'bn' ? 'চেষ্টা করুন:' : 'Try:'}
                </span>
                {['STYLE15', 'DHAKAFREE'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => void applyDrawerPromo(c)}
                    className="px-2 py-0.5 rounded-full bg-white border border-[#F1DCE6] font-mono font-bold text-[#D70F64] hover:border-[#D70F64] cursor-pointer"
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1 text-xs pt-1 border-t border-[#F1DCE6]">
              <div className="flex items-center justify-between text-[#475569]">
                <span>{lang === 'bn' ? 'সাবটোটাল' : 'Subtotal'}</span>
                <span className="font-mono font-semibold text-[#111827]">
                  {formatBdt(cartSubtotal, lang)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#475569]">
                <span>
                  {lang === 'bn' ? `ডেলিভারি (${deliveryLocation.district})` : `Delivery (${deliveryLocation.district})`}
                </span>
                <span className="font-mono font-semibold text-[#111827]">
                  {baseShipping === 0 ? (lang === 'bn' ? 'ফ্রি' : 'FREE') : formatBdt(baseShipping, lang)}
                </span>
              </div>
              {appliedDiscount && appliedDiscount.discountBdt > 0 ? (
                <div className="flex items-center justify-between text-[#D70F64] font-semibold">
                  <span>{lang === 'bn' ? `ছাড় (${appliedDiscount.code})` : `Voucher (${appliedDiscount.code})`}</span>
                  <span className="font-mono">-{formatBdt(appliedDiscount.discountBdt, lang)}</span>
                </div>
              ) : null}
              <div className="flex items-center justify-between text-sm font-bold pt-1 text-[#111827]">
                <span>{lang === 'bn' ? 'সর্বমোট' : 'Estimated Total'}</span>
                <span className="font-mono text-base">{formatBdt(estimatedTotal, lang)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <Link
                href="/cart"
                onClick={() => setIsCartOpen(false)}
                className="text-center py-3 rounded-full border border-[#D70F64] text-[#D70F64] text-xs uppercase tracking-wider font-bold hover:bg-white transition-colors"
              >
                {lang === 'bn' ? 'ব্যাগ দেখুন' : 'View Bag'}
              </Link>
              <Link
                href={checkoutHref}
                onClick={() => setIsCartOpen(false)}
                className="text-center py-3 rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white text-xs uppercase tracking-wider font-bold transition-colors"
              >
                {lang === 'bn' ? 'অর্ডার করুন' : 'Review Order'}
              </Link>
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
