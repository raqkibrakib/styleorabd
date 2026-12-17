import type { Product, ProductVariant } from '@/types/fashion';

export type VibeId = 'festive' | 'smart_casual' | 'streetwear' | 'weekend';

export interface VibeDefinition {
  id: VibeId;
  label: string;
  labelBn: string;
  tagline: string;
  taglineBn: string;
  badgeText: string;
  badgeTextBn: string;
}

export interface OutfitCombo {
  id: string;
  title: string;
  titleBn: string;
  stylingNote: string;
  stylingNoteBn: string;
  primary: Product;
  pairing: Product;
}

export interface OutfitTotals {
  saleTotal: number;
  originalTotal: number;
  savings: number;
}

export interface QuizOption {
  value: string;
  label: string;
  labelBn: string;
  hint: string;
  hintBn: string;
}

export interface QuizQuestion {
  id: 'occasion' | 'fit' | 'palette';
  prompt: string;
  promptBn: string;
  options: QuizOption[];
}

export interface QuizPersona {
  vibe: VibeId;
  title: string;
  titleBn: string;
  summary: string;
  summaryBn: string;
  stylingTip: string;
  stylingTipBn: string;
}

export interface QuizMatchResult {
  persona: QuizPersona;
  picks: Product[];
}

export const STYLE_VIBES: VibeDefinition[] = [
  {
    id: 'festive',
    label: 'Festive & Dawat',
    labelBn: 'উৎসব ও দাওয়াত',
    tagline: 'Embroidered Panjabis, heritage weaves & refined evening silhouettes.',
    taglineBn: 'হাতের কাজের পাঞ্জাবি ও ঐতিহ্যবাহী উৎসবের আভিজাত্য।',
    badgeText: 'Eid & Dawat Ready',
    badgeTextBn: 'দাওয়াত স্পেশাল',
  },
  {
    id: 'smart_casual',
    label: 'Smart Office',
    labelBn: 'অফিস ও ক্লাসিক',
    tagline: 'Tailored Oxford shirts, structured blazers & crisp everyday trousers.',
    taglineBn: 'ব্রিদেবল অক্সফোর্ড শার্ট, ব্লেজার ও স্মার্ট ট্রাউজার।',
    badgeText: 'Banani Workday',
    badgeTextBn: 'স্মার্ট অফিস লুক',
  },
  {
    id: 'streetwear',
    label: 'Dhaka Street',
    labelBn: 'ঢাকা স্ট্রিটওয়্যার',
    tagline: 'Heavyweight tees, selvedge denim jackets & relaxed urban layers.',
    taglineBn: 'হেভিওয়েট টি-শার্ট, ডেনিম জ্যাকেট ও আরামদায়ক লেয়ারিং।',
    badgeText: 'Urban Layering',
    badgeTextBn: 'আরবান ট্রেন্ড',
  },
  {
    id: 'weekend',
    label: 'Weekend Linen',
    labelBn: 'উইকেন্ড লিনেন',
    tagline: 'Breezy natural linens, relaxed co-ords & effortless sunlit comfort.',
    taglineBn: 'হালকা-আরামদায়ক লিনেন ও ফ্রেশ সাপ্তাহিক ফ্যাশন।',
    badgeText: 'Breathable Edit',
    badgeTextBn: 'আরামদায়ক লিনেন',
  },
];

