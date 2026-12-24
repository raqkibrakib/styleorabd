import React from 'react';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms & Conditions | STYLEORA Bangladesh',
  description: 'Terms and conditions for shopping, payments, delivery, and promotions at STYLEORA Bangladesh.',
  keywords: ['STYLEORA terms', 'online shopping terms Bangladesh', 'terms and conditions BD'],
  alternates: { canonical: '/terms' },
  openGraph: {
    title: 'Terms & Conditions | STYLEORA Bangladesh',
    description: 'Terms and conditions for shopping, payments, delivery, and promotions at STYLEORA Bangladesh.',
    url: '/terms',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Terms & Conditions | STYLEORA Bangladesh',
    description: 'Terms and conditions for shopping at STYLEORA Bangladesh.',
  },
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-8 py-14 space-y-6 text-sm text-[#5C5B57] leading-relaxed">
      <div className="border-b border-[#E5E3DC] pb-6">
        <p className="text-[11px] uppercase tracking-[0.2em] mb-1">Legal</p>
        <h1 className="font-editorial text-4xl text-[#141413] font-normal">Terms & Conditions</h1>
      </div>
      <p>
        By browsing or placing an order on STYLEORA Bangladesh, you agree to provide accurate
        Bangladesh mobile contact details and delivery addresses so our riders can complete
        handover smoothly.
      </p>
      <p>
        All listed prices are in Bangladeshi Taka (৳ BDT). Promotional coupon codes apply subject to
        minimum purchase thresholds, validity dates, and eligible garment categories verified at
        checkout.
      </p>
      <p>
        STYLEORA reserves the right to cancel orders where inventory mismatches occur or fraudulent
        payment verification fails, issuing immediate refunds for any prepaid amount.
      </p>
    </div>
  );
}
