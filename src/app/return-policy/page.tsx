import React from 'react';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Return & Refund Policy | STYLEORA Bangladesh',
  description: 'Easy 7-day size exchange and refund policy across Bangladesh for unworn STYLEORA garments.',
  keywords: ['STYLEORA return policy', 'refund policy Bangladesh', 'size exchange Dhaka', 'রিটার্ন পলিসি'],
  alternates: { canonical: '/return-policy' },
  openGraph: {
    title: 'Return & Refund Policy | STYLEORA Bangladesh',
    description: 'Easy 7-day size exchange and refund policy across Bangladesh for unworn STYLEORA garments.',
    url: '/return-policy',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Return & Refund Policy | STYLEORA Bangladesh',
    description: 'Easy 7-day size exchange and refund policy across Bangladesh.',
  },
};

export default function ReturnPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-8 py-14 space-y-6 text-sm text-[#5C5B57] leading-relaxed">
      <div className="border-b border-[#E5E3DC] pb-6">
        <p className="text-[11px] uppercase tracking-[0.2em] mb-1">Client Care</p>
        <h1 className="font-editorial text-4xl text-[#141413] font-normal">Return & Refund Policy</h1>
      </div>
      <p>
        Unworn garments with original tags, labels, and packaging intact may be exchanged for a
        different size or returned for a refund within <strong>7 days</strong> of delivery across
        Bangladesh.
      </p>
      <ul className="list-disc pl-5 space-y-2">
        <li>Size exchanges inside Dhaka Metro are picked up directly by our delivery fleet.</li>
        <li>Refunds for prepaid bKash, Nagad, or card orders are processed within 5–7 working days.</li>
        <li>Cash on Delivery refunds are disbursed via bKash or Nagad transfer upon quality inspection.</li>
      </ul>
    </div>
  );
}
