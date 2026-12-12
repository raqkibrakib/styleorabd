'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export function RouteProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);
  const timerRef = useRef<number | null>(null);

  const routeKey = `${pathname}?${searchParams.toString()}`;

  useEffect(() => {
    setNavigating(false);
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, [routeKey]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;

      const rawHref = anchor.getAttribute('href') || '';
      if (
        !rawHref ||
        rawHref.startsWith('#') ||
        rawHref.startsWith('mailto:') ||
        rawHref.startsWith('tel:') ||
        rawHref.startsWith('http://') ||
        rawHref.startsWith('https://')
      ) {
        return;
      }

      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (rawHref === currentUrl) return;

      setNavigating(true);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setNavigating(false);
      }, 6000);
    };

    document.addEventListener('click', handleClick, true);
    return () => {
      document.removeEventListener('click', handleClick, true);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!navigating) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 inset-x-0 z-[130] h-[3px] bg-white/25 overflow-hidden pointer-events-none no-print"
    >
      <div className="h-full w-2/3 bg-[#F9C823] animate-pulse rounded-r-full shadow-xs" />
    </div>
  );
}
