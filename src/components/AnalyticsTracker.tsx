'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

const VISITOR_KEY = 'styleora_vid_v1';
const IGNORED_PREFIXES = ['/admin', '/delivery', '/api', '/auth'];

function getVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_KEY);
    if (existing && existing.length >= 8) return existing;
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(VISITOR_KEY, created);
    return created;
  } catch {
    return '';
  }
}

function sendEvent(payload: Record<string, unknown>) {
  try {
    const body = JSON.stringify(payload);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      const sent = navigator.sendBeacon('/api/analytics/track', blob);
      if (sent) return;
    }
    void fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Non-blocking telemetry
  }
}

export function AnalyticsTracker({ gaMeasurementId }: { gaMeasurementId?: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedRef = useRef<string>('');
  const lastSearchRef = useRef<string>('');

  useEffect(() => {
    if (!pathname) return;
    if (IGNORED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
      return;
    }

    const search = searchParams?.toString() || '';
    const fullKey = `${pathname}?${search}`;
    if (lastTrackedRef.current === fullKey) return;
    lastTrackedRef.current = fullKey;

    const utmSource = searchParams?.get('utm_source') || '';
    const clientId = getVisitorId();

    sendEvent({
      type: 'page_view',
      path: pathname,
      referrer: typeof document !== 'undefined' ? document.referrer : '',
      utmSource,
      clientId,
    });

    // Track storefront search queries separately
    if (pathname === '/search') {
      const q = (searchParams?.get('q') || '').trim();
      if (q.length >= 2 && lastSearchRef.current !== q.toLowerCase()) {
        lastSearchRef.current = q.toLowerCase();
        sendEvent({
          type: 'search',
          path: '/search',
          searchQuery: q,
          clientId,
        });
      }
    }

    // Forward SPA navigation to GA4 / Meta Pixel if loaded
    try {
      if (gaMeasurementId && typeof window.gtag === 'function') {
        window.gtag('config', gaMeasurementId, {
          page_path: search ? `${pathname}?${search}` : pathname,
        });
      }
      if (typeof window.fbq === 'function') {
        window.fbq('track', 'PageView');
      }
    } catch {
      // Ignore third-party script blockers
    }
  }, [pathname, searchParams, gaMeasurementId]);

  return null;
}
