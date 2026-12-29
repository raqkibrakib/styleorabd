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
  'Mirpur 1',
  'Mirpur 12',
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
  'Tejgaon',
  'Shahbagh',
  'Nikunja',
  'Khilkhet',
  'Malibagh',
  'Moghbazar',
  'Kalabagan',
  'Agargaon',
  'Kallyanpur',
  'Jatrabari',
  'Lalbagh',
  'Azimpur',
  'Kuril',
  'Kuratoli',
  'Vatara',
  'Niketon',
  'Old Dhaka',
  'Keraniganj',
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

export interface DeliveryHubPoint {
  id: string;
  district: string;
  area: string;
  nameEn: string;
  nameBn: string;
  addressEn: string;
  addressBn: string;
  etaEn: string;
  etaBn: string;
  feeBdt: number;
  lat: number;
  lng: number;
  isFlagship?: boolean;
}

export const BANGLADESH_DELIVERY_HUBS: DeliveryHubPoint[] = [
  {
    id: 'banani-flagship',
    district: 'Dhaka',
    area: 'Banani',
    nameEn: 'Banani Online Dispatch Hub',
    nameBn: 'বনানী অনলাইন ডিসপ্যাচ ও কুরিয়ার হাব',
    addressEn: 'Online Dispatch Zone, Banani, Dhaka 1213',
    addressBn: 'অনলাইন ডিসপ্যাচ জোন, বনানী, ঢাকা ১২১৩',
    etaEn: '24H Express Home Delivery',
    etaBn: '২৪ ঘণ্টা এক্সপ্রেস হোম ডেলিভারি',
    feeBdt: 70,
    lat: 23.7937,
    lng: 90.4066,
    isFlagship: true,
  },
  {
    id: 'gulshan-hub',
    district: 'Dhaka',
    area: 'Gulshan 2',
    nameEn: 'Gulshan Same-Day Express Rider Point',
    nameBn: 'গুলশান ২ সেম-ডে রাইডার হাব',
    addressEn: 'Road 71, Gulshan 2 Circle, Dhaka 1212',
    addressBn: 'রোড ৭১, গুলশান ২ সার্কেল, ঢাকা ১২১২',
    etaEn: 'Same-Day / 24H Delivery',
    etaBn: 'সেম-ডে / ২৪ ঘণ্টায় ডেলিভারি',
    feeBdt: 70,
    lat: 23.7925,
    lng: 90.4175,
  },
  {
    id: 'dhanmondi-hub',
    district: 'Dhaka',
    area: 'Dhanmondi',
    nameEn: 'Dhanmondi 27 Express Drop Point',
    nameBn: 'ধানমন্ডি ২৭ এক্সপ্রেস ডেলিভারি পয়েন্ট',
    addressEn: 'Road 27 (Old), Dhanmondi, Dhaka 1209',
    addressBn: 'রোড ২৭, ধানমন্ডি, ঢাকা ১২০৯',
    etaEn: '24–36H Dhaka Metro Dispatch',
    etaBn: '২৪–৩৬ ঘণ্টায় ঢাকা ডেলিভারি',
    feeBdt: 70,
    lat: 23.7461,
    lng: 90.3742,
  },
  {
    id: 'uttara-hub',
    district: 'Dhaka',
    area: 'Uttara',
    nameEn: 'Uttara Sector 7 Dispatch Hub',
    nameBn: 'উত্তরা সেক্টর ৭ ডিসপ্যাচ হাব',
    addressEn: 'Sector 7, Jasimuddin Road, Uttara, Dhaka 1230',
    addressBn: 'সেক্টর ৭, জসীমউদ্দিন রোড, উত্তরা, ঢাকা ১২৩০',
    etaEn: '24–48H Dhaka North Delivery',
    etaBn: '২৪–৪৮ ঘণ্টায় উত্তরা ডেলিভারি',
    feeBdt: 70,
    lat: 23.8759,
    lng: 90.3795,
  },
  {
    id: 'mirpur-hub',
    district: 'Dhaka',
    area: 'Mirpur 10',
    nameEn: 'Mirpur 10 Roundabout Courier Hub',
    nameBn: 'মিরপুর ১০ কুরিয়ার হাব',
    addressEn: 'Mirpur 10 Circle, Dhaka 1216',
    addressBn: 'মিরপুর ১০ গোলচত্বর, ঢাকা ১২১৬',
    etaEn: '24–48H Dhaka Dispatch',
    etaBn: '২৪–৪৮ ঘণ্টায় মিরপুর ডেলিভারি',
    feeBdt: 70,
    lat: 23.8042,
    lng: 90.3667,
  },
  {
    id: 'chattogram-hub',
    district: 'Chattogram',
    area: 'GEC Circle',
    nameEn: 'Chattogram GEC Circle Regional Hub',
    nameBn: 'চট্টগ্রাম জিইসি আঞ্চলিক হাব',
    addressEn: 'GEC Circle, Nasirabad, Chattogram',
    addressBn: 'জিইসি মোড়, নাসিরাবাদ, চট্টগ্রাম',
    etaEn: '2–3 Days Nationwide Courier',
    etaBn: '২–৩ দিনে চট্টগ্রাম কুরিয়ার',
    feeBdt: 130,
    lat: 22.3569,
    lng: 91.7832,
  },
  {
    id: 'sylhet-hub',
    district: 'Sylhet',
    area: 'Zindabazar',
    nameEn: 'Sylhet Zindabazar Regional Hub',
    nameBn: 'সিলেট জিন্দাবাজার আঞ্চলিক হাব',
    addressEn: 'Zindabazar Point, Sylhet 3100',
    addressBn: 'জিন্দাবাজার পয়েন্ট, সিলেট ৩১০০',
    etaEn: '2–4 Days Nationwide Courier',
    etaBn: '২–৪ দিনে সিলেট কুরিয়ার',
    feeBdt: 130,
    lat: 24.8949,
    lng: 91.8687,
  },
];

