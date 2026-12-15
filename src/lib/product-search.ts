import type { Lang, Product } from '@/types/fashion';

export interface SearchChip {
  id: string;
  query: string;
  labelEn: string;
  labelBn: string;
}

export const RECENT_SEARCHES_KEY = 'styleora_recent_searches_v1';
export const MAX_RECENT_SEARCHES = 6;

export const POPULAR_SEARCH_CHIPS: SearchChip[] = [
  { id: 'panjabi', query: 'Panjabi', labelEn: 'Panjabi', labelBn: 'পাঞ্জাবি' },
  { id: 'shirt', query: 'Shirt', labelEn: 'Oxford & Linen Shirts', labelBn: 'শার্ট' },
  { id: 'tshirt', query: 'T-Shirt', labelEn: 'Heavyweight Tees', labelBn: 'টি-শার্ট' },
  { id: 'linen', query: 'Linen', labelEn: 'Linen Collection', labelBn: 'লিনেন পোশাক' },
  { id: 'hoodie', query: 'Hoodie', labelEn: 'Hoodies & Jackets', labelBn: 'হুডি ও জ্যাকেট' },
  { id: 'jeans', query: 'Jeans', labelEn: 'Selvedge Jeans', labelBn: 'জিন্স ও ডেনিম' },
  { id: 'kids', query: 'Kids', labelEn: 'Kids Wear', labelBn: 'বাচ্চাদের পোশাক' },
  { id: 'sale', query: 'Sale', labelEn: 'Special Offers', labelBn: 'অফার ও ডিসকাউন্ট' },
];

const SYNONYM_GROUPS: string[][] = [
  ['panjabi', 'punjabi', 'panjabi', 'পাঞ্জাবি', 'পাঞ্জাবী', 'kurta', 'jubba', 'festive'],
  ['shirt', 'shirts', 'শার্ট', 'oxford', 'অক্সফোর্ড', 'formal'],
  ['tshirt', 't-shirt', 'tshirts', 'tee', 'tees', 'টি-শার্ট', 'টিশার্ট', 'crewneck'],
  ['jeans', 'denim', 'pant', 'pants', 'trouser', 'trousers', 'chino', 'chinos', 'জিন্স', 'ডেনিম', 'প্যান্ট', 'ট্রাউজার'],
  ['hoodie', 'hoodies', 'jacket', 'jackets', 'blazer', 'blazers', 'হুডি', 'জ্যাকেট', 'ব্লেজার', 'outerwear'],
  ['dress', 'dresses', 'frock', 'frocks', 'coord', 'co-ord', 'ড্রেস', 'ফ্রক'],
  ['linen', 'লিনেন'],
  ['cotton', 'suro', 'সুতি', 'কটন', 'supima', 'combed'],
  ['silk', 'সিল্ক', 'mulberry'],
  ['men', 'mens', 'gents', 'পুরুষ', 'পুরুষদের', 'ছেলেদের'],
  ['women', 'womens', 'ladies', 'নারী', 'নারীদের', 'মেয়েদের', 'মেয়েদের'],
  ['kids', 'kid', 'child', 'children', 'baby', 'boys', 'girls', 'বাচ্চা', 'বাচ্চাদের', 'শিশু'],
  ['black', 'noir', 'charcoal', 'কালো'],
  ['white', 'ivory', 'alabaster', 'সাদা'],
  ['blue', 'indigo', 'navy', 'নীল', 'ইন্ডিগো'],
  ['green', 'olive', 'সবুজ', 'অলিভ'],
  ['beige', 'cream', 'khaki', 'বেজ', 'ক্রিম'],
  ['pink', 'rose', 'গোলাপি'],
  ['red', 'maroon', 'লাল', 'মেরুন'],
  ['sale', 'offer', 'offers', 'discount', 'discounted', 'অফার', 'ছাড়', 'ছাড়', 'ডিসকাউন্ট'],
  ['new', 'arrival', 'arrivals', 'latest', 'নতুন'],
  ['eid', 'festive', 'উৎসব', 'ঈদ'],
];

