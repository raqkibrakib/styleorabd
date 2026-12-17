'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, Copy, Crosshair, ExternalLink, Loader2, Lock, MapPin, ShieldCheck, Smartphone, Truck } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { FreeBangladeshMap } from '@/components/FreeBangladeshMap';
import { authFetch } from '@/lib/auth-client';
import {
  BANGLADESH_DISTRICTS,
  DHAKA_AREAS,
  formatBdt,
  validateBangladeshPhone,
} from '@/lib/bangladesh';
import type { Address, PaymentMethod } from '@/types/fashion';

function CheckoutInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    lang,
    user,
    deliveryLocation,
    detectingLocation,
    gpsStatus,
    wifiSyncWaiting,
    startWifiSyncSession,
    getWifiSyncUrl,
    copyWifiSyncUrl,
    detectMyLocation,
    openLocationPicker,
    cart,
    cartSubtotal,
    shippingZones,
    paymentGateways,
    clearCart,
    showToast,
  } = useStore();
  const [inIframe, setInIframe] = useState(false);

  useEffect(() => {
    setInIframe(typeof window !== 'undefined' && window.self !== window.top);
  }, []);

  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [district, setDistrict] = useState(deliveryLocation.district || 'Dhaka');
  const [area, setArea] = useState(deliveryLocation.area || 'Banani');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [couponInput, setCouponInput] = useState(searchParams.get('coupon') || '');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountBdt: number;
    freeShipping: boolean;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setDistrict(deliveryLocation.district || 'Dhaka');
    setArea(deliveryLocation.area || 'Banani');
    if (deliveryLocation.detectedAddress) {
      setDeliveryAddress((prev) => prev || deliveryLocation.detectedAddress || '');
    }
  }, [deliveryLocation.district, deliveryLocation.area, deliveryLocation.detectedAddress]);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.fullName);
      setCustomerPhone((prev) => prev || user.phone);
      setCustomerEmail((prev) => prev || user.email);
      authFetch('/api/account')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.addresses?.length) {
            setSavedAddresses(data.addresses);
            const def = data.addresses.find((a: Address) => a.isDefault) || data.addresses[0];
            if (def && !deliveryAddress) {
              setCustomerName(def.recipientName);
              setCustomerPhone(def.phone);
              setDistrict(def.district);
              setArea(def.area);
              setDeliveryAddress(def.addressLine);
            }
          }
        })
        .catch(() => {});
    }
  }, [user, deliveryAddress]);

  const activeZone = useMemo(() => {
    const clean = district.trim().toLowerCase();
    return (
      shippingZones.find((z) => z.districts.some((d) => d.toLowerCase() === clean)) ||
      shippingZones.find((z) => z.zoneType === (clean === 'dhaka' ? 'inside_dhaka' : 'outside_dhaka')) ||
      shippingZones[0]
    );
  }, [district, shippingZones]);

  const baseShippingBdt = useMemo(() => {
    if (!activeZone) return district === 'Dhaka' ? 70 : 130;
    if (activeZone.freeShippingMinBdt > 0 && cartSubtotal >= activeZone.freeShippingMinBdt) {
      return 0;
    }
    return activeZone.chargeBdt;
  }, [activeZone, cartSubtotal, district]);

  const finalShippingBdt = appliedCoupon?.freeShipping ? 0 : baseShippingBdt;
  const discountBdt = appliedCoupon?.discountBdt || 0;
  const totalBdt = Math.max(0, cartSubtotal - discountBdt + finalShippingBdt);

  const handleApplyCoupon = async () => {
    setErrorMsg('');
    if (!couponInput.trim()) return;
    const res = await fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: couponInput.trim(),
        district,
        customerEmail,
        items: cart.map((c) => ({
          productId: c.productId,
          variantId: c.variantId,
          quantity: c.quantity,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAppliedCoupon(null);
      setErrorMsg(data.error || 'Coupon could not be applied.');
    } else {
      setAppliedCoupon({
        code: data.code,
        discountBdt: data.discountBdt || 0,
        freeShipping: data.deliveryChargeBdt === 0 && baseShippingBdt > 0,
      });
      showToast(`Applied ${data.code}`);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (cart.length === 0) {
      setErrorMsg('Your shopping bag is empty.');
      return;
    }

    const phoneCheck = validateBangladeshPhone(customerPhone);
    if (!phoneCheck.valid) {
      setErrorMsg(phoneCheck.error || 'Invalid Bangladesh phone number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authFetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          district,
          area,
          deliveryAddress,
          deliveryInstructions,
          paymentMethod,
          couponCode: appliedCoupon?.code || '',
          items: cart.map((c) => ({
            productId: c.productId,
            variantId: c.variantId,
            quantity: c.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Checkout failed. Please review your details.');
        setSubmitting(false);
        return;
      }

      clearCart();
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
        return;
      }

      showToast(`Order ${data.order.orderNumber} placed!`);
      router.push(
        `/track-order?order=${encodeURIComponent(data.order.orderNumber)}&token=${encodeURIComponent(
          data.order.trackingToken
        )}&placed=1`
      );
    } catch {
      setErrorMsg('Network error placing order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <h1 className="font-editorial text-4xl text-[#111827]">
          {lang === 'bn' ? 'চেকআউট' : 'Checkout'}
        </h1>
        <p className="text-sm text-[#475569]">
          {lang === 'bn' ? 'আপনার শপিং ব্যাগটি বর্তমানে খালি।' : 'Your shopping bag is currently empty.'}
        </p>
        <Link
          href="/shop"
          className="inline-block rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-7 py-3 text-xs font-bold uppercase tracking-wider"
        >
          {lang === 'bn' ? 'শপিংয়ে ফিরে যান' : 'Return to Shop'}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-10 sm:py-14">
      <div className="rounded-3xl bg-[#FFF5F9] border border-[#F1DCE6] p-6 sm:p-8 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#D70F64] mb-1">
            {lang === 'bn' ? 'দ্রুত সারাদেশে চেকআউট' : 'Express Nationwide Checkout'}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#111827]">
            {lang === 'bn' ? 'ডেলিভারি ঠিকানা ও পেমেন্ট' : 'Shipping & Payment'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#475569]">
          <span className="inline-flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-[#F1DCE6]">
            <Truck className="w-3.5 h-3.5 text-[#D70F64]" />
            {lang === 'bn'
              ? district === 'Dhaka'
                ? '২৪–৪৮ ঘণ্টায় ঢাকা ডেলিভারি'
                : '২–৪ দিনে সারাদেশে ডেলিভারি'
              : district === 'Dhaka'
              ? '24–48H Dhaka Express'
              : '2–4 Days Nationwide'}
          </span>
          <span className="inline-flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-[#F1DCE6]">
            <Lock className="w-3.5 h-3.5 text-[#D70F64]" />{' '}
            {lang === 'bn' ? 'সুরক্ষিত টাকা (BDT) চেকআউট' : 'Server-verified BDT'}
          </span>
        </div>
      </div>

      {errorMsg ? (
        <div className="mb-6 rounded-2xl border border-[#D70F64] bg-[#FFF5F9] px-4 py-3 text-xs font-semibold text-[#D70F64] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-8">
          {savedAddresses.length > 0 ? (
            <div className="rounded-2xl border border-[#F1DCE6] bg-[#FFF5F9] p-4 space-y-2">
              <p className="text-xs uppercase tracking-wider font-bold text-[#D70F64]">
                {lang === 'bn' ? 'সংরক্ষিত ঠিকানা' : 'Saved Addresses'}
              </p>
              <div className="flex flex-wrap gap-2">
                {savedAddresses.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setCustomerName(a.recipientName);
                      setCustomerPhone(a.phone);
                      setDistrict(a.district);
                      setArea(a.area);
                      setDeliveryAddress(a.addressLine);
                    }}
                    className="rounded-full border border-[#F1DCE6] bg-white px-3.5 py-2 text-xs hover:border-[#D70F64] text-left cursor-pointer"
                  >
                    <strong>{a.label}</strong> — {a.area}, {a.district}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1DCE6] pb-2">
              <h2 className="text-xs uppercase tracking-[0.14em] font-extrabold text-[#D70F64] flex items-center gap-2">
                <MapPin className="w-4 h-4" />{' '}
                {lang === 'bn'
                  ? '১. ক্রেতার নাম ও ডেলিভারি ঠিকানা (বাংলাদেশ)'
                  : '1. Customer & Delivery Address (Bangladesh)'}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="checkout-auto-detect-btn"
                  disabled={detectingLocation}
                  onClick={async () => {
                    const detected = await detectMyLocation(false);
                    if (detected) {
                      setDistrict(detected.district);
                      setArea(detected.area);
                      if (!deliveryAddress.trim() && detected.detectedAddress) {
                        setDeliveryAddress(detected.detectedAddress);
                      }
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] hover:bg-[#D70F64] disabled:opacity-70 text-white px-3.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer"
                >
                  {detectingLocation ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F9C823]" />
                  ) : (
                    <Crosshair className="w-3.5 h-3.5 text-[#F9C823]" />
                  )}
                  <span>
                    {detectingLocation
                      ? lang === 'bn'
                        ? 'লোকেশন খুঁজছে...'
                        : 'Detecting...'
                      : lang === 'bn'
                      ? 'জিপিএস দিয়ে ঠিকানা অটো-ফিল'
                      : 'Auto-Fill via GPS'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="checkout-open-picker-btn"
                  onClick={openLocationPicker}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#F1DCE6] bg-[#FFF5F9] hover:border-[#D70F64] text-[#D70F64] px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'ম্যাপ পিকার' : 'Map Picker'}</span>
                </button>
              </div>
            </div>
            {(gpsStatus.state === 'approximate' ||
              gpsStatus.state === 'denied' ||
              gpsStatus.state === 'unavailable') ? (
              <div
                data-testid="checkout-gps-guidance"
                className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#78350F]"
              >
                <span className="flex-1 min-w-[200px] leading-snug">
                  {gpsStatus.message ||
                    (lang === 'bn'
                      ? 'সঠিক বাসার জন্য নিচে এলাকা লিখুন, ম্যাপ পিকার খুলুন, অথবা ফোনে GPS সিঙ্ক লিংক ব্যবহার করুন।'
                      : 'Enter your area below, open Map Picker, or sync live GPS from full tab/phone.')}
                </span>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void copyWifiSyncUrl()}
                    className="rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#FFF5F9] text-[#111827] px-2.5 py-1 font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Copy className="w-3 h-3 text-[#D70F64]" />
                    <span>{lang === 'bn' ? 'ফোনের GPS লিংক' : 'Copy Phone Link'}</span>
                  </button>
                  {inIframe ? (
                    <a
                      href={getWifiSyncUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => startWifiSyncSession()}
                      className="rounded-full bg-[#111827] hover:bg-[#D70F64] text-white px-2.5 py-1 font-bold inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      {wifiSyncWaiting ? (
                        <Loader2 className="w-3 h-3 animate-spin text-[#F9C823]" />
                      ) : (
                        <ExternalLink className="w-3 h-3 text-[#F9C823]" />
                      )}
                      <span>{lang === 'bn' ? 'ফুল ট্যাবে আসল GPS নিন' : 'Full-Tab GPS'}</span>
                    </a>
                  ) : null}
                </div>
              </div>
            ) : null}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  {lang === 'bn' ? 'পূর্ণ নাম *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: তারিকুল ইসলাম' : 'e.g. Tariqul Islam'}
                  className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  {lang === 'bn' ? 'বাংলাদেশ মোবাইল নম্বর *' : 'Bangladesh Mobile Number *'}
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+8801712345678"
                  className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm font-mono outline-none focus:border-[#D70F64]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  {lang === 'bn' ? 'ইমেইল (রসিদের জন্য)' : 'Email (for order receipt)'}
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  {lang === 'bn' ? 'জেলা *' : 'District *'}
                </label>
                <select
                  value={district}
                  onChange={(e) => {
                    const nextDist = e.target.value;
                    setDistrict(nextDist);
                    if (nextDist === 'Dhaka') setArea('Banani');
                    else setArea('Sadar');
                  }}
                  className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
                >
                  {district &&
                  !BANGLADESH_DISTRICTS.includes(
                    district as (typeof BANGLADESH_DISTRICTS)[number]
                  ) ? (
                    <option value={district}>{district}</option>
                  ) : null}
                  {BANGLADESH_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  {lang === 'bn' ? 'থানা / এলাকা *' : 'Thana / Area *'}
                </label>
                {district === 'Dhaka' ? (
                  <select
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
                  >
                    {area && !DHAKA_AREAS.includes(area as (typeof DHAKA_AREAS)[number]) ? (
                      <option value={area}>{area}</option>
                    ) : null}
                    {DHAKA_AREAS.map((ar) => (
                      <option key={ar} value={ar}>
                        {ar}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder={lang === 'bn' ? 'এলাকা / থানা' : 'Area / Thana'}
                    className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
                  />
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {lang === 'bn' ? 'বাসা, রোড ও ফ্ল্যাট নম্বর *' : 'House, Road & Apartment *'}
              </label>
              <input
                type="text"
                required
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder={lang === 'bn' ? 'বাড়ি ১৪, রোড ৬, ব্লক সি, বনানী' : 'House 14, Road 6, Block C, Banani'}
                className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {lang === 'bn' ? 'রাইডারের জন্য নির্দেশনা (ঐচ্ছিক)' : 'Rider Note (Foodora-style instructions)'}
              </label>
              <input
                type="text"
                value={deliveryInstructions}
                onChange={(e) => setDeliveryInstructions(e.target.value)}
                placeholder={lang === 'bn' ? 'গেটে পৌঁছে ১০ মিনিট আগে কল করবেন' : 'Call 10 minutes before reaching gate'}
                className="w-full rounded-xl border border-[#F1DCE6] px-3.5 py-2.5 text-sm outline-none focus:border-[#D70F64]"
              />
            </div>

            <FreeBangladeshMap
              district={district}
              area={area}
              compact
              showHubSelector={false}
            />
          </section>

          <section className="space-y-4">
            <h2 className="text-xs uppercase tracking-[0.14em] font-extrabold text-[#D70F64] border-b border-[#F1DCE6] pb-2 flex items-center gap-2">
              <Smartphone className="w-4 h-4" />{' '}
              {lang === 'bn'
                ? '২. পেমেন্ট মেথড (ক্যাশ অন ডেলিভারি ও বিকাশ)'
                : '2. Payment Method (COD + bKash Priority)'}
            </h2>
            <div className="space-y-3">
              {(paymentGateways.length
                ? paymentGateways
                : [
                    {
                      code: 'cod' as PaymentMethod,
                      name: 'Cash on Delivery (COD)',
                      nameBn: 'ক্যাশ অন ডেলিভারি (পণ্য হাতে পেয়ে টাকা)',
                      configured: true,
                      sandbox: false,
                      instructions: 'পণ্য হাতে পাওয়ার পর ডেলিভারি রাইডারের কাছে নগদ টাকা দিন।',
                    },
                    {
                      code: 'bkash' as PaymentMethod,
                      name: 'bKash Mobile Wallet',
                      nameBn: 'বিকাশ পেমেন্ট (দ্রুত ও নিরাপদ)',
                      configured: true,
                      sandbox: true,
                      instructions: 'বাংলাদেশের যেকোনো প্রান্ত থেকে ১-ক্লিকে বিকাশ পেমেন্ট করুন।',
                    },
                  ]
              ).map((gw) => {
                const selected = paymentMethod === gw.code;
                return (
                  <label
                    key={gw.code}
                    className={`flex items-start justify-between gap-4 rounded-2xl border-2 p-4 cursor-pointer transition-colors ${
                      selected ? 'border-[#D70F64] bg-[#D70F64]/5' : 'border-[#F1DCE6] hover:border-[#D70F64]/40'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={selected}
                        onChange={() => setPaymentMethod(gw.code)}
                        className="mt-1 accent-[#D70F64]"
                      />
                      <div>
                        <p className="text-sm font-bold text-[#111827]">
                          {lang === 'bn' && gw.nameBn ? gw.nameBn : gw.name}{' '}
                          {gw.code === 'bkash'
                            ? lang === 'bn'
                              ? '· জনপ্রিয় ওয়ালেট'
                              : '· Recommended Wallet'
                            : ''}{' '}
                          {gw.sandbox ? (lang === 'bn' ? '(স্যান্ডবক্স)' : '(Sandbox)') : ''}
                        </p>
                        <p className="text-xs text-[#475569] mt-0.5">{gw.instructions}</p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-mono font-bold uppercase px-2.5 py-0.5 rounded-full ${
                        gw.configured
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {lang === 'bn' ? (gw.configured ? 'সক্রিয়' : 'সেটআপ') : gw.configured ? 'Ready' : 'Setup'}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Summary */}
        <aside className="lg:col-span-5 rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] p-6 space-y-5 h-fit">
          <h2 className="text-xs uppercase tracking-[0.14em] font-extrabold text-[#111827] border-b border-[#F1DCE6] pb-3">
            {lang === 'bn' ? `অর্ডার সামারি (${cart.length}টি আইটেম)` : `Order Summary (${cart.length} line items)`}
          </h2>

          <div className="divide-y divide-[#F1DCE6] max-h-72 overflow-y-auto">
            {cart.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={item.imageUrl}
                    alt={item.productName}
                    className="w-12 h-16 rounded-xl object-cover bg-white shrink-0 border border-[#F1DCE6]"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-[#111827] truncate">
                      {lang === 'bn' && item.productNameBn ? item.productNameBn : item.productName}
                    </p>
                    <p className="text-[#475569]">
                      {item.color} · {item.size} × {item.quantity}
                    </p>
                  </div>
                </div>
                <span className="font-mono font-bold shrink-0">
                  {formatBdt(item.unitPrice * item.quantity, lang)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-2">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
              placeholder={lang === 'bn' ? 'কুপন কোড (STYLE15, DHAKAFREE)' : 'Coupon code (STYLE15, DHAKAFREE)'}
              className="flex-1 rounded-full border border-[#F1DCE6] bg-white px-4 py-2 text-xs uppercase font-mono outline-none focus:border-[#D70F64]"
            />
            <button
              type="button"
              onClick={() => void handleApplyCoupon()}
              className="rounded-full bg-[#111827] hover:bg-[#D70F64] text-white px-5 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              {lang === 'bn' ? 'প্রয়োগ' : 'Apply'}
            </button>
          </div>

          {appliedCoupon ? (
            <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />{' '}
              {lang === 'bn' ? `কুপন ${appliedCoupon.code} সক্রিয়` : `Coupon ${appliedCoupon.code} active`}
            </p>
          ) : null}

          <div className="space-y-2 text-sm border-t border-[#F1DCE6] pt-4">
            <div className="flex justify-between">
              <span className="text-[#475569]">{lang === 'bn' ? 'সাবটোটাল' : 'Subtotal'}</span>
              <span className="font-mono tabular-nums font-semibold">{formatBdt(cartSubtotal, lang)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#475569]">
                {lang === 'bn' ? `ডেলিভারি চার্জ (${activeZone?.name || district})` : `Shipping (${activeZone?.name || district})`}
              </span>
              <span className="font-mono tabular-nums font-semibold">
                {finalShippingBdt === 0 ? (lang === 'bn' ? 'ফ্রি' : 'FREE') : formatBdt(finalShippingBdt, lang)}
              </span>
            </div>
            {discountBdt > 0 ? (
              <div className="flex justify-between text-[#D70F64] font-semibold">
                <span>{lang === 'bn' ? 'কুপন ছাড়' : 'Coupon Discount'}</span>
                <span className="font-mono tabular-nums">-{formatBdt(discountBdt, lang)}</span>
              </div>
            ) : null}
            <div className="flex justify-between pt-3 border-t border-[#F1DCE6] text-lg font-extrabold text-[#111827]">
              <span>{lang === 'bn' ? 'মোট পরিশোধযোগ্য' : 'Total Payable'}</span>
              <span className="font-mono tabular-nums text-[#D70F64]">{formatBdt(totalBdt, lang)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white py-4 text-xs uppercase tracking-[0.14em] font-extrabold transition-colors disabled:opacity-50 cursor-pointer shadow-md"
          >
            {submitting
              ? lang === 'bn'
                ? 'অর্ডার সম্পন্ন হচ্ছে...'
                : 'Placing Order...'
              : lang === 'bn'
              ? `অর্ডার নিশ্চিত করুন · ${formatBdt(totalBdt, lang)}`
              : `Confirm Order · ${formatBdt(totalBdt, lang)}`}
          </button>

          <p className="text-[11px] text-[#475569] flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#D70F64]" />{' '}
            {lang === 'bn'
              ? 'সারা বাংলাদেশে ৭ দিনের সহজ সাইজ এক্সচেঞ্জ সুবিধা'
              : '7-day size exchange guarantee across Bangladesh'}
          </p>
        </aside>
      </form>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm">Loading checkout...</div>}>
      <CheckoutInner />
    </Suspense>
  );
}