const DISTRICT_COORDS: Record<string, { lat: number; lng: number }> = {
  dhaka: { lat: 23.7937, lng: 90.4066 },
  chattogram: { lat: 22.3569, lng: 91.7832 },
  sylhet: { lat: 24.8949, lng: 91.8687 },
  rajshahi: { lat: 24.3745, lng: 88.6042 },
  khulna: { lat: 22.8456, lng: 89.5403 },
  barishal: { lat: 22.701, lng: 90.3535 },
  rangpur: { lat: 25.7439, lng: 89.2752 },
  mymensingh: { lat: 24.7471, lng: 90.4203 },
  gazipur: { lat: 24.0023, lng: 90.4264 },
  narayanganj: { lat: 23.6238, lng: 90.5 },
  cumilla: { lat: 23.4607, lng: 91.1809 },
  bogura: { lat: 24.8465, lng: 89.3773 },
  "cox's bazar": { lat: 21.4272, lng: 92.0058 },
  'cox’s bazar': { lat: 21.4272, lng: 92.0058 },
  jashore: { lat: 23.1634, lng: 89.2182 },
  narsingdi: { lat: 23.9322, lng: 90.7154 },
  tangail: { lat: 24.2513, lng: 89.9167 },
  feni: { lat: 23.0159, lng: 91.3976 },
  noakhali: { lat: 22.8696, lng: 91.0994 },
  dinajpur: { lat: 25.6217, lng: 88.6355 },
  kushtia: { lat: 23.9013, lng: 89.1205 },
  pabna: { lat: 24.0064, lng: 89.2372 },
  faridpur: { lat: 23.6071, lng: 89.8429 },
  manikganj: { lat: 23.8617, lng: 90.0003 },
  munshiganj: { lat: 23.5422, lng: 90.5305 },
  brahmanbaria: { lat: 23.9571, lng: 91.1119 },
  chandpur: { lat: 23.2333, lng: 90.6713 },
  kishoreganj: { lat: 24.4449, lng: 90.7766 },
  jamalpur: { lat: 24.9375, lng: 89.9378 },
  sirajganj: { lat: 24.4534, lng: 89.7007 },
  satkhira: { lat: 22.7185, lng: 89.0705 },
  patuakhali: { lat: 22.3596, lng: 90.3299 },
  habiganj: { lat: 24.3749, lng: 91.4155 },
  moulvibazar: { lat: 24.4829, lng: 91.7774 },
  sunamganj: { lat: 25.0658, lng: 91.395 },
  chapainawabganj: { lat: 24.5965, lng: 88.2775 },
  natore: { lat: 24.4206, lng: 89.0003 },
  naogaon: { lat: 24.7936, lng: 88.9318 },
  joypurhat: { lat: 25.0968, lng: 89.0227 },
  gaibandha: { lat: 25.3288, lng: 89.5281 },
  kurigram: { lat: 25.8054, lng: 89.6362 },
  lalmonirhat: { lat: 25.9923, lng: 89.2847 },
  nilphamari: { lat: 25.9318, lng: 88.856 },
  panchagarh: { lat: 26.3411, lng: 88.5542 },
  thakurgaon: { lat: 26.0337, lng: 88.4617 },
  sherpur: { lat: 25.0205, lng: 90.0153 },
  netrokona: { lat: 24.871, lng: 90.7279 },
  gopalganj: { lat: 23.0051, lng: 89.8266 },
  madaripur: { lat: 23.1641, lng: 90.1897 },
  shariatpur: { lat: 23.2423, lng: 90.4348 },
  rajbari: { lat: 23.7574, lng: 89.6445 },
  chuadanga: { lat: 23.6402, lng: 88.8418 },
  meherpur: { lat: 23.7622, lng: 88.6318 },
  jhenaidah: { lat: 23.5448, lng: 89.1539 },
  magura: { lat: 23.4873, lng: 89.4199 },
  narail: { lat: 23.1725, lng: 89.5127 },
  bagerhat: { lat: 22.6516, lng: 89.7859 },
  pirojpur: { lat: 22.5841, lng: 89.972 },
  jhalokathi: { lat: 22.6406, lng: 90.1987 },
  bhola: { lat: 22.6859, lng: 90.6482 },
  barguna: { lat: 22.1592, lng: 90.1256 },
  lakshmipur: { lat: 22.9425, lng: 90.8412 },
  bandarban: { lat: 22.1953, lng: 92.2184 },
  khagrachhari: { lat: 23.1193, lng: 91.9847 },
  rangamati: { lat: 22.7324, lng: 92.2985 },
  savar: { lat: 23.8583, lng: 90.2667 },
};

const NON_DHAKA_SUBANCHORS: Array<{ district: string; lat: number; lng: number }> = [
  { district: 'Gazipur', lat: 23.8975, lng: 90.4027 }, // Tongi
  { district: 'Gazipur', lat: 23.951, lng: 90.382 }, // Board Bazar / Gazipur South
  { district: 'Savar', lat: 23.903, lng: 90.324 }, // Ashulia
  { district: 'Savar', lat: 23.797, lng: 90.267 }, // Hemayetpur
  { district: 'Narayanganj', lat: 23.686, lng: 90.515 }, // Siddhirganj / Signboard East
];

const DHAKA_NEIGHBORHOOD_ENTRIES: Array<{
  key: string;
  label: string;
  bn?: string;
  aliases?: string[];
  lat: number;
  lng: number;
}> = [
  { key: 'banani', label: 'Banani', bn: 'বনানী', lat: 23.7937, lng: 90.4066 },
  { key: 'gulshan 1', label: 'Gulshan 1', bn: 'গুলশান ১', lat: 23.7806, lng: 90.4167 },
  { key: 'gulshan 2', label: 'Gulshan 2', bn: 'গুলশান ২', lat: 23.7925, lng: 90.4175 },
  { key: 'dhanmondi', label: 'Dhanmondi', bn: 'ধানমন্ডি', lat: 23.7461, lng: 90.3742 },
  { key: 'uttara', label: 'Uttara', bn: 'উত্তরা', aliases: ['uttora'], lat: 23.8679, lng: 90.4002 },
  { key: 'uttara sector 12', label: 'Uttara Sector 12', bn: 'উত্তরা সেক্টর ১২', lat: 23.8759, lng: 90.3795 },
  { key: 'mirpur 10', label: 'Mirpur 10', bn: 'মিরপুর ১০', lat: 23.8042, lng: 90.3667 },
  { key: 'mirpur 1', label: 'Mirpur 1', bn: 'মিরপুর ১', lat: 23.7956, lng: 90.3537 },
  { key: 'mirpur 12', label: 'Mirpur 12', bn: 'মিরপুর ১২', lat: 23.8282, lng: 90.3641 },
  { key: 'mirpur dohs', label: 'Mirpur DOHS', bn: 'মিরপুর ডিওএইচএস', lat: 23.8371, lng: 90.3694 },
  { key: 'bashundhara r/a', label: 'Bashundhara R/A', bn: 'বসুন্ধরা আবাসিক এলাকা', aliases: ['basundhara', 'bashundhara gate'], lat: 23.8191, lng: 90.4526 },
  { key: 'mohammadpur', label: 'Mohammadpur', bn: 'মোহাম্মদপুর', aliases: ['mohammad pur'], lat: 23.7662, lng: 90.3589 },
  { key: 'badda', label: 'Badda', bn: 'বাড্ডা', lat: 23.7805, lng: 90.4267 },
  { key: 'baridhara', label: 'Baridhara', bn: 'বারিধারা', lat: 23.8035, lng: 90.4235 },
  { key: 'mohakhali', label: 'Mohakhali', bn: 'মহাখালী', lat: 23.7778, lng: 90.4057 },
  { key: 'motijheel', label: 'Motijheel', bn: 'মতিঝিল', lat: 23.733, lng: 90.4172 },
  { key: 'wari', label: 'Wari', bn: 'ওয়ারী', lat: 23.7191, lng: 90.4192 },
  { key: 'khilgaon', label: 'Khilgaon', bn: 'খিলগাঁও', lat: 23.7519, lng: 90.4262 },
  { key: 'rampura', label: 'Rampura', bn: 'রামপুরা', lat: 23.7614, lng: 90.4209 },
  { key: 'banasree', label: 'Banasree', bn: 'বনশ্রী', lat: 23.7619, lng: 90.4337 },
  { key: 'lalmatia', label: 'Lalmatia', bn: 'লালমাটিয়া', lat: 23.7568, lng: 90.3696 },
  { key: 'shyamoli', label: 'Shyamoli', bn: 'শ্যামলী', lat: 23.7745, lng: 90.3652 },
  { key: 'farmgate', label: 'Farmgate', bn: 'ফার্মগেট', lat: 23.7561, lng: 90.3872 },
  { key: 'jatrabari', label: 'Jatrabari', bn: 'যাত্রাবাড়ী', lat: 23.7104, lng: 90.4352 },
  { key: 'lalbagh', label: 'Lalbagh', bn: 'লালবাগ', lat: 23.7189, lng: 90.3881 },
  { key: 'azimpur', label: 'Azimpur', bn: 'আজিমপুর', lat: 23.7294, lng: 90.3853 },
  { key: 'shahbagh', label: 'Shahbagh', bn: 'শাহবাগ', lat: 23.7389, lng: 90.3958 },
  { key: 'tejgaon', label: 'Tejgaon', bn: 'তেজগাঁও', lat: 23.7603, lng: 90.3932 },
  { key: 'nikunja', label: 'Nikunja', bn: 'নিকুঞ্জ', aliases: ['nikunjo', 'nikunja 1', 'nikunja 2'], lat: 23.8318, lng: 90.4178 },
  {
    key: 'saad musa',
    label: 'Saad Musa (Kuril)',
    bn: 'সাদ মুসা (কুড়িল / নিকুঞ্জ ১)',
    aliases: [
      'sad musa',
      'saad musa',
      'sadmusa',
      'saadmusa',
      'saad musa city center',
      'sad musa city center',
      'সাআদ মুসা',
      'সাদ মুসা',
    ],
    lat: 23.818,
    lng: 90.42,
  },
  {
    key: 'kuril',
    label: 'Kuril',
    bn: 'কুড়িল / বিশ্বরোড',
    aliases: [
      'kuril biswa road',
      'kuril biswaroad',
      'kuril bishwaroad',
      'kuril bishwa road',
      'kuril chowrasta',
      'kuril flyover',
      'kuril road',
      'কুড়িল',
      'কুড়িল',
      'কুড়িল বিশ্বরোড',
      'কুড়িল বিশ্বরোড',
      'কুড়িল ফ্লাইওভার',
      'কুড়িল ফ্লাইওভার',
    ],
    lat: 23.8194,
    lng: 90.4206,
  },
  { key: 'kuratoli', label: 'Kuratoli', bn: 'কুরাতলি', aliases: ['kuratuli', 'kuratoli bazar'], lat: 23.8205, lng: 90.423 },
  { key: 'khilkhet', label: 'Khilkhet', bn: 'খিলক্ষেত', lat: 23.8315, lng: 90.4242 },
  { key: 'vatara', label: 'Vatara', bn: 'ভাটারা', aliases: ['bhatara', 'nadda', 'notun bazar'], lat: 23.7979, lng: 90.4268 },
  { key: 'niketon', label: 'Niketon', bn: 'নিকেতন', lat: 23.7745, lng: 90.4119 },
  { key: 'paltan', label: 'Paltan', bn: 'পল্টন', lat: 23.7362, lng: 90.4119 },
  { key: 'mugda', label: 'Mugda', bn: 'মুগদা', lat: 23.7297, lng: 90.4328 },
  { key: 'malibagh', label: 'Malibagh', bn: 'মালিবাগ', lat: 23.7486, lng: 90.4116 },
  { key: 'moghbazar', label: 'Moghbazar', bn: 'মগবাজার', lat: 23.7493, lng: 90.4036 },
  { key: 'kalabagan', label: 'Kalabagan', bn: 'কলাবাগান', lat: 23.7468, lng: 90.3806 },
  { key: 'agargaon', label: 'Agargaon', bn: 'আগারগাঁও', lat: 23.7783, lng: 90.3788 },
  { key: 'kallyanpur', label: 'Kallyanpur', bn: 'কল্যাণপুর', lat: 23.7794, lng: 90.3612 },
  { key: 'old dhaka', label: 'Old Dhaka', bn: 'পুরান ঢাকা', lat: 23.7109, lng: 90.4074 },
  { key: 'keraniganj', label: 'Keraniganj', bn: 'কেরানীগঞ্জ', lat: 23.694, lng: 90.354 },
];

