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
  savar: { lat: 23.8583, lng: 90.2667 },
};

export const DHAKA_AREA_COORDS: Record<string, { lat: number; lng: number }> = {
  banani: { lat: 23.7937, lng: 90.4066 },
  'gulshan 1': { lat: 23.7806, lng: 90.4167 },
  'gulshan 2': { lat: 23.7925, lng: 90.4175 },
  dhanmondi: { lat: 23.7461, lng: 90.3742 },
  uttara: { lat: 23.8759, lng: 90.3795 },
  'mirpur 10': { lat: 23.8042, lng: 90.3667 },
  'mirpur dohs': { lat: 23.8371, lng: 90.3694 },
  'bashundhara r/a': { lat: 23.8191, lng: 90.4526 },
  mohammadpur: { lat: 23.7662, lng: 90.3589 },
  badda: { lat: 23.7805, lng: 90.4267 },
  baridhara: { lat: 23.8035, lng: 90.4235 },
  mohakhali: { lat: 23.7778, lng: 90.4057 },
  motijheel: { lat: 23.733, lng: 90.4172 },
  wari: { lat: 23.7191, lng: 90.4192 },
  khilgaon: { lat: 23.7519, lng: 90.4262 },
  rampura: { lat: 23.7614, lng: 90.4209 },
  banasree: { lat: 23.7619, lng: 90.4337 },
  lalmatia: { lat: 23.7568, lng: 90.3696 },
  shyamoli: { lat: 23.7745, lng: 90.3652 },
  farmgate: { lat: 23.7561, lng: 90.3872 },
};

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
  savar: 'Savar',
};

export function normalizeBangladeshDistrict(input?: string): string | undefined {
  if (!input) return undefined;
  const cleaned = input
    .toLowerCase()
    .replace(/\b(district|division|city|metropolitan|zila|zilla)\b/g, ' ')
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
  if (areaClean && DHAKA_AREA_COORDS[areaClean]) {
    return DHAKA_AREA_COORDS[areaClean];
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
      if (areaClean.includes(key) || key.includes(areaClean)) {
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
}

export function findNearestBangladeshLocation(
  lat: number,
  lng: number,
  reverseGeo?: {
    district?: string;
    area?: string;
    formattedAddress?: string;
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
    };
  }

  let nearestDistrictKey = 'dhaka';
  let minDistrictDist = Number.POSITIVE_INFINITY;
  for (const [key, coords] of Object.entries(DISTRICT_COORDS)) {
    const dist = haversineDistanceKm(lat, lng, coords.lat, coords.lng);
    if (dist < minDistrictDist) {
      minDistrictDist = dist;
      nearestDistrictKey = key;
    }
  }

  const matchedCanonicalDistrict =
    normalizeBangladeshDistrict(reverseGeo?.district) ||
    BANGLADESH_DISTRICTS.find((d) => d.toLowerCase().replace(/’/g, "'") === nearestDistrictKey) ||
    nearestHub.district;

  const isInsideDhaka =
    matchedCanonicalDistrict.toLowerCase() === 'dhaka' ||
    (minHubDist <= 18 && nearestHub.district === 'Dhaka');

  const resolvedDistrict = isInsideDhaka ? 'Dhaka' : matchedCanonicalDistrict;
  const cleanedArea = (reverseGeo?.area || '').trim();
  const resolvedArea =
    cleanedArea && cleanedArea.toLowerCase() !== resolvedDistrict.toLowerCase()
      ? cleanedArea
      : minHubDist <= 12
      ? nearestHub.area
      : resolvedDistrict === 'Dhaka'
      ? nearestHub.area
      : 'Sadar';

  const deliveryFeeBdt = resolvedDistrict === 'Dhaka' ? 70 : 130;
  const etaEn =
    resolvedDistrict === 'Dhaka' ? '24–48H Express Home Delivery' : '2–4 Days Nationwide Courier';
  const etaBn =
    resolvedDistrict === 'Dhaka' ? '২৪–৪৮ ঘণ্টায় এক্সপ্রেস ডেলিভারি' : '২–৪ দিনে সারাদেশে কুরিয়ার';

  return {
    lat,
    lng,
    district: resolvedDistrict,
    area: resolvedArea,
    formattedAddress:
      reverseGeo?.formattedAddress?.trim() || `${resolvedArea}, ${resolvedDistrict}, Bangladesh`,
    nearestHub,
    distanceToHubKm: minHubDist,
    deliveryFeeBdt,
    etaEn,
    etaBn,
    insideBangladesh: true,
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
}

export const CARD_BORDER_PALETTE: readonly CardBorderTheme[] = [
  {
    id: 'sunny',
    frameGradient: 'bg-gradient-to-b from-[#F9C823] via-[#FFD84D] to-[#F59E0B]',
    softTint: 'bg-[#FFFBEB]',
    accentHex: '#F9C823',
  },
  {
    id: 'coral',
    frameGradient: 'bg-gradient-to-b from-[#FF5C9D] via-[#F472B6] to-[#E21B70]',
    softTint: 'bg-[#FFF5F9]',
    accentHex: '#FF5C9D',
  },
  {
    id: 'crimson',
    frameGradient: 'bg-gradient-to-b from-[#E21B70] via-[#D70F64] to-[#9E0B47]',
    softTint: 'bg-[#FFF0F6]',
    accentHex: '#D70F64',
  },
  {
    id: 'blush',
    frameGradient: 'bg-gradient-to-b from-[#FFC2DC] via-[#FF8EC0] to-[#E21B70]',
    softTint: 'bg-[#FFF5F9]',
    accentHex: '#F472B6',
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
  if (params.lang === 'bn') {
    return [
      `${brand} অর্ডার অনুরোধ:`,
      ...lines,
      `ডেলিভারি এলাকা: ${params.area}, ${params.district}`,
      `সর্বমোট (ডেলিভারিসহ): ${formatBdt(total, 'bn')}`,
    ].join('\n');
  }
  return [
    `${brand} Quick Order:`,
    ...lines,
    `Location: ${params.area}, ${params.district}`,
    `Total (incl. delivery): ${formatBdt(total, 'en')}`,
  ].join('\n');
}

