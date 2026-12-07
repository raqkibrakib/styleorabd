import type { Metadata } from 'next';
import {
  Hind_Siliguri,
  JetBrains_Mono,
  Kaushan_Script,
  Plus_Jakarta_Sans,
} from 'next/font/google';
import './globals.css';
import { StoreProvider } from '@/components/StoreProvider';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { CartDrawer } from '@/components/CartDrawer';

const kaushan = Kaushan_Script({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-script',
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
      lang="en"
      className={`${kaushan.variable} ${jakarta.variable} ${hind.variable} ${mono.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-white text-[#111827] overflow-x-hidden">
        <StoreProvider>
          <Header />
          <CartDrawer />
          <main className="flex-1">{children}</main>
          <Footer />
        </StoreProvider>
      </body>
    </html>
  );
}