export const DHAKA_AREA_COORDS: Record<string, { lat: number; lng: number }> = Object.fromEntries(
  DHAKA_NEIGHBORHOOD_ENTRIES.map((entry) => [entry.key, { lat: entry.lat, lng: entry.lng }])
);

export interface BangladeshPlaceSuggestion {
  district: string;
  area: string;
  label: string;
  lat: number;
  lng: number;
  bnHint?: string;
  aliases?: string[];
}

const DISTRICT_BN_HINTS: Record<string, string> = {
  dhaka: 'ঢাকা',
  chattogram: 'চট্টগ্রাম',
  sylhet: 'সিলেট',
  rajshahi: 'রাজশাহী',
  khulna: 'খুলনা',
  barishal: 'বরিশাল',
  rangpur: 'রংপুর',
  mymensingh: 'ময়মনসিংহ',
  gazipur: 'গাজীপুর',
  narayanganj: 'নারায়ণগঞ্জ',
  cumilla: 'কুমিল্লা',
  bogura: 'বগুড়া',
  "cox's bazar": 'কক্সবাজার',
  jashore: 'যশোর',
  savar: 'সাভার',
  narsingdi: 'নরসিংদী',
  tangail: 'টাঙ্গাইল',
  feni: 'ফেনী',
  noakhali: 'নোয়াখালী',
  dinajpur: 'দিনাজপুর',
  kushtia: 'কুষ্টিয়া',
  pabna: 'পাবনা',
  faridpur: 'ফরিদপুর',
};

const POPULAR_SUB_PLACES: BangladeshPlaceSuggestion[] = [
  { district: 'Gazipur', area: 'Tongi', label: 'Tongi, Gazipur', lat: 23.8975, lng: 90.4027, bnHint: 'টঙ্গী গাজীপুর' },
  { district: 'Gazipur', area: 'Board Bazar', label: 'Board Bazar, Gazipur', lat: 23.951, lng: 90.382, bnHint: 'বোর্ড বাজার' },
  { district: 'Savar', area: 'Ashulia', label: 'Ashulia, Savar', lat: 23.903, lng: 90.324, bnHint: 'আশুলিয়া সাভার' },
  { district: 'Savar', area: 'Hemayetpur', label: 'Hemayetpur, Savar', lat: 23.797, lng: 90.267, bnHint: 'হেমায়েতপুর' },
  { district: 'Narayanganj', area: 'Chashara', label: 'Chashara, Narayanganj', lat: 23.6238, lng: 90.5, bnHint: 'চাষাঢ়া নারায়ণগঞ্জ' },
  { district: 'Narayanganj', area: 'Siddhirganj', label: 'Siddhirganj, Narayanganj', lat: 23.686, lng: 90.515, bnHint: 'সিদ্ধিরগঞ্জ' },
  { district: 'Chattogram', area: 'GEC Circle', label: 'GEC Circle, Chattogram', lat: 22.3569, lng: 91.7832, bnHint: 'জিইসি মোড় চট্টগ্রাম' },
  { district: 'Chattogram', area: 'Agrabad', label: 'Agrabad, Chattogram', lat: 22.3249, lng: 91.8123, bnHint: 'আগ্রাবাদ চট্টগ্রাম' },
  { district: 'Chattogram', area: 'Nasirabad', label: 'Nasirabad, Chattogram', lat: 22.3627, lng: 91.8235, bnHint: 'নাসিরাবাদ' },
  { district: 'Sylhet', area: 'Zindabazar', label: 'Zindabazar, Sylhet', lat: 24.8949, lng: 91.8687, bnHint: 'জিন্দাবাজার সিলেট' },
  { district: 'Sylhet', area: 'Amberkhana', label: 'Amberkhana, Sylhet', lat: 24.9061, lng: 91.8705, bnHint: 'আম্বরখানা সিলেট' },
];

export function normalizeRomanizedSearchQuery(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/\b(sad|shaad)\b/g, 'saad')
    .replace(/\b(mousa|moosa|musha)\b/g, 'musa')
    .replace(/\b(uttora)\b/g, 'uttara')
    .replace(/\b(kuratuli)\b/g, 'kuratoli')
    .replace(/\b(basundhara)\b/g, 'bashundhara')
    .replace(/\b(bhatara)\b/g, 'vatara')
    .replace(/\s+/g, ' ');
}

