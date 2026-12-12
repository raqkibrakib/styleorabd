'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Bell, Heart, LogOut, MapPin, Package, RotateCcw, Trash2, User } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { authFetch } from '@/lib/auth-client';
import {
  BANGLADESH_DISTRICTS,
  formatBdt,
  ORDER_STATUS_META,
  toBengaliDigits,
} from '@/lib/bangladesh';
import { ProductCard } from '@/components/ProductCard';
import type { Address, NotificationItem, Order, Product, ReturnRequest } from '@/types/fashion';

function AccountInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang, user, signOut, refreshSession, showToast } = useStore();

  const [tab, setTab] = useState<'orders' | 'addresses' | 'wishlist' | 'returns' | 'profile'>(
    (searchParams.get('tab') as 'orders' | 'addresses' | 'wishlist' | 'returns' | 'profile') || 'orders'
  );
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [wishlistProducts, setWishlistProducts] = useState<Product[]>([]);
  const [returnRequests, setReturnRequests] = useState<ReturnRequest[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Address form
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrDistrict, setAddrDistrict] = useState('Dhaka');
  const [addrArea, setAddrArea] = useState('Banani');
  const [addrLine, setAddrLine] = useState('');
  const [addrPhone, setAddrPhone] = useState('');

  // Return request form
  const [retOrderNumber, setRetOrderNumber] = useState('');
  const [retType, setRetType] = useState<'exchange' | 'refund'>('exchange');
  const [retReason, setRetReason] = useState('');

  // Profile form
  const [profName, setProfName] = useState('');
  const [profPhone, setProfPhone] = useState('');
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');

  const loadAccount = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/account', { cache: 'no-store' });
      if (res.status === 401) {
        setLoading(false);
        return;
      }
      const data = await res.json();
      setOrders(data.orders || []);
      setAddresses(data.addresses || []);
      setWishlistProducts(data.wishlistProducts || []);
      setReturnRequests(data.returnRequests || []);
      setNotifications(data.notifications || []);
      if (data.user) {
        setProfName(data.user.fullName);
        setProfPhone(data.user.phone || '');
        setAddrPhone((prev) => prev || data.user.phone || '');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccount();
  }, [loadAccount, user?.id]);

  if (!loading && !user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <div className="rounded-3xl border border-[#F1DCE6] bg-white p-8 shadow-sm space-y-4">
          <h1 className="font-editorial text-3xl font-bold text-[#111827]">
            {lang === 'bn' ? 'আমার অ্যাকাউন্ট' : 'My Account'}
          </h1>
          <p className="text-sm text-[#475569]">
            {lang === 'bn'
              ? 'আপনার অর্ডার, পছন্দের তালিকা, সংরক্ষিত ঠিকানা ও রিটার্ন দেখতে লগইন করুন।'
              : 'Sign in to view your orders, wishlist, saved addresses, and returns.'}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/login?next=/account"
              className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-6 py-3 text-xs font-extrabold uppercase tracking-wider transition-colors"
            >
              {lang === 'bn' ? 'লগইন করুন' : 'Sign In'}
            </Link>
            <Link
              href="/register"
              className="rounded-full border border-[#F1DCE6] hover:border-[#D70F64] px-6 py-3 text-xs font-bold uppercase tracking-wider transition-colors"
            >
              {lang === 'bn' ? 'রেজিস্ট্রেশন' : 'Create Account'}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_address',
        label: addrLabel,
        recipientName: user?.fullName,
        phone: addrPhone,
        district: addrDistrict,
        area: addrArea,
        addressLine: addrLine,
        isDefault: addresses.length === 0,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || (lang === 'bn' ? 'ঠিকানা সংরক্ষণ ব্যর্থ হয়েছে' : 'Could not save address'));
    } else {
      setAddrLine('');
      showToast(lang === 'bn' ? 'ঠিকানা সংরক্ষিত হয়েছে' : 'Address saved');
      void loadAccount();
    }
  };

  const handleDeleteAddress = async (addressId: number) => {
    await authFetch('/api/account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_address', addressId }),
    });
    void loadAccount();
  };

  const handleRequestReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'request_return',
        orderNumber: retOrderNumber,
        resolutionType: retType,
        reason: retReason,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(
        data.error || (lang === 'bn' ? 'রিটার্ন অনুরোধ জমা দেওয়া যায়নি।' : 'Could not submit return request.')
      );
    } else {
      setRetOrderNumber('');
      setRetReason('');
      showToast(lang === 'bn' ? 'রিটার্ন / এক্সচেঞ্জ অনুরোধ জমা হয়েছে' : 'Return / exchange request submitted');
      void loadAccount();
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_profile',
        fullName: profName,
        phone: profPhone,
      }),
    });
    const data = await res.json();
    if (!res.ok) showToast(data.error || (lang === 'bn' ? 'আপডেট ব্যর্থ হয়েছে' : 'Update failed'));
    else {
      await refreshSession();
      showToast(lang === 'bn' ? 'প্রোফাইল আপডেট হয়েছে' : 'Profile updated');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'change_password',
        currentPassword: curPw,
        newPassword: newPw,
      }),
    });
    const data = await res.json();
    if (!res.ok) showToast(data.error || (lang === 'bn' ? 'পাসওয়ার্ড পরিবর্তন ব্যর্থ হয়েছে' : 'Password change failed'));
    else {
      setCurPw('');
      setNewPw('');
      showToast(lang === 'bn' ? 'পাসওয়ার্ড পরিবর্তিত হয়েছে' : 'Password changed');
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-8 sm:py-12 space-y-7">
      <div className="border-b border-[#F1DCE6] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#D70F64] mb-1">
            {lang === 'bn' ? 'ক্রেতা ড্যাশবোর্ড' : 'Customer Dashboard'}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#111827]">
            {lang === 'bn' ? `স্বাগতম, ${user?.fullName || 'গ্রাহক'}` : `Welcome, ${user?.fullName || 'Client'}`}
          </h1>
          <p className="text-xs text-[#475569] mt-1">
            {user?.email} {user?.phone ? `· ${user.phone}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user && ['super_admin', 'admin'].includes(user.role) ? (
            <Link
              href="/admin"
              className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors"
            >
              {lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Console'}
            </Link>
          ) : null}
          {user && ['delivery_staff', 'delivery_manager', 'super_admin', 'admin'].includes(user.role) ? (
            <Link
              href="/delivery"
              className="rounded-full border border-[#D70F64] text-[#D70F64] px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-[#FFF5F9]"
            >
              {lang === 'bn' ? 'ডেলিভারি পোর্টাল' : 'Delivery Portal'}
            </Link>
          ) : null}
          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.push('/');
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#F1DCE6] px-4 py-2 text-xs font-bold uppercase tracking-wider hover:border-[#D70F64] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> {lang === 'bn' ? 'লগআউট' : 'Sign Out'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#F1DCE6] pb-3">
        {[
          {
            id: 'orders',
            label:
              lang === 'bn'
                ? `অর্ডার (${toBengaliDigits(orders.length)})`
                : `Orders (${orders.length})`,
            icon: Package,
          },
          {
            id: 'addresses',
            label:
              lang === 'bn'
                ? `ঠিকানা (${toBengaliDigits(addresses.length)})`
                : `Addresses (${addresses.length})`,
            icon: MapPin,
          },
          {
            id: 'wishlist',
            label:
              lang === 'bn'
                ? `পছন্দের তালিকা (${toBengaliDigits(wishlistProducts.length)})`
                : `Wishlist (${wishlistProducts.length})`,
            icon: Heart,
          },
          {
            id: 'returns',
            label:
              lang === 'bn'
                ? `রিটার্ন (${toBengaliDigits(returnRequests.length)})`
                : `Returns (${returnRequests.length})`,
            icon: RotateCcw,
          },
          {
            id: 'profile',
            label: lang === 'bn' ? 'প্রোফাইল ও নোটিফিকেশন' : 'Profile & Alerts',
            icon: User,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#D70F64] text-white border-[#D70F64]'
                  : 'bg-[#FFF5F9] border-[#F1DCE6] text-[#475569] hover:text-[#D70F64]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'orders' ? (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] p-10 text-center space-y-3">
              <p className="text-sm text-[#475569]">
                {lang === 'bn' ? 'আপনি এখনো কোনো অর্ডার করেননি।' : 'You have not placed any orders yet.'}
              </p>
              <Link
                href="/shop"
                className="inline-block rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-colors"
              >
                {lang === 'bn' ? 'শপিং শুরু করুন' : 'Start Shopping'}
              </Link>
            </div>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.id}
                className="rounded-2xl border border-[#F1DCE6] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-bold text-[#111827]">{ord.orderNumber}</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#FFF5F9] border border-[#F1DCE6] text-[#D70F64] font-semibold">
                      {lang === 'bn' ? ORDER_STATUS_META[ord.status].bn : ORDER_STATUS_META[ord.status].en}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569]">
                    {lang === 'bn'
                      ? `${toBengaliDigits(ord.items.length)}টি আইটেম · ${new Date(ord.createdAt).toLocaleDateString('bn-BD')} · ${ord.area}, ${ord.district}`
                      : `${ord.items.length} item(s) · ${new Date(ord.createdAt).toLocaleDateString()} · ${ord.area}, ${ord.district}`}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono font-bold text-[#D70F64]">{formatBdt(ord.totalBdt, lang)}</span>
                  <Link
                    href={`/track-order?order=${encodeURIComponent(ord.orderNumber)}&token=${encodeURIComponent(ord.trackingToken)}`}
                    className="rounded-full border border-[#D70F64] text-[#D70F64] hover:bg-[#D70F64] hover:text-white px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors"
                  >
                    {lang === 'bn' ? 'ট্র্যাক ও রসিদ' : 'Track / Invoice'}
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {tab === 'addresses' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveAddress}
            className="lg:col-span-5 rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] p-5 space-y-3 h-fit"
          >
            <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
              {lang === 'bn' ? 'নতুন ডেলিভারি ঠিকানা যোগ করুন' : 'Add New Bangladesh Address'}
            </h2>
            <input
              type="text"
              required
              value={addrLabel}
              onChange={(e) => setAddrLabel(e.target.value)}
              placeholder={lang === 'bn' ? 'লেবেল (বাসা / অফিস)' : 'Label (Home / Office)'}
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
            />
            <input
              type="tel"
              required
              value={addrPhone}
              onChange={(e) => setAddrPhone(e.target.value)}
              placeholder="Phone (+8801...)"
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs font-mono outline-none focus:border-[#D70F64]"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={addrDistrict}
                onChange={(e) => setAddrDistrict(e.target.value)}
                className="rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
              >
                {BANGLADESH_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={addrArea}
                onChange={(e) => setAddrArea(e.target.value)}
                placeholder={lang === 'bn' ? 'এলাকা / থানা' : 'Area / Thana'}
                className="rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
              />
            </div>
            <input
              type="text"
              required
              value={addrLine}
              onChange={(e) => setAddrLine(e.target.value)}
              placeholder={lang === 'bn' ? 'বাসা, রোড ও ফ্ল্যাট নম্বর' : 'House, Road & Apartment'}
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
            />
            <button
              type="submit"
              className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'ঠিকানা সংরক্ষণ করুন' : 'Save Address'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {addresses.length === 0 ? (
              <p className="text-sm text-[#475569] rounded-2xl border border-[#F1DCE6] p-6">
                {lang === 'bn' ? 'এখনো কোনো সংরক্ষিত ঠিকানা নেই।' : 'No saved addresses yet.'}
              </p>
            ) : (
              addresses.map((a) => (
                <div
                  key={a.id}
                  className="rounded-2xl border border-[#F1DCE6] bg-white p-4 flex items-start justify-between"
                >
                  <div className="text-sm space-y-1">
                    <p className="font-bold">
                      {a.label} {a.isDefault ? (lang === 'bn' ? '· ডিফল্ট' : '· Default') : ''}
                    </p>
                    <p className="text-xs text-[#475569]">
                      {a.addressLine}, {a.area}, {a.district}
                    </p>
                    <p className="text-xs font-mono">{a.phone}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAddress(a.id)}
                    aria-label={lang === 'bn' ? 'ঠিকানা মুছুন' : 'Delete address'}
                    className="text-[#475569] hover:text-[#D70F64] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === 'wishlist' ? (
        wishlistProducts.length === 0 ? (
          <div className="rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] p-10 text-center space-y-3">
            <p className="text-sm text-[#475569]">
              {lang === 'bn' ? 'আপনার পছন্দের তালিকা খালি।' : 'Your wishlist is empty.'}
            </p>
            <Link
              href="/shop"
              className="inline-block rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-colors"
            >
              {lang === 'bn' ? 'কালেকশন দেখুন' : 'Discover Collection'}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {wishlistProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )
      ) : null}

      {tab === 'returns' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleRequestReturn}
            className="lg:col-span-5 rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] p-5 space-y-3 h-fit"
          >
            <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
              {lang === 'bn' ? 'সাইজ পরিবর্তন বা রিটার্ন অনুরোধ' : 'Request Size Exchange or Return'}
            </h2>
            <input
              type="text"
              required
              value={retOrderNumber}
              onChange={(e) => setRetOrderNumber(e.target.value)}
              placeholder={lang === 'bn' ? 'অর্ডার নম্বর (যেমন: STY-BD-...)' : 'Order Number (e.g. STY-BD-...)'}
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs font-mono uppercase outline-none focus:border-[#D70F64]"
            />
            <select
              value={retType}
              onChange={(e) => setRetType(e.target.value as 'exchange' | 'refund')}
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
            >
              <option value="exchange">{lang === 'bn' ? 'সাইজ পরিবর্তন (Exchange)' : 'Size Exchange'}</option>
              <option value="refund">{lang === 'bn' ? 'রিটার্ন ও রিফান্ড' : 'Return & Refund'}</option>
            </select>
            <textarea
              required
              rows={3}
              value={retReason}
              onChange={(e) => setRetReason(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'কোন সাইজে পরিবর্তন করতে চান বা রিটার্নের কারণ লিখুন...'
                  : 'Explain desired size swap or return reason...'
              }
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3 py-2 text-xs outline-none focus:border-[#D70F64]"
            />
            <button
              type="submit"
              className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'অনুরোধ পাঠান' : 'Submit Request'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {returnRequests.length === 0 ? (
              <p className="text-sm text-[#475569] rounded-2xl border border-[#F1DCE6] p-6">
                {lang === 'bn' ? 'কোনো রিটার্ন বা এক্সচেঞ্জ অনুরোধ নেই।' : 'No return or exchange requests submitted.'}
              </p>
            ) : (
              returnRequests.map((r) => (
                <div key={r.id} className="rounded-2xl border border-[#F1DCE6] bg-white p-4 space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="font-mono font-bold">{r.orderNumber}</span>
                    <span className="text-xs uppercase rounded-full bg-[#FFF5F9] border border-[#F1DCE6] text-[#D70F64] px-2.5 py-0.5">
                      {r.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] capitalize">
                    {r.resolutionType}: {r.reason}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === 'profile' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-6">
            <form onSubmit={handleUpdateProfile} className="rounded-3xl border border-[#F1DCE6] bg-white p-5 space-y-3">
              <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#D70F64]">
                {lang === 'bn' ? 'প্রোফাইল তথ্য' : 'Profile Details'}
              </h2>
              <input
                type="text"
                required
                value={profName}
                onChange={(e) => setProfName(e.target.value)}
                className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-sm outline-none focus:border-[#D70F64]"
              />
              <input
                type="tel"
                value={profPhone}
                onChange={(e) => setProfPhone(e.target.value)}
                placeholder="+88017..."
                className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-sm font-mono outline-none focus:border-[#D70F64]"
              />
              <button
                type="submit"
                className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'তথ্য সেভ করুন' : 'Update Profile'}
              </button>
            </form>

            <form onSubmit={handlePasswordChange} className="rounded-3xl border border-[#F1DCE6] bg-white p-5 space-y-3">
              <h2 className="text-xs uppercase tracking-wider font-extrabold text-[#111827]">
                {lang === 'bn' ? 'পাসওয়ার্ড পরিবর্তন' : 'Change Password'}
              </h2>
              <input
                type="password"
                required
                value={curPw}
                onChange={(e) => setCurPw(e.target.value)}
                placeholder={lang === 'bn' ? 'বর্তমান পাসওয়ার্ড' : 'Current password'}
                className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-sm outline-none focus:border-[#D70F64]"
              />
              <input
                type="password"
                required
                minLength={8}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder={lang === 'bn' ? 'নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)' : 'New password (min 8 chars)'}
                className="w-full rounded-xl border border-[#F1DCE6] px-3 py-2 text-sm outline-none focus:border-[#D70F64]"
              />
              <button
                type="submit"
                className="rounded-full border border-[#D70F64] text-[#D70F64] hover:bg-[#D70F64] hover:text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'পাসওয়ার্ড বদলান' : 'Update Password'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-6 rounded-3xl border border-[#F1DCE6] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs uppercase tracking-wider font-extrabold flex items-center gap-1.5 text-[#D70F64]">
                <Bell className="w-3.5 h-3.5" /> {lang === 'bn' ? 'নোটিফিকেশন' : 'Notifications'}
              </h2>
              <button
                type="button"
                onClick={async () => {
                  await authFetch('/api/account', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'mark_notifications_read' }),
                  });
                  void loadAccount();
                }}
                className="text-xs font-semibold underline text-[#475569] hover:text-[#D70F64] cursor-pointer"
              >
                {lang === 'bn' ? 'সব পঠিত চিহ্নিত করুন' : 'Mark all read'}
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-[#475569]">
                {lang === 'bn' ? 'কোনো নতুন নোটিফিকেশন নেই।' : 'No notifications yet.'}
              </p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-2xl border p-3 text-xs ${
                    n.isRead ? 'border-[#F1DCE6] bg-white' : 'border-[#D70F64] bg-[#FFF5F9]'
                  }`}
                >
                  <p className="font-bold">{n.title}</p>
                  <p className="text-[#475569] mt-0.5">{n.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm">লোড হচ্ছে...</div>}>
      <AccountInner />
    </Suspense>
  );
}