export const STYLE_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'occasion',
    prompt: 'Where are you heading next?',
    promptBn: 'সামনে কোন ধরনের প্রোগ্রামের জন্য স্টাইল খুঁজছেন?',
    options: [
      {
        value: 'festive',
        label: 'Dawat or Festive Gathering',
        labelBn: 'দাওয়াত বা উৎসবের অনুষ্ঠান',
        hint: 'Statement heritage craft',
        hintBn: 'আভিজাত্য ও ঐতিহ্যবাহী লুক',
      },
      {
        value: 'smart_casual',
        label: 'Office, Client Meet or Coffee',
        labelBn: 'অফিস, মিটিং বা ক্যাফে আড্ডা',
        hint: 'Clean sharp tailoring',
        hintBn: 'পরিপাটি ও আধুনিক কাটিং',
      },
      {
        value: 'streetwear',
        label: 'Evening Hangout or Concert',
        labelBn: 'সন্ধ্যার আড্ডা বা বন্ধুদের সাথে ঘুরতে',
        hint: 'Bold layered streetwear',
        hintBn: 'বোল্ড ও ট্রেন্ডি লেয়ারিং',
      },
      {
        value: 'weekend',
        label: 'Weekend Brunch or Travel',
        labelBn: 'ছুটির দিন বা ভ্রমণের জন্য',
        hint: 'Light breezy fabrics',
        hintBn: 'হালকা ও আরামদায়ক কাপড়',
      },
    ],
  },
  {
    id: 'fit',
    prompt: 'What silhouette feels most like you?',
    promptBn: 'কেমন কাটিং ও ফিট পরতে সবচেয়ে স্বাচ্ছন্দ্য বোধ করেন?',
    options: [
      {
        value: 'tailored',
        label: 'Sharp & Structured',
        labelBn: 'স্মার্ট ও টেইলর্ড ফিট',
        hint: 'Clean shoulder lines',
        hintBn: 'সুন্দর শেপ ও ফিনিশিং',
      },
      {
        value: 'relaxed',
        label: 'Relaxed & Boxy',
        labelBn: 'রিল্যাক্সড ও বক্সি ফিট',
        hint: 'Effortless modern drape',
        hintBn: 'খোলামেলা আধুনিক স্টাইল',
      },
      {
        value: 'classic',
        label: 'Timeless Heritage Cut',
        labelBn: 'ঐতিহ্যবাহী ক্লাসিক কাট',
        hint: 'Traditional comfort',
        hintBn: 'চিরায়ত আরামদায়ক গড়ন',
      },
    ],
  },
  {
    id: 'palette',
    prompt: 'Pick your mood palette today:',
    promptBn: 'আজকে কোন রঙের টোনটি আপনার মুডের সাথে যায়?',
    options: [
      {
        value: 'earth',
        label: 'Warm Ivory, Sand & Olive',
        labelBn: 'আইভরি, স্যান্ড ও অলিভ',
        hint: 'Soft sunlit neutrals',
        hintBn: 'স্নিগ্ধ ন্যাচারাল টোন',
      },
      {
        value: 'noir',
        label: 'Deep Charcoal & Indigo',
        labelBn: 'ডিপ চারকোল ও ইন্ডিগো',
        hint: 'High-contrast evening depth',
        hintBn: 'গভীর ও স্টাইলিশ শেড',
      },
      {
        value: 'vibrant',
        label: 'Festive Gold & Rose Accents',
        labelBn: 'সোনালি ও উৎসবের রঙের ছোঁয়া',
        hint: 'Celebratory pop',
        hintBn: 'প্রাণবন্ত ও উজ্জ্বল',
      },
    ],
  },
];

function getFirstAvailableVariant(product: Product): ProductVariant | undefined {
  return product.variants.find((v) => v.isActive && v.stockQuantity > 0) || product.variants[0];
}

function productMatchesVibe(product: Product, vibe: VibeId): number {
  const hay = `${product.name} ${product.categorySlug} ${product.tags.join(' ')} ${product.material || ''}`.toLowerCase();
  if (vibe === 'festive') {
    let score = 0;
    if (product.categorySlug === 'panjabi' || hay.includes('panjabi')) score += 5;
    if (hay.includes('jamdani') || hay.includes('silk') || hay.includes('festive') || hay.includes('embroider')) score += 4;
    if (product.audience === 'women' && (hay.includes('dress') || hay.includes('set') || hay.includes('tunic'))) score += 2;
    return score;
  }
  if (vibe === 'smart_casual') {
    let score = 0;
    if (['shirts', 'jeans-pants', 'blazers'].includes(product.categorySlug)) score += 4;
    if (hay.includes('oxford') || hay.includes('tailored') || hay.includes('blazer') || hay.includes('chino') || hay.includes('trouser')) score += 4;
    if (hay.includes('linen') || hay.includes('shirt')) score += 2;
    return score;
  }
  if (vibe === 'streetwear') {
    let score = 0;
    if (['hoodies-jackets', 't-shirts', 'jeans-pants'].includes(product.categorySlug)) score += 4;
    if (hay.includes('denim') || hay.includes('hoodie') || hay.includes('jacket') || hay.includes('cargo') || hay.includes('oversized') || hay.includes('street')) score += 4;
    return score;
  }
  // weekend
  let score = 0;
  if (hay.includes('linen') || hay.includes('cotton') || hay.includes('organic') || hay.includes('relaxed')) score += 4;
  if (['t-shirts', 'dresses', 'shirts'].includes(product.categorySlug)) score += 3;
  return score;
}