export function searchBangladeshPlaces(query: string, limit = 7): BangladeshPlaceSuggestion[] {
  const q = query.trim().toLowerCase().replace(/’/g, "'").normalize('NFC');
  const qNorm = normalizeRomanizedSearchQuery(query).normalize('NFC');
  if (q.length < 1) return [];

  const catalog: BangladeshPlaceSuggestion[] = [
    ...DHAKA_NEIGHBORHOOD_ENTRIES.map((e) => ({
      district: 'Dhaka',
      area: e.label,
      label: `${e.label}, Dhaka`,
      lat: e.lat,
      lng: e.lng,
      bnHint: e.bn,
      aliases: e.aliases,
    })),
    ...POPULAR_SUB_PLACES,
    ...Object.entries(DISTRICT_COORDS)
      .filter(([k]) => k !== 'cox’s bazar')
      .map(([key, coords]) => {
        const display = toDisplayCaseDistrict(key);
        const area = display === 'Dhaka' ? 'Banani' : 'Sadar';
        return {
          district: display,
          area,
          label: display === 'Dhaka' ? 'Dhaka Metro' : `${display} (Sadar)`,
          lat: coords.lat,
          lng: coords.lng,
          bnHint: DISTRICT_BN_HINTS[key],
        };
      }),
  ];

  const scored: Array<{ item: BangladeshPlaceSuggestion; score: number }> = [];
  const seen = new Set<string>();

  for (const item of catalog) {
    const dedupeKey = `${item.district.toLowerCase()}::${item.area.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;

    const areaL = item.area.toLowerCase();
    const distL = item.district.toLowerCase();
    const labelL = item.label.toLowerCase();
    const bnL = (item.bnHint || '').toLowerCase();
    const aliases = (item.aliases || []).map((a) => a.toLowerCase());

    let score = 0;
    if (
      areaL === q ||
      areaL === qNorm ||
      distL === q ||
      bnL === q ||
      aliases.some((a) => a === q || a === qNorm)
    ) {
      score = 100;
    } else if (
      areaL.startsWith(q) ||
      areaL.startsWith(qNorm) ||
      bnL.startsWith(q) ||
      aliases.some((a) => a.startsWith(q) || a.startsWith(qNorm))
    ) {
      score = 88;
    } else if (distL.startsWith(q) || distL.startsWith(qNorm)) {
      score = 75;
    } else if (
      labelL.includes(q) ||
      labelL.includes(qNorm) ||
      bnL.includes(q) ||
      aliases.some((a) => a.includes(q) || a.includes(qNorm))
    ) {
      score = 60;
    }

    if (score > 0) {
      seen.add(dedupeKey);
      scored.push({
        item: {
          district: item.district,
          area: item.area,
          label: item.label,
          lat: item.lat,
          lng: item.lng,
          bnHint: item.bnHint,
        },
        score,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.item.label.localeCompare(b.item.label));
  return scored.slice(0, limit).map((s) => s.item);
}

const DISTRICT_ALIASES: Record<string, string> = {
  dhaka: 'Dhaka',
  chittagong: 'Chattogram',
  chattogram: 'Chattogram',
  sylhet: 'Sylhet',
  rajshahi: 'Rajshahi',
  khulna: 'Khulna',
  barisal: 'Barishal',
  barishal: 'Barishal',
  rangpur: 'Rangpur',
  mymensingh: 'Mymensingh',
  gazipur: 'Gazipur',
  tongi: 'Gazipur',
  narayanganj: 'Narayanganj',
  comilla: 'Cumilla',
  cumilla: 'Cumilla',
  bogra: 'Bogura',
  bogura: 'Bogura',
  "cox's bazar": 'Cox’s Bazar',
  'cox’s bazar': 'Cox’s Bazar',
  coxsbazar: 'Cox’s Bazar',
  jessore: 'Jashore',
  jashore: 'Jashore',
  narsingdi: 'Narsingdi',
  tangail: 'Tangail',
  feni: 'Feni',
  noakhali: 'Noakhali',
  dinajpur: 'Dinajpur',
  kushtia: 'Kushtia',
  pabna: 'Pabna',
  faridpur: 'Faridpur',
  manikganj: 'Manikganj',
  munshiganj: 'Munshiganj',
  brahmanbaria: 'Brahmanbaria',
  chandpur: 'Chandpur',
  kishoreganj: 'Kishoreganj',
  jamalpur: 'Jamalpur',
  sirajganj: 'Sirajganj',
  satkhira: 'Satkhira',
  patuakhali: 'Patuakhali',
  habiganj: 'Habiganj',
  moulvibazar: 'Moulvibazar',
  sunamganj: 'Sunamganj',
  chapainawabganj: 'Chapainawabganj',
  natore: 'Natore',
  naogaon: 'Naogaon',
  joypurhat: 'Joypurhat',
  gaibandha: 'Gaibandha',
  kurigram: 'Kurigram',
  lalmonirhat: 'Lalmonirhat',
  nilphamari: 'Nilphamari',
  panchagarh: 'Panchagarh',
  thakurgaon: 'Thakurgaon',
  sherpur: 'Sherpur',
  netrokona: 'Netrokona',
  gopalganj: 'Gopalganj',
  madaripur: 'Madaripur',
  shariatpur: 'Shariatpur',
  rajbari: 'Rajbari',
  chuadanga: 'Chuadanga',
  meherpur: 'Meherpur',
  jhenaidah: 'Jhenaidah',
  magura: 'Magura',
  narail: 'Narail',
  bagerhat: 'Bagerhat',
  pirojpur: 'Pirojpur',
  jhalokathi: 'Jhalokathi',
  bhola: 'Bhola',
  barguna: 'Barguna',
  lakshmipur: 'Lakshmipur',
  bandarban: 'Bandarban',
  khagrachhari: 'Khagrachhari',
  rangamati: 'Rangamati',
  savar: 'Savar',
  ashulia: 'Savar',
};

function toDisplayCaseDistrict(key: string): string {
  const fromList = BANGLADESH_DISTRICTS.find(
    (d) => d.toLowerCase().replace(/’/g, "'") === key
  );
  if (fromList) return fromList;
  if (DISTRICT_ALIASES[key]) return DISTRICT_ALIASES[key];
  return key.charAt(0).toUpperCase() + key.slice(1);
}

export function normalizeBangladeshDistrict(input?: string): string | undefined {
  if (!input) return undefined;
  const cleaned = input
    .toLowerCase()
    .replace(/\b(district|division|city|metropolitan|zila|zilla|upazila|subdistrict|sadar|pourashava|municipality|thana)\b/g, ' ')
    .replace(/’/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return undefined;
  if (DISTRICT_ALIASES[cleaned]) return DISTRICT_ALIASES[cleaned];
  for (const [alias, canonical] of Object.entries(DISTRICT_ALIASES)) {
    if (cleaned.includes(alias)) return canonical;
  }
  return undefined;
}

export function isBangladeshCoordinate(lat: number, lng: number): boolean {
  return lat >= 20.3 && lat <= 26.8 && lng >= 88.0 && lng <= 92.8;
}

export function resolveBangladeshCoordinates(
  district: string,
  area?: string
): { lat: number; lng: number } {
  const areaClean = (area || '').trim().toLowerCase();
  const areaNorm = normalizeRomanizedSearchQuery(area || '');
  if (areaClean && DHAKA_AREA_COORDS[areaClean]) {
    return DHAKA_AREA_COORDS[areaClean];
  }
  if (areaNorm && DHAKA_AREA_COORDS[areaNorm]) {
    return DHAKA_AREA_COORDS[areaNorm];
  }
  const aliasEntry = DHAKA_NEIGHBORHOOD_ENTRIES.find((entry) =>
    (entry.aliases || []).some((al) => al === areaClean || al === areaNorm)
  );
  if (aliasEntry) {
    return { lat: aliasEntry.lat, lng: aliasEntry.lng };
  }
  const hubMatch = BANGLADESH_DELIVERY_HUBS.find(
    (h) =>
      areaClean &&
      (h.area.toLowerCase() === areaClean ||
        h.area.toLowerCase().includes(areaClean) ||
        areaClean.includes(h.area.toLowerCase()))
  );
  if (hubMatch) return { lat: hubMatch.lat, lng: hubMatch.lng };
  if (areaClean) {
    for (const [key, coords] of Object.entries(DHAKA_AREA_COORDS)) {
      if (
        areaClean.includes(key) ||
        key.includes(areaClean) ||
        (areaNorm && (areaNorm.includes(key) || key.includes(areaNorm)))
      ) {
        return coords;
      }
    }
  }
  const canonical = normalizeBangladeshDistrict(district);
  if (canonical) {
    const key = canonical.toLowerCase().replace(/’/g, "'");
    if (DISTRICT_COORDS[key]) return DISTRICT_COORDS[key];
  }
  const distClean = (district || 'Dhaka').trim().toLowerCase().replace(/’/g, "'");
  return (
    DISTRICT_COORDS[distClean] ||
    DISTRICT_COORDS[(district || 'Dhaka').trim().toLowerCase()] || { lat: 23.7937, lng: 90.4066 }
  );
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

const NOISY_AREA_PATTERNS = [
  /^ward(\s+no\.?)?\s*\d*$/i,
  /^zone\s*\d*$/i,
  /city corporation/i,
  /metropolitan/i,
  /\bdivision$/i,
  /\bsubdistrict$/i,
  /\bupazila$/i,
  /\bdistrict$/i,
  /^bangladesh$/i,
];

function sanitizeReverseArea(rawArea: string | undefined, resolvedDistrict: string): string {
  const cleaned = (rawArea || '').trim();
  if (!cleaned) return '';
  if (cleaned.toLowerCase() === resolvedDistrict.toLowerCase()) return '';
  if (NOISY_AREA_PATTERNS.some((pattern) => pattern.test(cleaned))) return '';
  return cleaned;
}

function findNearestDhakaNeighborhood(lat: number, lng: number) {
  let nearest = DHAKA_NEIGHBORHOOD_ENTRIES[0];
  let minDist = Number.POSITIVE_INFINITY;
  for (const entry of DHAKA_NEIGHBORHOOD_ENTRIES) {
    const dist = haversineDistanceKm(lat, lng, entry.lat, entry.lng);
    if (dist < minDist) {
      minDist = dist;
      nearest = entry;
    }
  }
  return { ...nearest, distanceKm: minDist };
}

export interface DetectedBangladeshLocation {
  lat: number;
  lng: number;
  district: string;
  area: string;
  formattedAddress: string;
  nearestHub: DeliveryHubPoint;
  distanceToHubKm: number;
  deliveryFeeBdt: number;
  etaEn: string;
  etaBn: string;
  insideBangladesh: boolean;
  isApproximate?: boolean;
}

const BANGLADESH_POSTAL_AREAS: Record<
  string,
  { district: string; area: string; lat: number; lng: number }
> = {
  '1000': { district: 'Dhaka', area: 'Motijheel', lat: 23.733, lng: 90.4172 },
  '1100': { district: 'Dhaka', area: 'Old Dhaka', lat: 23.7109, lng: 90.4074 },
  '1200': { district: 'Dhaka', area: 'Paltan', lat: 23.7362, lng: 90.4119 },
  '1203': { district: 'Dhaka', area: 'Wari', lat: 23.7191, lng: 90.4192 },
  '1204': { district: 'Dhaka', area: 'Jatrabari', lat: 23.7104, lng: 90.4352 },
  '1205': { district: 'Dhaka', area: 'Dhanmondi', lat: 23.7461, lng: 90.3742 },
  '1206': { district: 'Dhaka', area: 'Mirpur 10', lat: 23.8069, lng: 90.3687 },
  '1207': { district: 'Dhaka', area: 'Mohammadpur', lat: 23.7655, lng: 90.3584 },
  '1208': { district: 'Dhaka', area: 'Tejgaon', lat: 23.7603, lng: 90.3932 },
  '1209': { district: 'Dhaka', area: 'Dhanmondi', lat: 23.7461, lng: 90.3742 },
  '1210': { district: 'Dhaka', area: 'Jatrabari', lat: 23.7024, lng: 90.4278 },
  '1211': { district: 'Dhaka', area: 'Lalbagh', lat: 23.7189, lng: 90.3881 },
  '1212': { district: 'Dhaka', area: 'Gulshan 2', lat: 23.7925, lng: 90.4175 },
  '1213': { district: 'Dhaka', area: 'Banani', lat: 23.7937, lng: 90.4066 },
  '1214': { district: 'Dhaka', area: 'Mugda', lat: 23.7297, lng: 90.4328 },
  '1215': { district: 'Dhaka', area: 'Farmgate', lat: 23.7561, lng: 90.3872 },
  '1216': { district: 'Dhaka', area: 'Mirpur 10', lat: 23.8069, lng: 90.3687 },
  '1217': { district: 'Dhaka', area: 'Moghbazar', lat: 23.7493, lng: 90.4036 },
  '1218': { district: 'Dhaka', area: 'Mirpur 1', lat: 23.7956, lng: 90.3537 },
  '1219': { district: 'Dhaka', area: 'Khilgaon', lat: 23.7519, lng: 90.4262 },
  '1221': { district: 'Dhaka', area: 'Badda', lat: 23.7805, lng: 90.4267 },
  '1222': { district: 'Dhaka', area: 'Rampura', lat: 23.7614, lng: 90.4209 },
  '1225': { district: 'Dhaka', area: 'Khilkhet', lat: 23.8492, lng: 90.4214 },
  '1229': { district: 'Dhaka', area: 'Kuril', lat: 23.8194, lng: 90.4206 },
  '1230': { district: 'Dhaka', area: 'Uttara', lat: 23.8759, lng: 90.3795 },
  '1231': { district: 'Dhaka', area: 'Uttara', lat: 23.8794, lng: 90.4066 },
  '1232': { district: 'Dhaka', area: 'Nikunja', lat: 23.8318, lng: 90.4178 },
  '1310': { district: 'Dhaka', area: 'Keraniganj', lat: 23.694, lng: 90.354 },
  '1340': { district: 'Savar', area: 'Savar', lat: 23.8583, lng: 90.2667 },
  '1400': { district: 'Narayanganj', area: 'Chashara', lat: 23.6238, lng: 90.5 },
  '1700': { district: 'Gazipur', area: 'Sadar', lat: 23.9999, lng: 90.4203 },
  '1710': { district: 'Gazipur', area: 'Tongi', lat: 23.8975, lng: 90.4027 },
  '2200': { district: 'Mymensingh', area: 'Sadar', lat: 24.7471, lng: 90.4203 },
  '3100': { district: 'Sylhet', area: 'Zindabazar', lat: 24.8949, lng: 91.8687 },
  '3500': { district: 'Cumilla', area: 'Sadar', lat: 23.4607, lng: 91.1809 },
  '4000': { district: 'Chattogram', area: 'GEC Circle', lat: 22.3592, lng: 91.8215 },
  '4100': { district: 'Chattogram', area: 'Agrabad', lat: 22.3249, lng: 91.8123 },
  '4202': { district: 'Chattogram', area: 'Nasirabad', lat: 22.3627, lng: 91.8235 },
  '4203': { district: 'Chattogram', area: 'GEC Circle', lat: 22.3569, lng: 91.7832 },
  '4700': { district: 'Cox’s Bazar', area: 'Sadar', lat: 21.4272, lng: 92.0058 },
  '5400': { district: 'Rangpur', area: 'Sadar', lat: 25.7439, lng: 89.2752 },
  '5800': { district: 'Bogura', area: 'Sadar', lat: 24.8465, lng: 89.3773 },
  '6000': { district: 'Rajshahi', area: 'Sadar', lat: 24.3745, lng: 88.6042 },
  '7400': { district: 'Jashore', area: 'Sadar', lat: 23.1634, lng: 89.2182 },
  '8200': { district: 'Barishal', area: 'Sadar', lat: 22.701, lng: 90.3535 },
  '9000': { district: 'Khulna', area: 'Sadar', lat: 22.8456, lng: 89.5403 },
  '9100': { district: 'Khulna', area: 'Sadar', lat: 22.8456, lng: 89.5403 },
};

export function findNearestBangladeshLocation(
  lat: number,
  lng: number,
  reverseGeo?: {
    district?: string;
    area?: string;
    town?: string;
    county?: string;
    postal?: string;
    formattedAddress?: string;
    precision?: 'gps' | 'coarse' | 'ip';
  }
): DetectedBangladeshLocation {
  let nearestHub = BANGLADESH_DELIVERY_HUBS[0];
  let minHubDist = Number.POSITIVE_INFINITY;
  for (const hub of BANGLADESH_DELIVERY_HUBS) {
    const dist = haversineDistanceKm(lat, lng, hub.lat, hub.lng);
    if (dist < minHubDist) {
      minHubDist = dist;
      nearestHub = hub;
    }
  }

  const insideBangladesh = isBangladeshCoordinate(lat, lng);

  if (!insideBangladesh) {
    const fallbackHub = BANGLADESH_DELIVERY_HUBS[0];
    const cleanArea = (reverseGeo?.area || '').trim();
    const cleanDistrict = (reverseGeo?.district || '').trim();
    const formatted =
      reverseGeo?.formattedAddress?.trim() ||
      [cleanArea, cleanDistrict].filter(Boolean).join(', ') ||
      `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

    return {
      lat,
      lng,
      district: fallbackHub.district,
      area: fallbackHub.area,
      formattedAddress: formatted,
      nearestHub: fallbackHub,
      distanceToHubKm: minHubDist,
      deliveryFeeBdt: 70,
      etaEn: '24–48H Express Home Delivery',
      etaBn: '২৪–৪৮ ঘণ্টায় এক্সপ্রেস ডেলিভারি',
      insideBangladesh: false,
      isApproximate: reverseGeo?.precision === 'ip' || reverseGeo?.precision === 'coarse',
    };
  }

  // Compute closest non-Dhaka district/sub-anchor and closest Dhaka neighborhood separately
  let nearestNonDhakaDistrict = 'Gazipur';
  let minNonDhakaDist = Number.POSITIVE_INFINITY;
  for (const [key, coords] of Object.entries(DISTRICT_COORDS)) {
    if (key === 'dhaka') continue;
    const dist = haversineDistanceKm(lat, lng, coords.lat, coords.lng);
    if (dist < minNonDhakaDist) {
      minNonDhakaDist = dist;
      nearestNonDhakaDistrict = toDisplayCaseDistrict(key);
    }
  }
  for (const anchor of NON_DHAKA_SUBANCHORS) {
    const dist = haversineDistanceKm(lat, lng, anchor.lat, anchor.lng);
    if (dist < minNonDhakaDist) {
      minNonDhakaDist = dist;
      nearestNonDhakaDistrict = anchor.district;
    }
  }

  const nearestDhakaArea = findNearestDhakaNeighborhood(lat, lng);

  // Respect explicit canonical districts and Savar/Tongi subdistrict overrides from reverse geocoding
  const subDistrictHint = normalizeBangladeshDistrict(
    [reverseGeo?.town, reverseGeo?.county, reverseGeo?.area].filter(Boolean).join(' ')
  );
  const directDistrictHint = normalizeBangladeshDistrict(reverseGeo?.district);

  let resolvedDistrict: string;
  if (subDistrictHint === 'Savar') {
    // OSM classifies Savar under "Dhaka District", while Store treats Savar as its own delivery zone
    resolvedDistrict = 'Savar';
  } else if (directDistrictHint) {
    resolvedDistrict = directDistrictHint;
  } else if (subDistrictHint && subDistrictHint !== 'Dhaka') {
    resolvedDistrict = subDistrictHint;
  } else if (
    nearestDhakaArea.distanceKm <= 5.5 &&
    nearestDhakaArea.distanceKm <= minNonDhakaDist + 0.8
  ) {
    resolvedDistrict = 'Dhaka';
  } else {
    resolvedDistrict = nearestNonDhakaDistrict;
  }

  const isIpPrecision = reverseGeo?.precision === 'ip';
  const isCoarsePrecision = reverseGeo?.precision === 'coarse';
  const cleanedArea = sanitizeReverseArea(reverseGeo?.area, resolvedDistrict);
  const cleanedTown = sanitizeReverseArea(reverseGeo?.town, resolvedDistrict);

  let resolvedArea: string;
  let finalLat = lat;
  let finalLng = lng;
  let finalNearestHub = nearestHub;
  let finalHubDist = minHubDist;
  const rawPostal = (reverseGeo?.postal || '').trim();
  const postalKey = rawPostal.match(/\b(\d{4})\b/)?.[1] || rawPostal;
  const postalMatch = postalKey ? BANGLADESH_POSTAL_AREAS[postalKey] : undefined;

  if (isIpPrecision) {
    // IP geolocation identifies the user's ISP PoP or postal zone rather than exact doorstep.
    // When a known Bangladesh postal code (e.g. 1229 Kuril) is available, resolve that neighborhood cleanly.
    if (postalMatch) {
      resolvedDistrict = postalMatch.district;
      resolvedArea = postalMatch.area;
      finalLat = postalMatch.lat;
      finalLng = postalMatch.lng;
      let bestPostalHub = BANGLADESH_DELIVERY_HUBS[0];
      let bestPostalDist = Number.POSITIVE_INFINITY;
      for (const hub of BANGLADESH_DELIVERY_HUBS) {
        const d = haversineDistanceKm(finalLat, finalLng, hub.lat, hub.lng);
        if (d < bestPostalDist) {
          bestPostalDist = d;
          bestPostalHub = hub;
        }
      }
      finalNearestHub = bestPostalHub;
      finalHubDist = bestPostalDist;
    } else if (resolvedDistrict === 'Dhaka') {
      resolvedArea = 'Dhaka City';
      const isGenericOldDhakaCentroid = haversineDistanceKm(lat, lng, 23.7104, 90.4074) <= 2.5;
      if (isGenericOldDhakaCentroid) {
        finalLat = 23.7805;
        finalLng = 90.4075;
      } else {
        finalLat = lat;
        finalLng = lng;
      }
      let bestDhakaHub = BANGLADESH_DELIVERY_HUBS[0];
      let bestDhakaDist = Number.POSITIVE_INFINITY;
      for (const hub of BANGLADESH_DELIVERY_HUBS) {
        const d = haversineDistanceKm(finalLat, finalLng, hub.lat, hub.lng);
        if (d < bestDhakaDist) {
          bestDhakaDist = d;
          bestDhakaHub = hub;
        }
      }
      finalNearestHub = bestDhakaHub;
      finalHubDist = bestDhakaDist;
    } else if (cleanedTown) {
      resolvedArea = cleanedTown;
    } else if (cleanedArea) {
      resolvedArea = cleanedArea;
    } else {
      resolvedArea = 'Sadar';
    }
  } else if (cleanedArea) {
    resolvedArea = cleanedArea;
  } else if (cleanedTown) {
    resolvedArea = cleanedTown;
  } else if (resolvedDistrict === 'Dhaka') {
    resolvedArea = nearestDhakaArea.label;
  } else if (minHubDist <= 4 && nearestHub.district === resolvedDistrict) {
    resolvedArea = nearestHub.area;
  } else {
    resolvedArea = 'Sadar';
  }

  const deliveryFeeBdt = resolvedDistrict === 'Dhaka' ? 70 : 130;
  const etaEn =
    resolvedDistrict === 'Dhaka' ? '24–48H Express Home Delivery' : '2–4 Days Nationwide Courier';
  const etaBn =
    resolvedDistrict === 'Dhaka' ? '২৪–৪৮ ঘণ্টায় এক্সপ্রেস ডেলিভারি' : '২–৪ দিনে সারাদেশে কুরিয়ার';

  const defaultFormatted = isIpPrecision
    ? postalMatch
      ? `${resolvedArea}, ${resolvedDistrict} (Approx.)`
      : resolvedDistrict === 'Dhaka'
      ? 'Dhaka City, Dhaka (ISP Estimate)'
      : `${resolvedArea}, ${resolvedDistrict} (ISP Estimate)`
    : `${resolvedArea}, ${resolvedDistrict}, Bangladesh`;

  const formattedAddress =
    isIpPrecision && postalMatch
      ? `${resolvedArea}, ${resolvedDistrict}`
      : isIpPrecision && resolvedDistrict === 'Dhaka'
      ? 'Dhaka City, Dhaka (ISP Estimate)'
      : reverseGeo?.formattedAddress?.trim() || defaultFormatted;

  return {
    lat: finalLat,
    lng: finalLng,
    district: resolvedDistrict,
    area: resolvedArea,
    formattedAddress,
    nearestHub: finalNearestHub,
    distanceToHubKm: finalHubDist,
    deliveryFeeBdt,
    etaEn,
    etaBn,
    insideBangladesh: true,
    isApproximate: isIpPrecision || isCoarsePrecision,
  };
}

