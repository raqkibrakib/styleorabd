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
import { JsonLd } from '@/components/JsonLd';
import { AnalyticsScripts } from '@/components/AnalyticsScripts';
import {
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  getSiteUrl,
} from '@/lib/seo';
import { resolveEffectiveSeoConfig } from '@/lib/seo-integrations';
import { getStoreDb } from '@/lib/server/store';

export const dynamic = 'force-dynamic';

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

const DEFAULT_TITLE = 'STYLEORA — Contemporary Fashion Store in Bangladesh';
const DEFAULT_DESCRIPTION =
  'Shop seasonal menswear, womenswear, kids outfits, denim, and hand-embroidered Panjabis across Bangladesh with bKash, Nagad, Cards & Cash on Delivery.';

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  const settings = getStoreDb().settings;
  const effective = resolveEffectiveSeoConfig(settings);
  const title = (settings?.seoTitle || '').trim() || DEFAULT_TITLE;
  const description = (settings?.seoDescription || '').trim() || DEFAULT_DESCRIPTION;

  const verificationOther: Record<string, string> = {};
  if (effective.bingVerificationCode) {
    verificationOther['msvalidate.01'] = effective.bingVerificationCode;
  }

  const hasVerification =
    Boolean(effective.googleVerificationCode) ||
    Boolean(effective.yandexVerificationCode) ||
    Object.keys(verificationOther).length > 0;

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: title,
      template: '%s',
    },
    description,
    keywords: [
      'STYLEORA',
      'fashion store Bangladesh',
      'online clothing shop Dhaka',
      'Panjabi Bangladesh',
      'menswear Dhaka',
      'womenswear Bangladesh',
      'kids wear Bangladesh',
      'অনলাইন ফ্যাশন শপ বাংলাদেশ',
      'পাঞ্জাবি ঢাকা',
    ],
    alternates: {
      canonical: '/',
    },
    robots: {
      index: effective.robotsIndexEnabled,
      follow: effective.robotsIndexEnabled,
      googleBot: {
        index: effective.robotsIndexEnabled,
        follow: effective.robotsIndexEnabled,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
    openGraph: {
      title,
      description,
      url: siteUrl,
      siteName: settings?.brandName || 'STYLEORA',
      locale: 'bn_BD',
      alternateLocale: ['en_US'],
      type: 'website',
      images: [
        {
          url: '/opengraph-image',
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/twitter-image'],
    },
    verification: hasVerification
      ? {
          google: effective.googleVerificationCode || undefined,
          yandex: effective.yandexVerificationCode || undefined,
          other: Object.keys(verificationOther).length > 0 ? verificationOther : undefined,
        }
      : undefined,
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const siteUrl = getSiteUrl();
  const effective = resolveEffectiveSeoConfig(getStoreDb().settings);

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
        <AnalyticsScripts
          gaMeasurementId={effective.gaMeasurementId}
          gtmId={effective.gtmId}
          metaPixelId={effective.metaPixelId}
        />
        <JsonLd data={buildOrganizationJsonLd(siteUrl)} />
        <JsonLd data={buildWebSiteJsonLd(siteUrl)} />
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
