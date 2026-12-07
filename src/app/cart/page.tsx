'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { formatBdt } from '@/lib/bangladesh';

export default function CartPage() {
  const {
    lang,
    cart,
    cartSubtotal,
    updateCartQty,
    removeFromCart,
    showToast,
  } = useStore();

  const [couponInput, setCouponInput] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [appliedCoupon, setAppliedCoupon] = useState('');

  const deliveryEstimate = cartSubtotal >= 3000 || cartSubtotal === 0 ? 0 : 70;
  const estimatedTotal = Math.max(0, cartSubtotal - couponDiscount + deliveryEstimate);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: couponInput.trim(),
          district: 'Dhaka',
          items: cart.map((c) => ({
            productId: c.productId,
            variantId: c.variantId,
            quantity: c.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Coupon invalid');
        setCouponDiscount(0);
        setAppliedCoupon('');
      } else {
        setCouponDiscount(data.discountBdt || 0);
        setAppliedCoupon(data.code || couponInput.trim().toUpperCase());
        showToast(`Coupon ${data.code} applied`);
      }
    } catch {
      showToast('Failed to verify coupon');
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-10 sm:py-14">
      <div className="border-b border-[#F1DCE6] pb-6 mb-8 flex items-end justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#6B7280] mb-1">
            <Link href="/" className="hover:text-[#D70F64]">Home</Link> / Shopping Bag
          </p>
          <h1 className="font-editorial text-4xl font-bold text-[#111827]">Your Shopping Bag</h1>
        </div>
        <Link href="/shop" className="text-xs font-bold uppercase tracking-wider text-[#D70F64] hover:underline">
          Continue Shopping
        </Link>
      </div>

      {cart.length === 0 ? (
        <div className="rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] py-20 text-center space-y-4 px-4">
          <div className="w-16 h-16 rounded-full bg-[#FFE4EF] text-[#D70F64] mx-auto flex items-center justify-center">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h2 className="font-editorial text-2xl font-bold text-[#111827]">Your bag is currently empty</h2>
          <p className="text-sm text-[#6B7280]">Discover tailored shirts, linen dresses, Panjabis, and kids wear.</p>
          <Link
            href="/shop"
            className="inline-block rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-7 py-3 text-xs uppercase tracking-wider font-bold transition-colors"
          >
            Browse All Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8 divide-y divide-[#F1DCE6] rounded-3xl border border-[#F1DCE6] bg-white px-5 sm:px-6">
            {cart.map((item) => (
              <div key={item.id} className="py-5 flex gap-5">
                <Link href={`/products/${item.productSlug}`} className="w-24 h-32 rounded-2xl overflow-hidden bg-[#FFF5F9] shrink-0">
                  <img src={item.imageUrl} alt={item.productName} className="w-full h-full object-cover" />
                </Link>
                <div className="flex-1 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <Link href={`/products/${item.productSlug}`} className="text-base font-semibold text-[#111827] hover:text-[#D70F64] transition-colors">
                        {item.productName}
                      </Link>
                      <p className="text-xs text-[#6B7280] mt-1">
                        Color: {item.color} · Size: {item.size} · SKU: <span className="font-mono">{item.sku}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.variantId)}
                      className="text-xs text-[#6B7280] hover:text-[#D70F64] inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-3">
                    <div className="inline-flex items-center rounded-full border border-[#F1DCE6] overflow-hidden bg-[#FFF5F9]">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.variantId, item.quantity - 1)}
                        className="px-3 py-1.5 hover:bg-[#FFE4EF] text-[#111827]"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-4 text-xs font-mono font-semibold tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.variantId, item.quantity + 1)}
                        className="px-3 py-1.5 hover:bg-[#FFE4EF] text-[#111827]"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <span className="font-mono text-base font-bold text-[#D70F64] tabular-nums">
                      {formatBdt(item.unitPrice * item.quantity, lang)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] p-6 space-y-5 h-fit">
            <h2 className="text-xs uppercase tracking-[0.14em] font-bold text-[#111827] border-b border-[#F1DCE6] pb-3">
              Order Summary
            </h2>

            <form onSubmit={handleApplyCoupon} className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Promo code (e.g. STYLE15)"
                className="flex-1 rounded-full border border-[#F1DCE6] bg-white px-4 py-2 text-xs uppercase font-mono outline-none focus:border-[#D70F64]"
              />
              <button
                type="submit"
                className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-5 py-2 text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Apply
              </button>
            </form>

            <div className="space-y-2.5 text-sm border-t border-[#F1DCE6] pt-4">
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Subtotal</span>
                <span className="font-mono tabular-nums">{formatBdt(cartSubtotal, lang)}</span>
              </div>
              {couponDiscount > 0 ? (
                <div className="flex justify-between text-[#15803D] font-medium">
                  <span>Discount ({appliedCoupon})</span>
                  <span className="font-mono tabular-nums">-{formatBdt(couponDiscount, lang)}</span>
                </div>
              ) : null}
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Est. Dhaka Delivery</span>
                <span className="font-mono tabular-nums">
                  {deliveryEstimate === 0 ? 'FREE' : formatBdt(deliveryEstimate, lang)}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#F1DCE6] text-base font-bold text-[#111827]">
                <span>Estimated Total</span>
                <span className="font-mono text-[#D70F64] tabular-nums">{formatBdt(estimatedTotal, lang)}</span>
              </div>
            </div>

            <Link
              href={appliedCoupon ? `/checkout?coupon=${encodeURIComponent(appliedCoupon)}` : '/checkout'}
              className="w-full rounded-full inline-flex items-center justify-center gap-2 bg-[#D70F64] text-white py-3.5 text-xs uppercase tracking-[0.14em] font-bold hover:bg-[#B80B54] transition-colors shadow-sm"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