export const COLLECTION_TRANSLATIONS: Record<
  string,
  { titleEn: string; titleBn: string; subEn: string; subBn: string }
> = {
  all: {
    titleEn: 'All Products',
    titleBn: 'সব পোশাক',
    subEn: 'Explore the complete STYLEORA wardrobe for men, women, and kids across Bangladesh.',
    subBn: 'ছেলে, মেয়ে ও শিশুদের জন্য স্টাইলোরার সম্পূর্ণ বাংলাদেশের কালেকশন দেখুন।',
  },
  'new-arrivals': {
    titleEn: 'New Arrivals',
    titleBn: 'নতুন কালেকশন',
    subEn: 'Fresh off the Dhaka atelier cutting table — breathable linens, shirts, and seasonal essentials.',
    subBn: 'ঢাকা স্টুডিওর একদম নতুন সিজনাল লিনেন, শার্ট ও এক্সক্লুসিভ পোশাক।',
  },
  'best-sellers': {
    titleEn: 'Best Sellers',
    titleBn: 'সর্বাধিক বিক্রিত',
    subEn: 'Our highest-rated, most reordered silhouettes loved by shoppers across Bangladesh.',
    subBn: 'বাংলাদেশের ক্রেতাদের সবচেয়ে পছন্দের ও সর্বাধিক বিক্রিত পোশাকগুলো।',
  },
  trending: {
    titleEn: 'Trending Now',
    titleBn: 'ট্রেন্ডিং স্টাইল',
    subEn: 'Most sought-after streetwear, monochrome tunics, and festive Panjabis this week.',
    subBn: 'এই সপ্তাহের সবচেয়ে ট্রেন্ডিং স্ট্রিটওয়্যার, কুর্তি ও উৎসবের পাঞ্জাবি।',
  },
  men: {
    titleEn: "Men's Collection",
    titleBn: 'পুরুষদের কালেকশন',
    subEn: 'Tailored Oxford shirts, heritage cotton-silk Panjabis, selvedge denim, and heavyweight tees.',
    subBn: 'প্রিমিয়াম অক্সফোর্ড শার্ট, কটন-সিল্ক পাঞ্জাবি, ডেনিম জিন্স ও হেভিওয়েট টি-শার্ট।',
  },
  women: {
    titleEn: "Women's Collection",
    titleBn: 'নারীদের কালেকশন',
    subEn: 'Contemporary modest linens, tailored studio blazers, and effortless co-ord sets.',
    subBn: 'আধুনিক লিনেন ড্রেস, কুর্তা-পালাজ্জো সেট এবং স্টাইলিশ ব্লেজার কালেকশন।',
  },
  kids: {
    titleEn: "Kids' Collection",
    titleBn: 'বাচ্চাদের কালেকশন',
    subEn: '100% organic GOTS-certified cotton outfits crafted gently for ages 2Y to 6Y.',
    subBn: '২ থেকে ৬ বছর বয়সীদের জন্য ১০০% নরম অর্গানিক কটন পোশাক।',
  },
  boys: {
    titleEn: "Boys' Collection",
    titleBn: 'ছেলেদের পোশাক',
    subEn: 'Durable organic denim, breathable summer co-ords, and everyday cotton playwear (2Y–6Y).',
    subBn: '২ থেকে ৬ বছর বয়সী ছেলেদের জন্য আরামদায়ক সামার সেট, পাঞ্জাবি ও ডেনিম।',
  },
  girls: {
    titleEn: "Girls' Collection",
    titleBn: 'মেয়েদের পোশাক',
    subEn: 'Soft pastel jersey sets, embroidered skirts, and playful cotton essentials (2Y–6Y).',
    subBn: '২ থেকে ৬ বছর বয়সী মেয়েদের জন্য নরম কটন ফ্রক, স্কার্ট ও ডেইলি সেট।',
  },
  't-shirts': {
    titleEn: 'T-Shirts Collection',
    titleBn: 'টি-শার্ট কালেকশন',
    subEn: '220 GSM extra-long staple cotton crewneck tees engineered for tropical comfort.',
    subBn: '২২০ জিএসএম আরামদায়ক কটন ক্রুনেক, পোলো ও ওভারসাইজড টি-শার্ট।',
  },
  shirts: {
    titleEn: 'Shirts Collection',
    titleBn: 'শার্ট কালেকশন',
    subEn: 'Crisp enzyme-washed Oxford and relaxed linen button-downs for office and evening wear.',
    subBn: 'অফিস ও ক্যাজুয়াল ব্যবহারের জন্য অক্সফোর্ড ও লিনেন শার্ট।',
  },
  'jeans-pants': {
    titleEn: 'Jeans & Pants',
    titleBn: 'জিন্স ও প্যান্ট',
    subEn: 'Stretch selvedge denim, tapered chinos, and wide-leg pleated trousers.',
    subBn: 'স্ট্রেচ সেলভেজ ডেনিম জিন্স, চিনোস ও আরামদায়ক ট্রাউজার।',
  },
  'hoodies-jackets': {
    titleEn: 'Hoodies & Jackets',
    titleBn: 'হুডি ও জ্যাকেট',
    subEn: '420 GSM French terry hoodies and structured 13oz indigo denim outerwear.',
    subBn: '৪২০ জিএসএম ফ্লিস হুডি ও স্ট্রাকচার্ড ডেনিম জ্যাকেট।',
  },
  panjabi: {
    titleEn: 'Panjabi Collection',
    titleBn: 'পাঞ্জাবি কালেকশন',
    subEn: 'Hand-embroidered Dhaka loom cotton-silk Panjabis crafted for Eid and celebrations.',
    subBn: 'ঈদ ও যেকোনো উৎসবের জন্য হাতের কাজের কটন-সিল্ক পাঞ্জাবি।',
  },
};

