import type { Product, ProductReview } from '@/types/fashion';

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface FaqEntry {
  q: string;
  a: string;
}

/**
 * Resolves the canonical site origin without a trailing slash.
 */
export function getSiteUrl(): string {
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const vercelUrl = vercelHost
    ? /^https?:\/\//i.test(vercelHost)
      ? vercelHost
      : `https://${vercelHost}`
    : '';
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    vercelUrl ||
    process.env.APP_URL?.trim() ||
    'https://styleorabd.vercel.app';
  return raw.replace(/\/+$/, '');
}

/**
 * Converts a relative path or URL into an absolute URL against the site origin.
 */
export function absoluteUrl(pathOrUrl: string, siteUrl: string = getSiteUrl()): string {
  const cleanSite = siteUrl.replace(/\/+$/, '');
  if (!pathOrUrl) return cleanSite;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${cleanSite}${normalizedPath}`;
}

/**
 * Serializes JSON-LD safely for inline <script type="application/ld+json"> injection.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/**
 * Clamps SEO meta description text cleanly within snippet-friendly length bounds.
 */
export function truncateMetaDescription(text: string, maxLen: number = 158): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

export function buildOrganizationJsonLd(siteUrl: string = getSiteUrl()) {
  const cleanSite = siteUrl.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'ClothingStore',
    name: 'STYLEORA',
    url: cleanSite,
    logo: absoluteUrl('/icon.svg', cleanSite),
    image: absoluteUrl('/images/hero_cartoon_women.jpg', cleanSite),
    description:
      'Contemporary fashion store in Bangladesh offering menswear, womenswear, kids outfits, denim, and hand-embroidered Panjabis with Cash on Delivery, bKash, Nagad & SSLCommerz.',
    areaServed: {
      '@type': 'Country',
      name: 'Bangladesh',
    },
    currenciesAccepted: 'BDT',
    paymentAccepted: 'Cash on Delivery, bKash, Nagad, Visa, Mastercard, AMEX',
    priceRange: '৳৳',
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Dhaka',
      addressCountry: 'BD',
    },
    hasMerchantReturnPolicy: {
      '@type': 'MerchantReturnPolicy',
      applicableCountry: 'BD',
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
      merchantReturnDays: 7,
      returnMethod: 'https://schema.org/ReturnByMail',
    },
  };
}

export function buildWebSiteJsonLd(siteUrl: string = getSiteUrl()) {
  const cleanSite = siteUrl.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'STYLEORA',
    url: cleanSite,
    inLanguage: ['bn-BD', 'en-US'],
    potentialAction: {
      '@type': 'SearchAction',
      target: `${cleanSite}/search?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[], siteUrl: string = getSiteUrl()) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: absoluteUrl(item.path, siteUrl),
    })),
  };
}

export function buildProductJsonLd(
  product: Product,
  reviews: ProductReview[],
  siteUrl: string = getSiteUrl()
) {
  const productUrl = absoluteUrl(`/products/${product.slug}`, siteUrl);
  const price = product.discountedPrice ?? product.originalPrice;
  const hasStock = product.variants.some((v) => v.isActive && v.stockQuantity > 0);
  const imageSet = Array.from(
    new Set(
      [
        product.mainImageUrl,
        ...(product.galleryImages?.map((g) => g.imageUrl) || []),
      ].filter(Boolean)
    )
  ).map((img) => absoluteUrl(img, siteUrl));

  const reviewCount = Math.max(reviews.length, product.reviewCount || 0);
  const ratingValue =
    reviews.length > 0
      ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1))
      : product.ratingAvg;

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: truncateMetaDescription(
      product.seoDescription || product.shortDescription || product.description || product.name,
      300
    ),
    image: imageSet,
    sku: product.sku || product.variants[0]?.sku || `STY-${product.id}`,
    brand: {
      '@type': 'Brand',
      name: product.brand || 'STYLEORA',
    },
    category: product.categoryName || product.categorySlug,
    url: productUrl,
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'BDT',
      price: String(price),
      availability: hasStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        name: 'STYLEORA',
      },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: 'BD',
        },
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: '70',
          currency: 'BDT',
        },
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'BD',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 7,
      },
    },
  };

  if (reviewCount > 0 && ratingValue > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: String(ratingValue),
      reviewCount: String(reviewCount),
      bestRating: '5',
      worstRating: '1',
    };
  }

  if (reviews.length > 0) {
    schema.review = reviews.slice(0, 5).map((r) => ({
      '@type': 'Review',
      author: {
        '@type': 'Person',
        name: r.reviewerName,
      },
      reviewRating: {
        '@type': 'Rating',
        ratingValue: String(r.rating),
        bestRating: '5',
        worstRating: '1',
      },
      reviewBody: r.comment,
      datePublished: r.createdAt ? r.createdAt.slice(0, 10) : undefined,
    }));
  }

  return schema;
}

export function buildItemListJsonLd(
  title: string,
  products: Product[],
  siteUrl: string = getSiteUrl()
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: title,
    numberOfItems: products.length,
    itemListElement: products.slice(0, 24).map((p, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      url: absoluteUrl(`/products/${p.slug}`, siteUrl),
      name: p.name,
    })),
  };
}

export function buildFaqJsonLd(faqs: FaqEntry[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((entry) => ({
      '@type': 'Question',
      name: entry.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: entry.a,
      },
    })),
  };
}
