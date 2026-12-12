'use client';

import React, { useState } from 'react';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { FreeBangladeshMap } from '@/components/FreeBangladeshMap';

export default function ContactPage() {
  const { lang, settings, showToast } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        email,
        topic: subject || 'Contact Inquiry',
        message,
      }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      showToast(json.error || (lang === 'bn' ? 'মেসেজ পাঠানো যায়নি' : 'Could not send message'));
      return;
    }
    setSent(true);
    setName('');
    setEmail('');
    setSubject('');
    setMessage('');
    showToast(
      lang === 'bn'
        ? 'আপনার মেসেজ অ্যাডমিনের কাছে পাঠানো হয়েছে! শীঘ্রই উত্তর দেওয়া হবে।'
        : 'Message sent to our online team! We will reply shortly.'
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-10 sm:py-14 space-y-10">
      <div className="rounded-3xl bg-[#FFF5F9] border border-[#F1DCE6] p-6 sm:p-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D70F64] mb-1">
          {lang === 'bn' ? '১০০% অনলাইন শপ · সরাসরি মেসেজ ও সাপোর্ট' : '100% Online Store · Direct Message & Support'}
        </p>
        <h1 className="font-editorial text-4xl sm:text-5xl text-[#111827]">
          {lang === 'bn' ? 'আমাদের সাথে যোগাযোগ ও মেসেজ' : 'Contact & Message Us'}
        </h1>
        <p className="text-sm text-[#475569] mt-2 max-w-2xl">
          {lang === 'bn'
            ? 'পোশাকের সাইজ, অর্ডার, ক্যাশ অন ডেলিভারি বা ৬৪ জেলায় ডেলিভারি নিয়ে যেকোনো মেসেজ পাঠান।'
            : 'Questions on sizing, custom orders, or 64-district Cash on Delivery? Send a message directly to our online desk.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-5 text-sm">
          <div className="rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-white text-[#D70F64] flex items-center justify-center shrink-0 border border-[#F1DCE6]">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <p className="font-bold text-[#111827]">
                  {lang === 'bn' ? 'অনলাইন শপ ও ডিসপ্যাচ ঠিকানা' : 'Online Store & Dispatch Address'}
                </p>
                <p className="text-xs text-[#475569] mt-0.5">
                  {lang === 'bn'
                    ? settings?.storeAddressBn || '১০০% অনলাইন ফ্যাশন শপ · ডিসপ্যাচ হাব: ঢাকা (৬৪ জেলায় হোম ডেলিভারি)'
                    : settings?.storeAddress || '100% Online Store · Dispatch Hub: Dhaka (Delivery Across 64 Districts)'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-white text-[#D70F64] flex items-center justify-center shrink-0 border border-[#F1DCE6]">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <p className="font-bold text-[#111827]">
                  {lang === 'bn' ? 'অনলাইন অর্ডার ও সাপোর্ট সময়' : 'Order & Support Hours'}
                </p>
                <p className="text-xs text-[#475569] mt-0.5">
                  {lang === 'bn'
                    ? settings?.storeHoursBn || 'অনলাইন অর্ডার ২৪/৭ · লাইভ সাপোর্ট: সকাল ৯টা – রাত ১১টা'
                    : settings?.storeHours || 'Online Orders 24/7 · Live Message Support: 9:00 AM – 11:00 PM'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-white text-[#D70F64] flex items-center justify-center shrink-0 border border-[#F1DCE6]">
                <Phone className="w-4 h-4" />
              </div>
              <div>
                <p className="font-bold text-[#111827]">
                  {lang === 'bn' ? 'ফোন ও হোয়াটসঅ্যাপ' : 'Phone & WhatsApp'}
                </p>
                <p className="text-xs font-mono text-[#475569] mt-0.5">
                  {settings?.supportPhone || '+880 1700-000000'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-white text-[#D70F64] flex items-center justify-center shrink-0 border border-[#F1DCE6]">
                <Mail className="w-4 h-4" />
              </div>
              <div>
                <p className="font-bold text-[#111827]">
                  {lang === 'bn' ? 'ইমেইল সাপোর্ট' : 'Email Concierge'}
                </p>
                <p className="text-xs text-[#475569] mt-0.5">
                  {settings?.supportEmail || 'care@styleora.bd'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="md:col-span-7 rounded-3xl border border-[#F1DCE6] bg-white p-6 sm:p-8 space-y-4 shadow-xs"
        >
          {sent ? (
            <p className="text-xs text-[#15803D] rounded-2xl border border-[#15803D]/30 bg-emerald-50 p-3.5 font-semibold">
              {lang === 'bn'
                ? 'যোগাযোগ করার জন্য ধন্যবাদ! আমাদের কাস্টমার কেয়ার টিম ৪ কর্মঘণ্টার মধ্যে উত্তর দেবে।'
                : 'Thank you for reaching out. Our client care desk responds within 4 business hours.'}
            </p>
          ) : null}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={lang === 'bn' ? 'আপনার নাম' : 'Your Name'}
              className="rounded-xl border border-[#F1DCE6] px-4 py-2.5 text-sm outline-none focus:border-[#D70F64]"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={lang === 'bn' ? 'আপনার ইমেইল' : 'Your Email'}
              className="rounded-xl border border-[#F1DCE6] px-4 py-2.5 text-sm outline-none focus:border-[#D70F64]"
            />
          </div>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={
              lang === 'bn'
                ? 'বিষয় (যেমন: সাইজ পরিবর্তন / অর্ডার সংক্রান্ত)'
                : 'Subject (e.g. Size Exchange / Order Inquiry)'
            }
            className="w-full rounded-xl border border-[#F1DCE6] px-4 py-2.5 text-sm outline-none focus:border-[#D70F64]"
          />
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={lang === 'bn' ? 'আপনার বার্তা লিখুন...' : 'Write your message...'}
            className="w-full rounded-xl border border-[#F1DCE6] px-4 py-2.5 text-sm outline-none focus:border-[#D70F64]"
          />
          <button
            type="submit"
            className="rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-7 py-3 text-xs uppercase tracking-wider font-extrabold transition-colors cursor-pointer"
          >
            {lang === 'bn' ? 'বার্তা পাঠান' : 'Send Message'}
          </button>
        </form>
      </div>

      <FreeBangladeshMap />
    </div>
  );
}