export function getCategoryLabel(slugOrName: string, lang: Lang, fallback?: string): string {
  const clean = slugOrName.trim().toLowerCase();
  const entry = COLLECTION_TRANSLATIONS[clean];
  if (entry) {
    return lang === 'bn' ? entry.titleBn.replace(' কালেকশন', '') : fallback || entry.titleEn.replace(' Collection', '');
  }
  return fallback || slugOrName;
}

export interface CardBorderTheme {
  id: 'sunny' | 'coral' | 'crimson' | 'blush';
  frameGradient: string;
  softTint: string;
  accentHex: string;
  cardSurface: string;
  categoryBadge: string;
  categoryText: string;
  hoverShadow: string;
  ctaClass: string;
}

export const CARD_BORDER_PALETTE: readonly CardBorderTheme[] = [
  {
    id: 'sunny',
    frameGradient: 'bg-gradient-to-b from-[#FDE047] via-[#FBBF24] to-[#D97706]',
    softTint: 'bg-[#FFFBEB] dark:bg-[#1E1911]',
    accentHex: '#D97706',
    cardSurface:
      'bg-gradient-to-b from-[#FFFEF7] via-[#FFF9E6] to-[#FDE68A]/55 border border-[#FCD34D]/65 dark:from-[#211B11] dark:via-[#1B1712] dark:to-[#291F11] dark:border-[#92400E]/45',
    categoryBadge: 'bg-[#FEF3C7] text-[#92400E] dark:bg-[#451A03]/70 dark:text-[#FDE68A]',
    categoryText: 'text-[#B45309] dark:text-[#FBBF24]',
    hoverShadow: 'hover:shadow-[0_14px_30px_-10px_rgba(245,158,11,0.32)]',
    ctaClass:
      'bg-gradient-to-r from-[#D70F64] via-[#E11D48] to-[#EA580C] hover:from-[#B80B54] hover:via-[#BE123C] hover:to-[#C2410C] text-white',
  },
  {
    id: 'coral',
    frameGradient: 'bg-gradient-to-b from-[#FB7185] via-[#F472B6] to-[#D70F64]',
    softTint: 'bg-[#FFF5F9] dark:bg-[#231422]',
    accentHex: '#D70F64',
    cardSurface:
      'bg-gradient-to-b from-[#FFFAFC] via-[#FFF0F6] to-[#FBCFE8]/60 border border-[#F9A8D4]/65 dark:from-[#261423] dark:via-[#1D1320] dark:to-[#2B1426] dark:border-[#9D174D]/45',
    categoryBadge: 'bg-[#FCE7F3] text-[#BE185D] dark:bg-[#500724]/70 dark:text-[#FBCFE8]',
    categoryText: 'text-[#BE185D] dark:text-[#F472B6]',
    hoverShadow: 'hover:shadow-[0_14px_30px_-10px_rgba(215,15,100,0.28)]',
    ctaClass:
      'bg-gradient-to-r from-[#D70F64] via-[#DB2777] to-[#9333EA] hover:from-[#B80B54] hover:via-[#9D174D] hover:to-[#7E22CE] text-white',
  },
  {
    id: 'crimson',
    frameGradient: 'bg-gradient-to-b from-[#38BDF8] via-[#60A5FA] to-[#6366F1]',
    softTint: 'bg-[#F0F9FF] dark:bg-[#101C2C]',
    accentHex: '#0284C7',
    cardSurface:
      'bg-gradient-to-b from-[#F7FCFF] via-[#EFF6FF] to-[#BFDBFE]/55 border border-[#93C5FD]/65 dark:from-[#122033] dark:via-[#10192A] dark:to-[#132238] dark:border-[#0369A1]/45',
    categoryBadge: 'bg-[#E0F2FE] text-[#0369A1] dark:bg-[#082F49]/70 dark:text-[#BAE6FD]',
    categoryText: 'text-[#0369A1] dark:text-[#38BDF8]',
    hoverShadow: 'hover:shadow-[0_14px_30px_-10px_rgba(14,165,233,0.30)]',
    ctaClass:
      'bg-gradient-to-r from-[#0284C7] via-[#2563EB] to-[#4F46E5] hover:from-[#0369A1] hover:via-[#1D4ED8] hover:to-[#4338CA] text-white',
  },
  {
    id: 'blush',
    frameGradient: 'bg-gradient-to-b from-[#34D399] via-[#10B981] to-[#0D9488]',
    softTint: 'bg-[#ECFDF5] dark:bg-[#0F221D]',
    accentHex: '#047857',
    cardSurface:
      'bg-gradient-to-b from-[#F6FEFA] via-[#ECFDF5] to-[#A7F3D0]/55 border border-[#6EE7B7]/65 dark:from-[#10241F] dark:via-[#0F1B1A] dark:to-[#122923] dark:border-[#047857]/45',
    categoryBadge: 'bg-[#DCFCE7] text-[#047857] dark:bg-[#022C22]/70 dark:text-[#A7F3D0]',
    categoryText: 'text-[#047857] dark:text-[#34D399]',
    hoverShadow: 'hover:shadow-[0_14px_30px_-10px_rgba(16,185,129,0.28)]',
    ctaClass:
      'bg-gradient-to-r from-[#059669] via-[#0D9488] to-[#0284C7] hover:from-[#047857] hover:via-[#0F766E] hover:to-[#0369A1] text-white',
  },
] as const;