export function getProductsForVibe(products: Product[], vibe: VibeId): Product[] {
  const available = products.filter((p) => p.isPublished && getFirstAvailableVariant(p));
  const scored = available
    .map((p) => ({ product: p, score: productMatchesVibe(p, vibe) }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return Number(b.product.isTrending) - Number(a.product.isTrending);
    });

  return scored.map((entry) => entry.product);
}

export function buildOutfitsForVibe(products: Product[], vibe: VibeId): OutfitCombo[] {
  const ordered = getProductsForVibe(products, vibe);
  if (ordered.length === 0) return [];
  if (ordered.length === 1) {
    return [
      {
        id: `${vibe}-0`,
        title: 'Signature Solo Edit',
        titleBn: 'সিগনেচার স্টাইল এডিট',
        stylingNote: 'Standout focal piece curated for effortless Dhaka weather styling.',
        stylingNoteBn: 'ঢাকার আবহাওয়ার উপযোগী আরামদায়ক ও নজরকাড়া সিগনেচার লুক।',
        primary: ordered[0],
        pairing: ordered[0],
      },
    ];
  }

  const topPool = ordered.slice(0, Math.min(6, ordered.length));
  const bottomCandidates = ordered.filter(
    (p) =>
      p.id !== topPool[0]?.id &&
      (p.categorySlug === 'jeans-pants' ||
        p.categorySlug === 'hoodies-jackets' ||
        p.categorySlug !== topPool[0]?.categorySlug)
  );
  const pairPool = bottomCandidates.length > 0 ? bottomCandidates : ordered.slice(1);

  const labelsByVibe: Record<VibeId, Array<{ en: string; bn: string; noteEn: string; noteBn: string }>> = {
    festive: [
      {
        en: 'Banani Dawat Pairing',
        bn: 'বনানী দাওয়াত পেয়ারিং',
        noteEn: 'Balance artisanal embroidery with clean neutral tailoring.',
        noteBn: 'হাতের কাজের কারুকাজের সাথে পরিপাটি নিউট্রাল টোনের চমৎকার সমন্বয়।',
      },
      {
        en: 'Evening Heritage Combo',
        bn: 'সন্ধ্যার হেরিটেজ কম্বো',
        noteEn: 'Breathable cotton-silk texture paired for warm festive nights.',
        noteBn: 'উৎসবের সন্ধ্যায় আরামদায়ক ও আভিজাত্যপূর্ণ যুগল লুক।',
      },
    ],
    smart_casual: [
      {
        en: 'Gulshan Workday Match',
        bn: 'গুলশান ওয়ার্কডে ম্যাচ',
        noteEn: 'Crisp collar structure with versatile all-day movement.',
        noteBn: 'সকাল থেকে সন্ধ্যা পর্যন্ত অফিস ও ক্যাফে মিটিংয়ের পারফেক্ট সেট।',
      },
      {
        en: 'Studio Minimalist Duo',
        bn: 'স্টুডিও মিনিমালিস্ট জুটি',
        noteEn: 'Refined earth-tone layering that stays fresh in humidity.',
        noteBn: 'হালকা ও স্মার্ট লেয়ারিং যা গরমেও সারাদিন ফ্রেশ রাখে।',
      },
    ],
    streetwear: [
      {
        en: 'Dhaka Urban Layer',
        bn: 'ঢাকা আরবান লেয়ার',
        noteEn: 'Heavyweight GSM base topped with textured denim & utility cuts.',
        noteBn: 'হেভিওয়েট কটন বেসের সাথে টেক্সচার্ড ডেনিম বা জ্যাকেটের বোল্ড কম্বিনেশন।',
      },
      {
        en: 'Dhanmondi After-Hours',
        bn: 'ধানমন্ডি ইভনিং এডিট',
        noteEn: 'Relaxed street proportions built for late-evening hangouts.',
        noteBn: 'সন্ধ্যার আড্ডা ও কনসার্টের জন্য আরামদায়ক ট্রেন্ডি স্ট্রিটওয়্যার।',
      },
    ],
    weekend: [
      {
        en: 'Sunlit Linen Breeze',
        bn: 'সানলিট লিনেন ব্রিজ',
        noteEn: 'Airy natural weaves that keep weekend brunches effortless.',
        noteBn: 'ন্যাচারাল ওয়েভ ও বাতাস চলাচল উপযোগী ফ্যাব্রিকে ঝরঝরে সাপ্তাহিক লুক।',
      },
      {
        en: 'Easy Travel Set',
        bn: 'ইজি ট্রাভেল সেট',
        noteEn: 'Soft-washed cotton silhouettes crafted for laid-back days.',
        noteBn: 'ভ্রমণ বা ছুটির দিনের জন্য হালকা ও প্রিমিয়াম কটন ম্যাচিং।',
      },
    ],
  };

  const titles = labelsByVibe[vibe];
  const combos: OutfitCombo[] = [];
  const count = Math.min(4, topPool.length);

  for (let i = 0; i < count; i++) {
    const primary = topPool[i];
    const pairing =
      pairPool.find((p) => p.id !== primary.id && p.mainImageUrl !== primary.mainImageUrl) ||
      pairPool.find((p) => p.id !== primary.id) ||
      pairPool[i % pairPool.length];
    const fallbackPairing =
      pairing.id === primary.id
        ? ordered.find((p) => p.id !== primary.id && p.mainImageUrl !== primary.mainImageUrl) ||
          ordered[(i + 1) % ordered.length]
        : pairing;
    const meta = titles[i % titles.length];
    combos.push({
      id: `${vibe}-${primary.id}-${fallbackPairing.id}`,
      title: meta.en,
      titleBn: meta.bn,
      stylingNote: meta.noteEn,
      stylingNoteBn: meta.noteBn,
      primary,
      pairing: fallbackPairing,
    });
  }

  return combos;
}

