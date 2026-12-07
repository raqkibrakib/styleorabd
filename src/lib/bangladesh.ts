import type { Lang, OrderStatus } from '@/types/fashion';

export const BANGLADESH_DISTRICTS = [
  'Dhaka',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Rangpur',
  'Mymensingh',
  'Gazipur',
  'Narayanganj',
  'Cumilla',
  'Bogura',
  'Cox’s Bazar',
  'Jashore',
  'Narsingdi',
  'Tangail',
  'Feni',
  'Noakhali',
  'Dinajpur',
  'Kushtia',
  'Pabna',
  'Faridpur',
  'Savar',
] as const;

export const DHAKA_AREAS = [
  'Banani',
  'Gulshan 1',
  'Gulshan 2',
  'Dhanmondi',
  'Uttara',
  'Mirpur 10',
  'Mirpur DOHS',
  'Bashundhara R/A',
  'Mohammadpur',
  'Badda',
  'Baridhara',
  'Mohakhali',
  'Motijheel',
  'Wari',
  'Khilgaon',
  'Rampura',
  'Banasree',
  'Lalmatia',
  'Shyamoli',
  'Farmgate',
] as const;

export const STANDARD_COLORS = [
  { name: 'Black', hex: '#141413' },
  { name: 'White', hex: '#FAF9F6' },
  { name: 'Red', hex: '#9F1239' },
  { name: 'Blue', hex: '#1D4ED8' },
  { name: 'Green', hex: '#2F4F3E' },
  { name: 'Pink', hex: '#DB2777' },
  { name: 'Beige', hex: '#D6CBB8' },
  { name: 'Olive', hex: '#4B5320' },
  { name: 'Navy', hex: '#1E293B' },
  { name: 'Charcoal', hex: '#374151' },
] as const;

export const ADULT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'] as const;
export const KIDS_SIZES = ['2Y', '3Y', '4Y', '5Y', '6Y'] as const;

export function toBengaliDigits(input: string | number): string {
  const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(input).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

export function formatBdt(amount: number, lang: Lang = 'en'): string {
  const rounded = Math.round(Number(amount) || 0);
  const formatted = rounded.toLocaleString('en-US');
  return lang === 'bn' ? `৳${toBengaliDigits(formatted)}` : `৳${formatted}`;
}

export function validateBangladeshPhone(phone: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const cleaned = phone.replace(/[\s\-()]/g, '').trim();
  const match = cleaned.match(/^(?:\+?88)?(01[3-9]\d{8})$/);
  if (!match) {
    return {
      valid: false,
      normalized: cleaned,
      error: 'Enter a valid 11-digit Bangladesh mobile number (e.g. 01712345678 or +8801712345678).',
    };
  }
  return {
    valid: true,
    normalized: `+88${match[1]}`,
  };
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { en: string; bn: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  pending: { en: 'Pending', bn: 'অপেক্ষমান', tone: 'warning' },
  confirmed: { en: 'Confirmed', bn: 'নিশ্চিত', tone: 'info' },
  processing: { en: 'Processing', bn: 'প্রস্তুত হচ্ছে', tone: 'info' },
  packed: { en: 'Packed', bn: 'প্যাকড', tone: 'info' },
  ready_for_shipment: { en: 'Ready for Shipment', bn: 'শিপমেন্টের জন্য প্রস্তুত', tone: 'info' },
  shipped: { en: 'Shipped', bn: 'শিপ করা হয়েছে', tone: 'info' },
  out_for_delivery: { en: 'Out for Delivery', bn: 'ডেলিভারির পথে', tone: 'warning' },
  delivered: { en: 'Delivered', bn: 'ডেলিভারি সম্পন্ন', tone: 'success' },
  cancelled: { en: 'Cancelled', bn: 'বাতিল', tone: 'danger' },
  returned: { en: 'Returned', bn: 'ফেরত', tone: 'neutral' },
  refunded: { en: 'Refunded', bn: 'রিফান্ড সম্পন্ন', tone: 'neutral' },
};

export const ORDER_STATUS_SEQUENCE: OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'packed',
  'ready_for_shipment',
  'shipped',
  'out_for_delivery',
  'delivered',
];

export const SIZE_GUIDE_ADULT = [
  { size: 'XS', chest: '36"', length: '26.5"', shoulder: '16.5"', waist: '28"' },
  { size: 'S', chest: '38"', length: '27.5"', shoulder: '17.2"', waist: '30"' },
  { size: 'M', chest: '40"', length: '28.5"', shoulder: '18.0"', waist: '32"' },
  { size: 'L', chest: '42"', length: '29.5"', shoulder: '18.8"', waist: '34"' },
  { size: 'XL', chest: '44"', length: '30.5"', shoulder: '19.5"', waist: '36"' },
  { size: 'XXL', chest: '46"', length: '31.5"', shoulder: '20.2"', waist: '38"' },
  { size: 'XXXL', chest: '48"', length: '32.0"', shoulder: '21.0"', waist: '40"' },
];

export const SIZE_GUIDE_KIDS = [
  { size: '2Y', age: '1.5 - 2.5 yrs', height: '86 - 92 cm', chest: '21"', waist: '19.5"' },
  { size: '3Y', age: '2.5 - 3.5 yrs', height: '92 - 98 cm', chest: '22"', waist: '20.5"' },
  { size: '4Y', age: '3.5 - 4.5 yrs', height: '98 - 104 cm', chest: '23"', waist: '21.0"' },
  { size: '5Y', age: '4.5 - 5.5 yrs', height: '104 - 110 cm', chest: '24"', waist: '21.5"' },
  { size: '6Y', age: '5.5 - 6.5 yrs', height: '110 - 116 cm', chest: '25"', waist: '22.0"' },
];

export const UI_COPY = {
  en: {
    newArrivals: 'New Arrivals',
    bestSellers: 'Best Sellers',
    trending: 'Trending',
    men: 'Men',
    women: 'Women',
    kids: 'Kids',
    allProducts: 'Shop All',
    searchPlaceholder: 'Search shirts, panjabi, denim, dresses...',
    addToBag: 'Add to Bag',
    buyNow: 'Buy Now',
    outOfStock: 'Out of Stock',
    inStock: 'In Stock',
    trackOrder: 'Track Order',
    account: 'Account',
    wishlist: 'Wishlist',
    bag: 'Bag',
    checkout: 'Proceed to Checkout',
  },
  bn: {
    newArrivals: 'নতুন কালেকশন',
    bestSellers: 'বেস্ট সেলার',
    trending: 'ট্রেন্ডিং',
    men: 'পুরুষ',
    women: 'নারী',
    kids: 'শিশু',
    allProducts: 'সব পোশাক',
    searchPlaceholder: 'শার্ট, পাঞ্জাবি, ডেনিম বা ড্রেস খুঁজুন...',
    addToBag: 'ব্যাগে যোগ করুন',
    buyNow: 'এখনই কিনুন',
    outOfStock: 'স্টক শেষ',
    inStock: 'স্টকে আছে',
    trackOrder: 'অর্ডার ট্র্যাক',
    account: 'অ্যাকাউন্ট',
    wishlist: 'উইশলিস্ট',
    bag: 'ব্যাগ',
    checkout: 'চেকআউট করুন',
  },
} as const;
