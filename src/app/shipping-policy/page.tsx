import React from 'react';

export const metadata = {
  title: 'Shipping Policy | STYLEORA Bangladesh',
};

export default function ShippingPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-8 py-14 space-y-6 text-sm text-[#5C5B57] leading-relaxed">
      <div className="border-b border-[#E5E3DC] pb-6">
        <p className="text-[11px] uppercase tracking-[0.2em] mb-1">Nationwide Dispatch</p>
        <h1 className="font-editorial text-4xl text-[#141413] font-normal">Shipping Policy</h1>
      </div>
      <div className="border border-[#E5E3DC] divide-y divide-[#E5E3DC] text-[#141413]">
        <div className="p-4 flex justify-between">
          <span>Inside Dhaka Metro (24–48 Hours)</span>
          <span className="font-mono">৳70 (Free above ৳3,000)</span>
        </div>
        <div className="p-4 flex justify-between">
          <span>Dhaka Suburbs — Gazipur, Narayanganj, Savar (2–3 Days)</span>
          <span className="font-mono">৳100 (Free above ৳3,500)</span>
        </div>
        <div className="p-4 flex justify-between">
          <span>Outside Dhaka — All 64 Districts (3–5 Days)</span>
          <span className="font-mono">৳130 (Free above ৳4,500)</span>
        </div>
      </div>
      <p>
        All orders placed before 4:00 PM BST are packed and dispatched the same day from our Banani
        fulfillment center.
      </p>
    </div>
  );
}
