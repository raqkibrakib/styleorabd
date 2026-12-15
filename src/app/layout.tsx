import type { Metadata } from 'next';
import {
  Hind_Siliguri,
  JetBrains_Mono,
  Kaushan_Script,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from 'next/font/google';
import './globals.css';
import React, { Suspense } from 'react';
import Script from 'next/script';
import { StoreProvider } from '@/components/StoreProvider';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { CartDrawer } from '@/components/CartDrawer';
import { RouteProgress } from '@/components/RouteProgress';
import { AiStylistWidget } from '@/components/AiStylistWidget';

const kaushan = Kaushan_Script({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-script',
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-brand',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
});

const hind = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-hind',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'STYLEORA — Contemporary Fashion Store in Bangladesh',
  description:
    'Shop bold seasonal looks, menswear, womenswear, kids outfits, denim, and hand-embroidered Panjabis across Bangladesh with bKash, Nagad, SSLCommerz & Cash on Delivery.',
  openGraph: {
    title: 'STYLEORA — Contemporary Fashion Store in Bangladesh',
    description:
      'Meet your new season. Discover fresh looks for men, women, and kids delivered nationwide across Bangladesh.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="bn"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${kaushan.variable} ${playfair.variable} ${jakarta.variable} ${hind.variable} ${mono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen flex flex-col bg-white text-[#111827] overflow-x-hidden"
      >
        <Script id="styleora-early-lang" strategy="beforeInteractive">
          {`(function(){try{document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('[data-testid="lang-btn-en"],[data-testid="lang-btn-bn"],[data-testid="drawer-lang-en"],[data-testid="drawer-lang-bn"]'):null;if(!t)return;var id=t.getAttribute('data-testid')||'';var next=id.indexOf('en')!==-1?'en':'bn';window.__styleoraPendingLang=next;document.documentElement.lang=next;try{localStorage.setItem('styleora_lang_v1',next);}catch(_){}try{sessionStorage.setItem('styleora_lang_v1',next);}catch(_){}},true);}catch(_){}})();`}
        </Script>
        <StoreProvider>
          <Suspense fallback={null}>
            <RouteProgress />
          </Suspense>
          <Header />
          <CartDrawer />
          <main className="flex-1">{children}</main>
          <Footer />
          <AiStylistWidget />
        </StoreProvider>
      </body>
    </html>
  );
}