export function getCardBorderTheme(indexOrId: number): CardBorderTheme {
  const idx = Math.abs(Math.trunc(indexOrId)) % CARD_BORDER_PALETTE.length;
  return CARD_BORDER_PALETTE[idx];
}

export function buildWhatsAppCartMessage(params: {
  lang: Lang;
  brandName?: string;
  items: Array<{ productName: string; productNameBn?: string; size: string; color: string; quantity: number; unitPrice: number }>;
  subtotal: number;
  deliveryCharge: number;
  area: string;
  district: string;
}): string {
  const brand = params.brandName || 'STYLEORA';
  const lines = params.items.map((item, idx) => {
    const title = params.lang === 'bn' && item.productNameBn ? item.productNameBn : item.productName;
    return `${idx + 1}. ${title} (${item.color}, ${item.size}) x${item.quantity} - ${formatBdt(item.unitPrice * item.quantity, params.lang)}`;
  });
  const total = params.subtotal + params.deliveryCharge;
  const cleanArea = params.area.trim();
  const cleanDistrict = params.district.trim();
  const locationLine =
    !cleanDistrict ||
    cleanArea.toLowerCase().includes(cleanDistrict.toLowerCase())
      ? cleanArea || cleanDistrict
      : `${cleanArea}, ${cleanDistrict}`;
  if (params.lang === 'bn') {
    return [
      `${brand} অর্ডার অনুরোধ:`,
      ...lines,
      `ডেলিভারি এলাকা: ${locationLine}`,
      `সর্বমোট (ডেলিভারিসহ): ${formatBdt(total, 'bn')}`,
    ].join('\n');
  }
  return [
    `${brand} Quick Order:`,
    ...lines,
    `Location: ${locationLine}`,
    `Total (incl. delivery): ${formatBdt(total, 'en')}`,
  ].join('\n');
}

