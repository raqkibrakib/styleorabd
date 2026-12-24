import React from 'react';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | STYLEORA Bangladesh',
  description: 'How STYLEORA protects your order, account, and payment privacy across Bangladesh.',
  keywords: ['STYLEORA privacy policy', 'secure shopping Bangladesh', 'data protection BD'],
  alternates: { canonical: '/privacy-policy' },
  openGraph: {
    title: 'Privacy Policy | STYLEORA Bangladesh',
    description: 'How STYLEORA protects your order, account, and payment privacy across Bangladesh.',
    url: '/privacy-policy',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Privacy Policy | STYLEORA Bangladesh',
    description: 'How STYLEORA protects your order and account privacy.',
  },
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-8 py-14 space-y-6 text-sm text-[#5C5B57] leading-relaxed">
      <div className="border-b border-[#E5E3DC] pb-6">
        <p className="text-[11px] uppercase tracking-[0.2em] mb-1">Legal</p>
        <h1 className="font-editorial text-4xl text-[#141413] font-normal">Privacy Policy</h1>
      </div>
      <p>
        STYLEORA collects only the personal information required to process your fashion orders,
        verify delivery across Bangladesh, and provide customer support (name, mobile number,
        delivery address, and email address).
      </p>
      <p>
        Authentication sessions are secured with HttpOnly cookies and encrypted passwords. Payment
        card and MFS credentials are processed exclusively through official gateway endpoints and
        never stored in plaintext on STYLEORA servers.
      </p>
      <p>
        To request deletion or export of your personal account records, email{' '}
        <span className="text-[#141413] font-medium">care@styleora.bd</span>.
      </p>
    </div>
  );
}
