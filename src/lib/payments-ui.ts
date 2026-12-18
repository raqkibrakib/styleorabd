import { validateBangladeshPhone } from '@/lib/bangladesh';
import type { PaymentMethod, StoreSettings } from '@/types/fashion';

export interface PaymentMethodMeta {
  code: PaymentMethod;
  shortMark: string;
  label: string;
  labelBn: string;
  subtitle: string;
  subtitleBn: string;
  brandColor: string;
  accentBg: string;
  ussd?: string;
  isMfs: boolean;
  accountType?: string;
  accountTypeBn?: string;
}

export const PAYMENT_METHOD_CATALOG: Record<PaymentMethod, PaymentMethodMeta> = {
  cod: {
    code: 'cod',
    shortMark: 'COD',
    label: 'Cash on Delivery',
    labelBn: 'ক্যাশ অন ডেলিভারি',
    subtitle: 'Pay cash to rider when parcel arrives',
    subtitleBn: 'পণ্য হাতে পেয়ে রাইডারের কাছে নগদ টাকা দিন',
    brandColor: '#111827',
    accentBg: '#F3F4F6',
    isMfs: false,
  },
  bkash: {
    code: 'bkash',
    shortMark: 'bK',
    label: 'bKash',
    labelBn: 'বিকাশ (bKash)',
    subtitle: 'Send Money or Payment via bKash app / *247#',
    subtitleBn: 'বিকাশ অ্যাপ বা *247# থেকে দ্রুত পেমেন্ট করুন',
    brandColor: '#E2136E',
    accentBg: '#FCE7F1',
    ussd: '*247#',
    isMfs: true,
    accountType: 'Personal / Send Money',
    accountTypeBn: 'পার্সোনাল / সেন্ড মানি',
  },
  nagad: {
    code: 'nagad',
    shortMark: 'NG',
    label: 'Nagad',
    labelBn: 'নগদ (Nagad)',
    subtitle: 'Send Money via Nagad app / *167#',
    subtitleBn: 'নগদ অ্যাপ বা *167# থেকে সেন্ড মানি করুন',
    brandColor: '#F7941D',
    accentBg: '#FFF3E0',
    ussd: '*167#',
    isMfs: true,
    accountType: 'Personal / Send Money',
    accountTypeBn: 'পার্সোনাল / সেন্ড মানি',
  },
  rocket: {
    code: 'rocket',
    shortMark: 'RK',
    label: 'DBBL Rocket',
    labelBn: 'রকেট (Rocket)',
    subtitle: 'Send Money via Rocket app / *322#',
    subtitleBn: 'রকেট অ্যাপ বা *322# থেকে পেমেন্ট করুন',
    brandColor: '#8C3494',
    accentBg: '#F5EBF7',
    ussd: '*322#',
    isMfs: true,
    accountType: 'Personal (12-digit)',
    accountTypeBn: 'পার্সোনাল অ্যাকাউন্ট',
  },
  upay: {
    code: 'upay',
    shortMark: 'UP',
    label: 'Upay',
    labelBn: 'উপায় (Upay)',
    subtitle: 'Send Money via Upay app / *268#',
    subtitleBn: 'উপায় অ্যাপ বা *268# থেকে সেন্ড মানি করুন',
    brandColor: '#0068B5',
    accentBg: '#E6F2FB',
    ussd: '*268#',
    isMfs: true,
    accountType: 'Personal / Send Money',
    accountTypeBn: 'পার্সোনাল / সেন্ড মানি',
  },
  sslcommerz: {
    code: 'sslcommerz',
    shortMark: 'CARD',
    label: 'Card / SSLCommerz',
    labelBn: 'কার্ড / SSLCommerz',
    subtitle: 'Visa, Mastercard, AMEX & Net Banking',
    subtitleBn: 'ভিসা, মাস্টারকার্ড, অ্যামেক্স ও ইন্টারনেট ব্যাংকিং',
    brandColor: '#1E40AF',
    accentBg: '#EFF6FF',
    isMfs: false,
  },
};

export const PAYMENT_METHOD_ORDER: PaymentMethod[] = [
  'cod',
  'bkash',
  'nagad',
  'rocket',
  'upay',
  'sslcommerz',
];

export function isMfsPaymentMethod(method: PaymentMethod): boolean {
  return PAYMENT_METHOD_CATALOG[method].isMfs;
}

export function getPaymentMethodDisplayName(
  method: PaymentMethod,
  lang: 'en' | 'bn' = 'en'
): string {
  const meta = PAYMENT_METHOD_CATALOG[method];
  if (!meta) return method.toUpperCase();
  return lang === 'bn' ? meta.labelBn : meta.label;
}

export function getMerchantWalletNumber(
  method: PaymentMethod,
  settings?: Partial<StoreSettings> | null
): string {
  const fallback = (settings?.supportPhone || settings?.whatsappNumber || '01700000000').replace(
    /[^\d]/g,
    ''
  );
  const normalizedFallback = fallback.startsWith('880') ? `0${fallback.slice(3)}` : fallback;

  if (method === 'bkash') return settings?.bkashNumber?.trim() || normalizedFallback;
  if (method === 'nagad') return settings?.nagadNumber?.trim() || normalizedFallback;
  if (method === 'rocket') return settings?.rocketNumber?.trim() || normalizedFallback;
  if (method === 'upay') return settings?.upayNumber?.trim() || normalizedFallback;
  return '';
}

export function isPaymentMethodEnabled(
  method: PaymentMethod,
  settings?: Partial<StoreSettings> | null
): boolean {
  if (!settings) return true;
  if (method === 'cod') return settings.codEnabled !== false;
  if (method === 'bkash') return settings.bkashEnabled !== false;
  if (method === 'nagad') return settings.nagadEnabled !== false;
  if (method === 'rocket') return settings.rocketEnabled !== false;
  if (method === 'upay') return settings.upayEnabled !== false;
  if (method === 'sslcommerz') return settings.sslcommerzEnabled !== false;
  return false;
}

export function normalizeTrxId(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function validateManualMfsInput(
  method: PaymentMethod,
  senderPhone: string,
  trxId: string,
  lang: 'en' | 'bn' = 'en'
): { valid: boolean; normalizedPhone?: string; normalizedTrxId?: string; error?: string } {
  if (!isMfsPaymentMethod(method)) {
    return { valid: true };
  }

  const label = getPaymentMethodDisplayName(method, lang);
  const phoneCheck = validateBangladeshPhone(senderPhone.trim());
  if (!phoneCheck.valid) {
    return {
      valid: false,
      error:
        lang === 'bn'
          ? `সঠিক ${label} মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।`
          : `Enter a valid Bangladesh ${label} wallet number (e.g. 017XXXXXXXX).`,
    };
  }

  const cleanTrx = normalizeTrxId(trxId);
  if (cleanTrx.length < 6 || cleanTrx.length > 32) {
    return {
      valid: false,
      error:
        lang === 'bn'
          ? `${label} এর সঠিক Transaction ID (TrxID) লিখুন (কমপক্ষে ৬ অক্ষর)।`
          : `Enter a valid ${label} Transaction ID (TrxID, 6–32 characters).`,
    };
  }

  return {
    valid: true,
    normalizedPhone: phoneCheck.normalized,
    normalizedTrxId: cleanTrx,
  };
}
