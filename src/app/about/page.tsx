import React from 'react';
import Link from 'next/link';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About Us | STYLEORA Bangladesh',
  description: 'Learn about STYLEORA Dhaka Atelier — contemporary apparel crafted in Bangladesh.',
  keywords: ['About STYLEORA', 'Dhaka fashion brand', 'Bangladeshi apparel atelier', 'স্টাইলোরা বাংলাদেশ'],
  alternates: { canonical: '/about' },
  openGraph: {
    title: 'About Us | STYLEORA Bangladesh',
    description: 'Learn about STYLEORA Dhaka Atelier — contemporary apparel crafted in Bangladesh.',
    url: '/about',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'About Us | STYLEORA Bangladesh',
    description: 'Learn about STYLEORA Dhaka Atelier — contemporary apparel crafted in Bangladesh.',
  },
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-8 py-14 space-y-10">
      <div className="border-b border-[#E5E3DC] pb-8 space-y-3">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#5C5B57]">Our Atelier</p>
        <h1 className="font-editorial text-4xl sm:text-5xl font-normal">
          Contemporary Fashion Crafted in Bangladesh
        </h1>
        <p className="text-base text-[#5C5B57] leading-relaxed max-w-2xl">
          Founded in Dhaka, STYLEORA brings together Bangladesh’s master textile weavers, modern
          pattern makers, and timeless minimalist silhouettes for women, men, and children.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        <img
          src="/images/fashion_women_atelier.jpg"
          alt="STYLEORA Dhaka Atelier"
          className="aspect-[3/4] w-full object-cover bg-[#F4F3EF]"
        />
        <div className="space-y-4 text-sm text-[#5C5B57] leading-relaxed">
          <h2 className="font-editorial text-2xl text-[#141413]">Single-Store Quality Control</h2>
          <p>
            Unlike crowded multi-vendor marketplaces, every single garment on STYLEORA is designed,
            sourced, quality-inspected, and dispatched directly from our central Dhaka atelier.
          </p>
          <p>
            From 220 GSM extra-long staple cotton tees and enzyme-washed Oxford shirts to
            hand-embroidered cotton-silk Panjabis and GOTS organic kids sets, each piece is built
            for tropical breathability and enduring drape.
          </p>
          <div className="pt-2">
            <Link
              href="/shop"
              className="inline-block bg-[#141413] text-white px-6 py-3 text-xs uppercase tracking-wider font-semibold"
            >
              Explore All Collections
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
