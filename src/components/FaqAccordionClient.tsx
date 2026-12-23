'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { FaqEntry } from '@/lib/seo';

export function FaqAccordionClient({ faqs }: { faqs: FaqEntry[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="divide-y divide-[#E5E3DC] border-t border-b border-[#E5E3DC]">
      {faqs.map((item, idx) => {
        const open = openIdx === idx;
        return (
          <div key={item.q} className="py-4">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenIdx(open ? null : idx)}
              className="w-full flex items-center justify-between text-left gap-4 py-1 cursor-pointer"
            >
              <span className="text-base font-medium">{item.q}</span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
              />
            </button>
            {open ? <p className="text-sm text-[#5C5B57] leading-relaxed pt-3">{item.a}</p> : null}
          </div>
        );
      })}
    </div>
  );
}