const SYNONYM_LOOKUP = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  const normalizedGroup = Array.from(new Set(group.map((term) => normalizeCompact(term))));
  for (const term of normalizedGroup) {
    const existing = SYNONYM_LOOKUP.get(term) || [];
    SYNONYM_LOOKUP.set(term, Array.from(new Set([...existing, ...normalizedGroup])));
  }
}

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFC')
    .replace(/[-_/.,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeCompact(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFC')
    .replace(/[-_/\s.,]+/g, '');
}

export function tokenizeQuery(query: string): string[] {
  const clean = normalizeText(query);
  if (!clean) return [];
  return Array.from(new Set(clean.split(' ').filter(Boolean)));
}

function damerauLevenshtein1(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length < 4 || b.length < 4) return false;

  if (a.length === b.length) {
    let diffs = 0;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) {
        // Check adjacent transposition (e.g. shrit -> shirt)
        if (
          diffs === 0 &&
          i + 1 < a.length &&
          a[i] === b[i + 1] &&
          a[i + 1] === b[i]
        ) {
          i++;
          diffs++;
          continue;
        }
        diffs++;
        if (diffs > 1) return false;
      }
    }
    return diffs <= 1;
  }

  const shorter = a.length < b.length ? a : b;
  const longer = a.length < b.length ? b : a;
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < shorter.length && j < longer.length) {
    if (shorter[i] === longer[j]) {
      i++;
      j++;
    } else if (!skipped) {
      skipped = true;
      j++;
    } else {
      return false;
    }
  }
  return true;
}

interface SearchIndex {
  titleNorm: string;
  titleCompact: string;
  metaNorm: string;
  metaCompact: string;
  variantNorm: string;
  descNorm: string;
  asciiWords: string[];
}

function buildSearchIndex(product: Product): SearchIndex {
  const titleNorm = normalizeText(`${product.name} ${product.nameBn}`);
  const titleCompact = normalizeCompact(`${product.name} ${product.nameBn}`);

  const metaParts = [
    product.categoryName,
    product.categorySlug,
    product.subcategory,
    product.material,
    product.brand,
    product.audience,
    product.gender,
    product.sku,
    ...product.tags,
  ];
  const metaNorm = normalizeText(metaParts.join(' '));
  const metaCompact = normalizeCompact(metaParts.join(' '));

  const activeVariants = product.variants.filter((v) => v.isActive);
  const variantNorm = normalizeText(
    activeVariants.map((v) => `${v.color} ${v.size} ${v.sku}`).join(' ')
  );

  const descNorm = normalizeText(`${product.shortDescription} ${product.description}`);

  const asciiWords = Array.from(
    new Set(
      `${titleNorm} ${metaNorm} ${variantNorm}`
        .split(/\s+/)
        .filter((w) => /^[a-z0-9]{4,}$/.test(w))
    )
  );

  return {
    titleNorm,
    titleCompact,
    metaNorm,
    metaCompact,
    variantNorm,
    descNorm,
    asciiWords,
  };
}

function getExpandedTerms(token: string): string[] {
  const compact = normalizeCompact(token);
  const directSynonyms = SYNONYM_LOOKUP.get(compact);
  if (directSynonyms) return directSynonyms;

  // Also check single-edit match against known synonym keys for common typos like "panjbi" or "hoddie"
  if (/^[a-z]{4,}$/.test(compact)) {
    for (const [key, group] of SYNONYM_LOOKUP.entries()) {
      if (/^[a-z]{4,}$/.test(key) && damerauLevenshtein1(compact, key)) {
        return group;
      }
    }
  }

  return [token];
}

