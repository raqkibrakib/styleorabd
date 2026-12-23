'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Check, Phone, Printer, Radio, RefreshCw, Search, Truck } from 'lucide-react';
import { formatBdt, ORDER_STATUS_META, ORDER_STATUS_SEQUENCE } from '@/lib/bangladesh';
import { getPaymentMethodDisplayName } from '@/lib/payments-ui';
import { useStore } from '@/components/StoreProvider';
import { QrCodeCard } from '@/components/QrCodeCard';
import { FreeBangladeshMap } from '@/components/FreeBangladeshMap';
import type { Order } from '@/types/fashion';

function TrackOrderInner() {
  const searchParams = useSearchParams();
  const { lang } = useStore();

  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [contact, setContact] = useState('');
  const [token] = useState(searchParams.get('token') || '');
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [originUrl, setOriginUrl] = useState('https://styleorabd.vercel.app');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOriginUrl(window.location.origin);
    }
  }, []);

  const lookupOrder = useCallback(
    async (ordNum: string, contactVal: string, tok: string) => {
      if (!ordNum.trim()) return;
      setLoading(true);
      setErrorMsg('');
      try {
        const qs = new URLSearchParams({ orderNumber: ordNum.trim() });
        if (contactVal.includes('@')) qs.set('email', contactVal.trim());
        else if (contactVal.trim()) qs.set('phone', contactVal.trim());
        if (tok) qs.set('token', tok);

        const res = await fetch(`/api/orders/track?${qs.toString()}`, { cache: 'no-store' });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || 'Order not found.');
          setOrder(null);
        } else {
          setOrder(data.order);
        }
      } catch {
        setErrorMsg('Unable to check order status right now.');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const initialOrd = searchParams.get('order');
    if (initialOrd) {
      void lookupOrder(initialOrd, '', searchParams.get('token') || '');
    }
  }, [searchParams, lookupOrder]);

  // Foodora-style Live 15s Polling while order is in progress
  useEffect(() => {
    if (!order || !autoRefresh || ['delivered', 'cancelled', 'refunded'].includes(order.status)) {
      return;
    }
    const timer = setInterval(() => {
      void lookupOrder(order.orderNumber, contact, order.trackingToken);
    }, 15000);
    return () => clearInterval(timer);
  }, [order, autoRefresh, contact, lookupOrder]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void lookupOrder(orderNumber, contact, token);
  };

  const currentStageIdx = order ? ORDER_STATUS_SEQUENCE.indexOf(order.status) : -1;

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-8 py-10 sm:py-14 space-y-8">
      <div className="no-print rounded-3xl bg-[#D70F64] text-white p-6 sm:p-8 shadow-md">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#F9C823] mb-1">
          <Link href="/" className="hover:underline">
            {lang === 'bn' ? 'হোম' : 'Home'}
          </Link>{' '}
          / {lang === 'bn' ? 'লাইভ অর্ডার ট্র্যাকিং' : 'Live Order Tracking'}
        </p>
        <h1 className="font-script text-3xl sm:text-4xl text-white">
          {lang === 'bn' ? 'আপনার অর্ডার লাইভ ট্র্যাক করুন' : 'Track Your Order Live'}
        </h1>
        <p className="text-sm text-white/90 mt-1">
          {lang === 'bn'
            ? 'ঢাকা মেট্রোসহ দেশের ৬৪ জেলায় রিয়েল-টাইম ডেলিভারি আপডেট দেখুন।'
            : 'Real-time courier timeline across Dhaka Metro & all 64 districts of Bangladesh.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-3 bg-white rounded-2xl p-2 text-[#111827] shadow-md">
          <input
            type="text"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder={lang === 'bn' ? 'অর্ডার নম্বর (যেমন: STY-BD-1002)' : 'Order Number (e.g. STY-BD-1002)'}
            className="sm:col-span-5 rounded-xl bg-[#FFF5F9] px-3.5 py-2.5 text-sm font-mono uppercase outline-none"
          />
          <input
            type="text"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder={lang === 'bn' ? 'ফোন নম্বর (+8801...) বা ইমেইল' : 'Phone (+8801...) or Email'}
            className="sm:col-span-5 rounded-xl bg-[#FFF5F9] px-3.5 py-2.5 text-sm outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-2 rounded-xl bg-[#D70F64] hover:bg-[#B80B54] text-white py-2.5 text-xs uppercase tracking-wider font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" /> {loading ? '...' : lang === 'bn' ? 'ট্র্যাক' : 'Track'}
          </button>
        </form>

        {/* Quick 1-click track buttons for sample orders */}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="text-white/85 font-semibold">
            {lang === 'bn' ? 'দ্রুত চেক:' : 'Quick Check:'}
          </span>
          {[
            {
              num: 'STY-BD-1002',
              tok: 'trk-demo-1002',
              label: lang === 'bn' ? 'STY-BD-1002 (ডেলিভারির পথে)' : 'STY-BD-1002 (On the Way)',
            },
            {
              num: 'STY-BD-1001',
              tok: 'trk-demo-1001',
              label: lang === 'bn' ? 'STY-BD-1001 (ডেলিভারি সম্পন্ন)' : 'STY-BD-1001 (Delivered)',
            },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                setOrderNumber(s.num);
                void lookupOrder(s.num, '', s.tok);
              }}
              className="rounded-full bg-white/15 hover:bg-[#F9C823] hover:text-[#111827] px-3 py-1 font-mono font-bold transition-colors cursor-pointer"
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {searchParams.get('placed') === '1' && order ? (
        <div className="no-print rounded-2xl border border-emerald-500/40 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
          {lang === 'bn' ? (
            <>
              আপনার অর্ডার <strong className="font-mono">{order.orderNumber}</strong> সফলভাবে গ্রহণ করা হয়েছে! নিচে লাইভ স্ট্যাটাস দেখুন।
            </>
          ) : (
            <>
              Order <strong className="font-mono">{order.orderNumber}</strong> received! Track live dispatch progress below.
            </>
          )}
        </div>
      ) : null}

      {errorMsg ? (
        <p className="text-sm font-semibold text-[#D70F64] rounded-2xl border border-[#D70F64]/30 bg-[#FFF5F9] px-4 py-3">
          {errorMsg}
        </p>
      ) : null}

      {order ? (
        <div className="rounded-3xl border border-[#F1DCE6] bg-white p-6 sm:p-8 space-y-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F1DCE6] pb-5">
            <div>
              <div className="flex items-center gap-2.5">
                <p className="text-xs font-mono font-bold text-[#D70F64]">
                  {lang === 'bn' ? `অর্ডার #${order.orderNumber}` : `ORDER #${order.orderNumber}`}
                </p>
                {!['delivered', 'cancelled', 'refunded'].includes(order.status) ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                    <Radio className="w-3 h-3 animate-pulse" /> {lang === 'bn' ? 'লাইভ' : 'LIVE'}
                  </span>
                ) : null}
              </div>
              <h2 className="font-editorial text-2xl font-extrabold text-[#111827] mt-0.5">
                {lang === 'bn'
                  ? ORDER_STATUS_META[order.status].bn
                  : ORDER_STATUS_META[order.status].en}
              </h2>
              <p className="text-xs text-[#475569] mt-1">
                {lang === 'bn' ? 'অর্ডারের সময়:' : 'Placed on'}{' '}
                {new Date(order.createdAt).toLocaleString()} ·{' '}
                {getPaymentMethodDisplayName(order.paymentMethod, lang)} (
                <span className="font-mono font-bold uppercase">{order.paymentStatus}</span>)
              </p>
              {order.paymentMethod !== 'cod' && (order.payment?.transactionId || order.payment?.senderNumber) ? (
                <p className="text-[11px] font-mono text-[#111827] mt-1">
                  {order.payment.senderNumber ? (
                    <span>
                      {lang === 'bn' ? 'প্রেরক:' : 'Sender:'} {order.payment.senderNumber}
                    </span>
                  ) : null}
                  {order.payment.senderNumber && order.payment.transactionId ? ' · ' : ''}
                  {order.payment.transactionId ? (
                    <span>
                      TrxID: <strong className="text-[#D70F64]">{order.payment.transactionId}</strong>
                    </span>
                  ) : null}
                  {order.paymentStatus === 'pending' ? (
                    <span className="text-amber-700 font-sans font-semibold ml-1.5">
                      · {lang === 'bn' ? 'পেমেন্ট যাচাই চলছে' : 'Awaiting verification'}
                    </span>
                  ) : null}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => setAutoRefresh((v) => !v)}
                className={`rounded-full border px-3 py-2 text-[11px] font-bold uppercase tracking-wider cursor-pointer ${
                  autoRefresh ? 'border-[#D70F64] bg-[#FFF5F9] text-[#D70F64]' : 'border-[#F1DCE6] text-[#475569]'
                }`}
              >
                {lang === 'bn'
                  ? autoRefresh
                    ? 'অটো-রিফ্রেশ চালু'
                    : 'অটো-রিফ্রেশ বন্ধ'
                  : autoRefresh
                  ? 'Auto-Sync ON'
                  : 'Auto-Sync OFF'}
              </button>
              <button
                type="button"
                onClick={() => void lookupOrder(order.orderNumber, contact, order.trackingToken)}
                className="rounded-full border border-[#F1DCE6] px-3.5 py-2 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 hover:border-[#D70F64] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> {lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-full bg-[#D70F64] text-white px-4 py-2 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-[#B80B54] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> {lang === 'bn' ? 'ইনভয়েস' : 'Invoice'}
              </button>
            </div>
          </div>

          {/* Live Step Timeline */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs uppercase tracking-wider font-bold text-[#475569]">
              <span>{lang === 'bn' ? 'লাইভ ডেলিভারি অগ্রগতি' : 'Live Delivery Progress'}</span>
              <span className="text-[#D70F64]">
                {order.status === 'delivered'
                  ? lang === 'bn'
                    ? 'ডেলিভারি সম্পন্ন'
                    : 'Delivered'
                  : order.district === 'Dhaka'
                  ? lang === 'bn'
                    ? 'সময়: ২৪–৪৮ ঘণ্টা (ঢাকা এক্সপ্রেস)'
                    : 'ETA: 24–48H Dhaka Express'
                  : lang === 'bn'
                  ? 'সময়: ২–৪ দিন (সারাদেশ)'
                  : 'ETA: 2–4 Days Nationwide'}
              </span>
            </div>

            {currentStageIdx >= 0 ? (
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 pt-2">
                {ORDER_STATUS_SEQUENCE.map((stage, idx) => {
                  const done = idx <= currentStageIdx;
                  return (
                    <div key={stage} className="space-y-1.5">
                      <div
                        className={`h-2 rounded-full transition-colors ${
                          done ? 'bg-[#D70F64]' : 'bg-[#F1DCE6]'
                        }`}
                      />
                      <p
                        className={`text-[10px] leading-tight ${
                          done ? 'text-[#111827] font-bold' : 'text-[#64748B]'
                        }`}
                      >
                        {lang === 'bn' ? ORDER_STATUS_META[stage].bn : ORDER_STATUS_META[stage].en}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* Rider / Delivery Executive Card & Address */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 rounded-2xl bg-[#FFF5F9] border border-[#F1DCE6] p-5 text-sm">
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#D70F64]">
                {lang === 'bn' ? 'গ্রাহক ও ডেলিভারি ঠিকানা' : 'Recipient & Address'}
              </p>
              <p className="font-bold text-[#111827]">{order.customerName}</p>
              <p className="font-mono text-xs text-[#475569]">{order.customerPhone}</p>
              <p className="text-xs text-[#475569]">
                {order.deliveryAddress}, {order.area}, {order.district}
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#D70F64] flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" />{' '}
                {lang === 'bn' ? 'নির্ধারিত ডেলিভারি রাইডার' : 'Assigned Delivery Rider'}
              </p>
              {order.deliveryAssignment ? (
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-[#111827]">{order.deliveryAssignment.staffName}</p>
                    <p className="font-mono text-xs text-[#475569]">
                      {order.deliveryAssignment.vehicleType} · {order.deliveryAssignment.courierProvider}
                    </p>
                    <p className="text-[11px] font-mono text-[#64748B]">
                      {lang === 'bn' ? 'কনসাইনমেন্ট:' : 'Consignment:'}{' '}
                      {order.deliveryAssignment.consignmentId}
                    </p>
                  </div>
                  <a
                    href={`tel:${order.deliveryAssignment.staffPhone}`}
                    className="no-print inline-flex items-center gap-1.5 rounded-full bg-white border border-[#F1DCE6] hover:border-[#D70F64] px-3 py-1.5 text-xs font-bold text-[#D70F64]"
                  >
                    <Phone className="w-3.5 h-3.5" /> {lang === 'bn' ? 'রাইডারকে কল করুন' : 'Call Rider'}
                  </a>
                </div>
              ) : (
                <p className="text-xs text-[#475569]">
                  {lang === 'bn'
                    ? 'ঢাকা হাব থেকে রাইডার নির্ধারণের অপেক্ষায় রয়েছে।'
                    : 'Awaiting dispatch assignment from Dhaka Hub.'}
                </p>
              )}
            </div>
          </div>

          {/* Line Items */}
          <div className="divide-y divide-[#F1DCE6] border-t border-b border-[#F1DCE6]">
            {order.items.map((item) => (
              <div key={item.id} className="py-3.5 flex items-center justify-between text-sm">
                <div className="flex items-center gap-3">
                  <img
                    src={item.imageUrl}
                    alt={item.productName}
                    className="w-12 h-16 rounded-xl object-cover bg-[#FFF5F9] border border-[#F1DCE6]"
                  />
                  <div>
                    <p className="font-bold text-[#111827]">{item.productName}</p>
                    <p className="text-xs text-[#475569]">
                      {item.color} · {item.size} × {item.quantity} · SKU {item.sku}
                    </p>
                  </div>
                </div>
                <span className="font-mono font-bold">{formatBdt(item.lineTotalBdt, lang)}</span>
              </div>
            ))}
          </div>

          {/* Totals & History */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2.5 text-xs">
              <p className="uppercase tracking-wider text-[#D70F64] font-bold">
                {lang === 'bn' ? 'লাইভ অ্যাক্টিভিটি লগ' : 'Live Activity Log'}
              </p>
              {order.history.map((h) => (
                <div key={h.id} className="flex items-start gap-2 text-[#475569]">
                  <Check className="w-3.5 h-3.5 text-[#D70F64] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[#111827] font-medium">{h.note}</p>
                    <p className="text-[11px]">{new Date(h.createdAt).toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-sm border-t md:border-t-0 md:border-l border-[#F1DCE6] pt-4 md:pt-0 md:pl-6">
              <div className="flex justify-between">
                <span className="text-[#475569]">{lang === 'bn' ? 'সাবটোটাল' : 'Subtotal'}</span>
                <span className="font-mono">{formatBdt(order.subtotalBdt, lang)}</span>
              </div>
              {order.discountBdt > 0 ? (
                <div className="flex justify-between text-[#D70F64]">
                  <span>
                    {lang === 'bn' ? `ছাড় (${order.couponCode})` : `Discount (${order.couponCode})`}
                  </span>
                  <span className="font-mono">-{formatBdt(order.discountBdt, lang)}</span>
                </div>
              ) : null}
              <div className="flex justify-between">
                <span className="text-[#475569]">
                  {lang === 'bn' ? `ডেলিভারি চার্জ (${order.shippingZoneName})` : `Shipping (${order.shippingZoneName})`}
                </span>
                <span className="font-mono">
                  {order.deliveryChargeBdt === 0
                    ? lang === 'bn'
                      ? 'ফ্রি'
                      : 'FREE'
                    : formatBdt(order.deliveryChargeBdt, lang)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#F1DCE6] font-extrabold text-base text-[#111827]">
                <span>{lang === 'bn' ? 'সর্বমোট' : 'Total'}</span>
                <span className="font-mono text-[#D70F64]">{formatBdt(order.totalBdt, lang)}</span>
              </div>
            </div>
          </div>

          {/* Order Tracking QR Code & Free Interactive Delivery Map */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2 border-t border-[#F1DCE6]">
            <div className="lg:col-span-5">
              <QrCodeCard
                value={`${originUrl}/track-order?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(order.trackingToken)}`}
                title={`Track Order #${order.orderNumber}`}
                titleBn={`অর্ডার #${order.orderNumber} ট্র্যাকিং QR`}
                subtitle="Scan anytime or print invoice to track courier progress live."
                subtitleBn="কুরিয়ারের লাইভ আপডেট দেখতে বা ইনভয়েসে ব্যবহার করতে QR কোড স্ক্যান করুন।"
                downloadFileName={`${order.orderNumber}-tracking-qr.png`}
                compact
              />
            </div>
            <div className="lg:col-span-7 no-print">
              <FreeBangladeshMap
                district={order.district}
                area={order.area}
                compact
                showHubSelector={false}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm">Loading tracker...</div>}>
      <TrackOrderInner />
    </Suspense>
  );
}
