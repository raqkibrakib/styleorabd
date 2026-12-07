'use client';

import React, { useState } from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';

export default function ContactPage() {
  const { settings, showToast } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
    setName('');
    setEmail('');
    setSubject('');
    setMessage('');
    showToast('Inquiry received. Our Banani client desk will reply shortly.');
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-8 py-14 space-y-10">
      <div className="border-b border-[#E5E3DC] pb-6">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#5C5B57] mb-1">Client Concierge</p>
        <h1 className="font-editorial text-4xl sm:text-5xl font-normal">Contact Us</h1>
        <p className="text-sm text-[#5C5B57] mt-2">
          Questions on sizing, bulk Eid Panjabi orders, or nationwide delivery? Reach our Dhaka team.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-5 space-y-5 text-sm">
          <div className="border border-[#E5E3DC] bg-[#FAF9F6] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 mt-1 shrink-0" />
              <div>
                <p className="font-semibold">Flagship Atelier</p>
                <p className="text-xs text-[#5C5B57]">
                  {settings?.storeAddress || 'House 28, Road 11, Banani, Dhaka 1213, Bangladesh'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 mt-1 shrink-0" />
              <div>
                <p className="font-semibold">Phone & WhatsApp</p>
                <p className="text-xs font-mono text-[#5C5B57]">
                  {settings?.supportPhone || '+880 1700-000000'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 mt-1 shrink-0" />
              <div>
                <p className="font-semibold">Email Concierge</p>
                <p className="text-xs text-[#5C5B57]">
                  {settings?.supportEmail || 'care@styleora.bd'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="md:col-span-7 border border-[#E5E3DC] p-6 space-y-4">
          {sent ? (
            <p className="text-xs text-[#2F4F3E] border border-[#2F4F3E]/40 bg-emerald-50 p-3">
              Thank you for reaching out. Our client care desk responds within 4 business hours.
            </p>
          ) : null}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Name"
              className="border border-[#E5E3DC] px-3.5 py-2.5 text-sm outline-none"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your Email"
              className="border border-[#E5E3DC] px-3.5 py-2.5 text-sm outline-none"
            />
          </div>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject (e.g. Size Exchange / Order Inquiry)"
            className="w-full border border-[#E5E3DC] px-3.5 py-2.5 text-sm outline-none"
          />
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write your message..."
            className="w-full border border-[#E5E3DC] px-3.5 py-2.5 text-sm outline-none"
          />
          <button type="submit" className="bg-[#141413] text-white px-6 py-3 text-xs uppercase tracking-wider font-semibold">
            Send Message
          </button>
        </form>
      </div>
    </div>
  );
}
