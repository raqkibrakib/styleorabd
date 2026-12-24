import React from 'react';
import type { Metadata } from 'next';
import { FaqAccordionClient } from '@/components/FaqAccordionClient';
import { JsonLd } from '@/components/JsonLd';
import {
  absoluteUrl,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  type FaqEntry,
  getSiteUrl,
} from '@/lib/seo';

const FAQS: FaqEntry[] = [
  {
    q: 'How fast do you deliver inside Dhaka and across Bangladesh?',
    a: 'Inside Dhaka Metro orders arrive within 24–48 hours (৳70, or free above ৳3,000). Gazipur, Narayanganj, and Savar take 2–3 business days (৳100). All other districts across Bangladesh take 3–5 business days (৳130).',
  },
  {
    q: 'Can I pay with Cash on Delivery, bKash, Nagad, or Cards?',
    a: 'Yes. Cash on Delivery is available across all 64 districts. Digital payments via bKash, Nagad, and Visa/Mastercard/AMEX via SSLCommerz work automatically whenever merchant credentials are active on your deployment.',
  },
  {
    q: 'How do size exchanges work if an item does not fit?',
    a: 'We offer a 7-day easy size exchange from your delivery date. Submit a request in your Account Dashboard under Returns & Exchanges and our rider will arrange a doorstep swap while tags remain intact.',
  },
  {
    q: 'Are kids clothes sized accurately for Bangladesh ages?',
    a: 'Yes. Our Kids, Boys, and Girls collections span sizes 2Y, 3Y, 4Y, 5Y, and 6Y with full chest, height, and waist measurements inside every product page Size Guide.',
  },
  {
    q: 'How can I track my order after checkout?',
    a: 'Visit Track Order in the top navigation and enter your Order Number (e.g. STY-BD-1002) along with the phone number or email placed on the order.',
  },
];

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  const title = 'Frequently Asked Questions | STYLEORA Bangladesh';
  const description =
    'Answers about delivery times, bKash/Nagad/COD payments, 7-day size exchanges, kids sizing, and live order tracking at STYLEORA Bangladesh.';
  const canonicalUrl = absoluteUrl('/faq', siteUrl);

  return {
    title,
    description,
    keywords: [
      'STYLEORA FAQ',
      'Bangladesh delivery time',
      'bKash Nagad COD payment',
      'return exchange policy Dhaka',
      'order tracking STYLEORA',
      'স্টাইলোরা প্রশ্নোত্তর',
    ],
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: 'STYLEORA',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default function FaqPage() {
  const siteUrl = getSiteUrl();

  return (
    <>
      <JsonLd data={buildFaqJsonLd(FAQS)} />
      <JsonLd
        data={buildBreadcrumbJsonLd(
          [
            { name: 'Home', path: '/' },
            { name: 'FAQ', path: '/faq' },
          ],
          siteUrl
        )}
      />
      <div className="mx-auto max-w-3xl px-4 sm:px-8 py-14 space-y-8">
        <div className="border-b border-[#E5E3DC] pb-6">
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#5C5B57] mb-1">Help Center</p>
          <h1 className="font-editorial text-4xl font-normal">Frequently Asked Questions</h1>
        </div>

        <FaqAccordionClient faqs={FAQS} />
      </div>
    </>
  );
}