function scoreToken(product: Product, index: SearchIndex, token: string): number {
  const compactToken = normalizeCompact(token);
  if (!compactToken) return 0;

  let score = 0;

  // Direct hits in primary fields
  if (index.titleNorm.includes(token) || index.titleCompact.includes(compactToken)) {
    score = Math.max(score, 40);
  }
  if (index.metaNorm.includes(token) || index.metaCompact.includes(compactToken)) {
    score = Math.max(score, 26);
  }
  if (index.variantNorm.includes(token)) {
    score = Math.max(score, 20);
  }
  if (index.descNorm.includes(token)) {
    score = Math.max(score, 12);
  }

  // Special semantic flags (sale / new arrival)
  const saleTerms = SYNONYM_LOOKUP.get('sale') || [];
  if (saleTerms.includes(compactToken) && product.discountPercentage > 0) {
    score = Math.max(score, 24);
  }
  const newTerms = SYNONYM_LOOKUP.get('new') || [];
  if (newTerms.includes(compactToken) && product.isNewArrival) {
    score = Math.max(score, 22);
  }

  // Synonym & transliteration expansion
  const expanded = getExpandedTerms(token);
  for (const syn of expanded) {
    const synCompact = normalizeCompact(syn);
    if (synCompact === compactToken) continue;
    if (index.titleNorm.includes(syn) || index.titleCompact.includes(synCompact)) {
      score = Math.max(score, 28);
    } else if (index.metaNorm.includes(syn) || index.metaCompact.includes(synCompact)) {
      score = Math.max(score, 18);
    } else if (index.variantNorm.includes(syn)) {
      score = Math.max(score, 15);
    } else if (index.descNorm.includes(syn)) {
      score = Math.max(score, 9);
    }
  }

  const isKnownDomainTerm = SYNONYM_LOOKUP.has(compactToken);

  // Fuzzy 1-edit match on ASCII words ONLY for unknown/misspelled terms when nothing matched yet
  if (score === 0 && !isKnownDomainTerm && /^[a-z]{4,}$/.test(compactToken)) {
    if (index.asciiWords.some((word) => damerauLevenshtein1(compactToken, word))) {
      score = 7;
    }
  }

  // Whole-word match bonus inside product title (so "shirt" ranks Shirts above "t-shirt")
  if (score > 0 && index.titleNorm.split(/\s+/).includes(token)) {
    score += 18;
  }

  return score;
}

export function scoreProductSearch(product: Product, query: string): number {
  const normQuery = normalizeText(query);
  if (!normQuery) return 1;

  const compactQuery = normalizeCompact(query);
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return 1;

  const index = buildSearchIndex(product);

  let totalScore = 0;

  // Every meaningful token should match so multi-word queries like "black panjabi" stay precise
  for (const token of tokens) {
    const tokenScore = scoreToken(product, index, token);
    if (tokenScore <= 0) {
      return 0;
    }
    totalScore += tokenScore;
  }

  // Boost exact / prefix title matches strongly
  if (index.titleNorm === normQuery || index.titleCompact === compactQuery) {
    totalScore += 140;
  } else if (index.titleNorm.startsWith(normQuery) || index.titleCompact.startsWith(compactQuery)) {
    totalScore += 90;
  } else if (index.titleNorm.includes(normQuery) || index.titleCompact.includes(compactQuery)) {
    totalScore += 45;
  }

  // Mild tie-breaker for proven popularity
  totalScore += Math.min(product.soldCount * 0.02, 5) + (product.isBestSeller ? 2 : 0);

  return totalScore;
}

export function searchAndRankProducts(
  products: Product[],
  query: string,
  options?: { preserveOrderOnEmpty?: boolean }
): Product[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return options?.preserveOrderOnEmpty ? [...products] : [...products];
  }

  return products
    .map((product) => ({ product, score: scoreProductSearch(product, trimmed) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.product.soldCount - a.product.soldCount)
    .map((entry) => entry.product);
}

export function getSuggestedSearchLabel(chip: SearchChip, lang: Lang): string {
  return lang === 'bn' ? chip.labelBn : chip.labelEn;
}

export function normalizeRecentSearchEntry(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 60);
}

export function addRecentSearchItem(existing: string[], query: string): string[] {
  const clean = normalizeRecentSearchEntry(query);
  if (!clean) return existing;
  const lower = clean.toLowerCase();
  const deduped = existing.filter((item) => item.toLowerCase() !== lower);
  return [clean, ...deduped].slice(0, MAX_RECENT_SEARCHES);
}