export function calculateOutfitTotals(items: Product[]): OutfitTotals {
  let saleTotal = 0;
  let originalTotal = 0;
  for (const item of items) {
    const sale = item.discountedPrice ?? item.originalPrice;
    saleTotal += sale;
    originalTotal += Math.max(item.originalPrice, sale);
  }
  return {
    saleTotal,
    originalTotal,
    savings: Math.max(0, originalTotal - saleTotal),
  };
}

export function evaluateStyleQuiz(
  answers: Partial<Record<QuizQuestion['id'], string>>,
  products: Product[]
): QuizMatchResult {
  const occasion = answers.occasion;
  let vibe: VibeId = 'smart_casual';
  if (occasion === 'festive' || occasion === 'smart_casual' || occasion === 'streetwear' || occasion === 'weekend') {
    vibe = occasion;
  } else if (answers.fit === 'relaxed') {
    vibe = 'streetwear';
  } else if (answers.fit === 'classic') {
    vibe = 'festive';
  }

  const personas: Record<VibeId, QuizPersona> = {
    festive: {
      vibe: 'festive',
      title: 'The Heritage Trendsetter',
      titleBn: 'দ্য হেরিটেজ ট্রেন্ডসেটার',
      summary: 'You gravitate toward artisanal craft, rich textures, and silhouettes that own every celebration.',
      summaryBn: 'ঐতিহ্যবাহী কারুকাজ, প্রিমিয়াম কাপড় ও উৎসবের আভিজাত্য আপনার ব্যক্তিত্বে দারুণ মানায়।',
      stylingTip: 'Pair embroidered tops with crisp ivory or charcoal bottoms and use STYLE15 at checkout.',
      stylingTipBn: 'এমব্রয়ডারি পাঞ্জাবি বা কুর্তির সাথে সলিড নিউট্রাল বটম বেছে নিন, আর চেকআউটে STYLE15 ব্যবহার করুন।',
    },
    smart_casual: {
      vibe: 'smart_casual',
      title: 'The Banani Minimalist',
      titleBn: 'দ্য বনানী মিনিমালিস্ট',
      summary: 'Clean lines, breathable Oxford & linen weaves, and zero clutter make your wardrobe effortlessly sharp.',
      summaryBn: 'পরিপাটি কাটিং, হালকা ফ্যাব্রিক ও স্মার্ট মিনিমাল স্টাইল আপনাকে সারাদিন আলাদা লুক দেয়।',
      stylingTip: 'Tuck or half-tuck breathable shirts with dark selvedge denim for an instant day-to-dinner transition.',
      stylingTipBn: 'ব্রিদেবল শার্টের সাথে ডার্ক সেলভেজ ডেনিম বা চিনোস পরলে অফিস ও ডিনার দুটোই কাভার হবে।',
    },
    streetwear: {
      vibe: 'streetwear',
      title: 'The Dhaka Urban Icon',
      titleBn: 'দ্য ঢাকা আরবান আইকন',
      summary: 'You love expressive proportions, heavyweight cotton layers, and confident city-ready silhouettes.',
      summaryBn: 'রিলাক্সড ওভারসাইজড ফিট, হেভিওয়েট টি-শার্ট ও ডেনিম লেয়ারিং আপনার স্ট্রিট স্টাইলকে ইউনিক করে তোলে।',
      stylingTip: 'Layer an open overshirt or denim jacket over a crisp 220 GSM tee for instant depth.',
      stylingTipBn: 'হেভিওয়েট সলিড টি-শার্টের ওপর খোলা ওভারশার্ট বা ডেনিম জ্যাকেট চাপিয়ে নিলেই পাওয়া যাবে দারুণ স্ট্রিট লুক।',
    },
    weekend: {
      vibe: 'weekend',
      title: 'The Sunlit Linen Explorer',
      titleBn: 'দ্য সানলিট লিনেন এক্সপ্লোরার',
      summary: 'Comfort meets quiet luxury—natural weaves and soft neutral tones keep every outing relaxed.',
      summaryBn: 'ন্যাচারাল লিনেন ও সফট নিউট্রাল শেডের পোশাক আপনাকে ছুটির দিনেও দারুণ স্মার্ট ও স্বচ্ছন্দ রাখে।',
      stylingTip: 'Stick to washed cotton-linen sets and lightweight separates built for Bangladesh weather.',
      stylingTipBn: 'হালকা লিনেন ও সফট ওয়াশড কটন সেট বেছে নিন যা বাংলাদেশের গরম আবহাওয়াতেও দারুণ আরাম দেয়।',
    },
  };

  const palette = answers.palette;
  const ranked = getProductsForVibe(products, vibe).slice().sort((a, b) => {
    if (!palette) return 0;
    const scoreColor = (p: Product) => {
      const colors = p.variants.map((v) => v.color.toLowerCase()).join(' ');
      if (palette === 'noir' && (colors.includes('black') || colors.includes('blue') || colors.includes('indigo') || colors.includes('navy'))) return 2;
      if (palette === 'earth' && (colors.includes('olive') || colors.includes('beige') || colors.includes('white') || colors.includes('green') || colors.includes('cream'))) return 2;
      if (palette === 'vibrant' && (colors.includes('pink') || colors.includes('gold') || colors.includes('maroon') || colors.includes('yellow'))) return 2;
      return 0;
    };
    return scoreColor(b) - scoreColor(a);
  });

  const distinctPicks: Product[] = [];
  const usedUrls = new Set<string>();
  for (const item of ranked) {
    if (!usedUrls.has(item.mainImageUrl)) {
      distinctPicks.push(item);
      usedUrls.add(item.mainImageUrl);
    }
    if (distinctPicks.length === 3) break;
  }
  for (const item of ranked) {
    if (distinctPicks.length === 3) break;
    if (!distinctPicks.some((p) => p.id === item.id)) {
      distinctPicks.push(item);
    }
  }

  return {
    persona: personas[vibe],
    picks: distinctPicks,
  };
}
