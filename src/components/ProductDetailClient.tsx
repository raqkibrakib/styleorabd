'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Camera,
  Check,
  Heart,
  Minus,
  Plus,
  QrCode,
  RotateCcw,
  Ruler,
  ShieldCheck,
  Star,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react';
import type { Product, ProductReview } from '@/types/fashion';
import { useStore } from '@/components/StoreProvider';
import { authFetch } from '@/lib/auth-client';
import { ProductCard } from '@/components/ProductCard';
import { QrCodeCard } from '@/components/QrCodeCard';
import { formatBdt, getCategoryLabel, SIZE_GUIDE_ADULT, SIZE_GUIDE_KIDS } from '@/lib/bangladesh';

interface ProductDetailClientProps {
  product: Product;
  initialReviews: ProductReview[];
  relatedProducts: Product[];
  allCatalog: Product[];
}

export function ProductDetailClient({
  product,
  initialReviews,
  relatedProducts,
  allCatalog,
}: ProductDetailClientProps) {
  const router = useRouter();
  const {
    lang,
    user,
    deliveryLocation,
    addToCart,
    wishlistIds,
    toggleWishlist,
    recentlyViewedIds,
    markProductViewed,
    showToast,
  } = useStore();

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });

  const availableColors = useMemo(
    () => Array.from(new Map(product.variants.map((v) => [v.color, v.colorHex])).entries()),
    [product.variants]
  );

  const [selectedColor, setSelectedColor] = useState<string>(
    availableColors[0]?.[0] || ''
  );

  const sizesForColor = useMemo(
    () => product.variants.filter((v) => v.color === selectedColor && v.isActive),
    [product.variants, selectedColor]
  );

  const [selectedSize, setSelectedSize] = useState<string>(() => {
    const firstInStock = product.variants.find(
      (v) => v.color === (availableColors[0]?.[0] || '') && v.stockQuantity > 0
    );
    return firstInStock?.size || product.variants[0]?.size || '';
  });

  const selectedVariant = useMemo(() => {
    return (
      product.variants.find(
        (v) => v.color === selectedColor && v.size === selectedSize && v.isActive
      ) ||
      sizesForColor[0] ||
      product.variants[0]
    );
  }, [product.variants, selectedColor, selectedSize, sizesForColor]);

  const [quantity, setQuantity] = useState(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState(`https://styleora.bd/products/${product.slug}`);
  const [reviews, setReviews] = useState<ProductReview[]>(initialReviews);
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);

  // Review form state with Photo Upload support
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [revPhotos, setRevPhotos] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [revSubmitting, setRevSubmitting] = useState(false);

  useEffect(() => {
    markProductViewed(product.id);
    if (typeof window !== 'undefined') {
      setShareUrl(`${window.location.origin}/products/${product.slug}`);
    }
  }, [product.id, product.slug, markProductViewed]);

  useEffect(() => {
    if (!sizeGuideOpen && !lightboxPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSizeGuideOpen(false);
        setLightboxPhoto(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sizeGuideOpen, lightboxPhoto]);

  const isWishlisted = wishlistIds.includes(product.id);
  const isKidsProduct = ['kids', 'boys', 'girls'].includes(product.audience);
  const images = product.galleryImages.length
    ? product.galleryImages
    : [{ id: 1, productId: product.id, imageUrl: product.mainImageUrl, altText: product.name, sortOrder: 0 }];

  const activeImage = images[activeImageIdx] || images[0];
  const unitPrice = Math.round(
    (product.discountedPrice ?? product.originalPrice) + (selectedVariant?.priceAdjustment || 0)
  );
  const origPrice = Math.round(
    product.originalPrice + (selectedVariant?.priceAdjustment || 0)
  );
  const stockCount = selectedVariant?.stockQuantity ?? 0;

  const recentlyViewedProducts = useMemo(() => {
    return recentlyViewedIds
      .filter((id) => id !== product.id)
      .map((id) => allCatalog.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p))
      .slice(0, 4);
  }, [recentlyViewedIds, product.id, allCatalog]);

  const handleColorPick = (colorName: string) => {
    setSelectedColor(colorName);
    const matching = product.variants.filter((v) => v.color === colorName && v.isActive);
    const preferred =
      matching.find((v) => v.size === selectedSize && v.stockQuantity > 0) ||
      matching.find((v) => v.stockQuantity > 0) ||
      matching[0];
    if (preferred) setSelectedSize(preferred.size);
    setQuantity(1);
  };

  const handleAdd = (goCheckout = false) => {
    if (!selectedVariant || selectedVariant.stockQuantity <= 0) {
      showToast('Selected size & color is out of stock.');
      return;
    }
    addToCart(product, selectedVariant, quantity);
    if (goCheckout) {
      router.push('/checkout');
    }
  };

  const handleReviewPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!user) {
      showToast('Please sign in first to attach review photos.');
      router.push(`/login?next=/products/${product.slug}`);
      return;
    }
    const files = Array.from(e.target.files || []).slice(0, Math.max(0, 3 - revPhotos.length));
    if (!files.length) return;
    setUploadingPhoto(true);
    try {
      const urls: string[] = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('bucket', 'review-photos');
        const res = await authFetch('/api/admin/upload', { method: 'POST', body: fd });
        const json = await res.json();
        if (res.ok && json.url) {
          urls.push(json.url);
        }
      }
      if (urls.length) {
        setRevPhotos((prev) => [...prev, ...urls].slice(0, 3));
        showToast(`${urls.length} photo(s) attached to review`);
      } else {
        showToast('Could not upload photo. Ensure image is JPG/PNG/WEBP under 5MB.');
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('Please sign in to post a review.');
      router.push(`/login?next=/products/${product.slug}`);
      return;
    }
    setRevSubmitting(true);
    try {
      const res = await authFetch(`/api/products/${product.slug}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating: revRating,
          title: revTitle,
          comment: revComment,
          imageUrls: revPhotos,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to submit review.');
      } else {
        setReviews((prev) => [data.review, ...prev]);
        setRevTitle('');
        setRevComment('');
        setRevPhotos([]);
        showToast('Thank you! Your review has been published.');
      }
    } catch {
      showToast('Unable to submit review.');
    } finally {
      setRevSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-8 sm:py-12">
      {/* Breadcrumb */}
      <nav className="text-[11px] uppercase tracking-[0.16em] text-[#475569] mb-6 flex flex-wrap items-center gap-2 font-semibold">
        <Link href="/" className="hover:text-[#D70F64]">
          {lang === 'bn' ? 'হোম' : 'Home'}
        </Link>
        <span>/</span>
        <Link href={`/collections/${product.categorySlug}`} className="hover:text-[#D70F64]">
          {getCategoryLabel(product.categorySlug, lang, product.categoryName)}
        </Link>
        <span>/</span>
        <span className="text-[#111827]">
          {lang === 'bn' && product.nameBn ? product.nameBn : product.name}
        </span>
      </nav>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
        {/* Left: Multi-Image Gallery with Zoom */}
        <div className="lg:col-span-7 flex flex-col-reverse sm:flex-row gap-4">
          {images.length > 1 ? (
            <div className="flex sm:flex-col gap-3 overflow-x-auto sm:w-20 shrink-0">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`aspect-[3/4] w-16 sm:w-full rounded-xl overflow-hidden border-2 cursor-pointer ${
                    activeImageIdx === idx ? 'border-[#D70F64]' : 'border-[#F1DCE6] opacity-75'
                  }`}
                >
                  <img src={img.imageUrl} alt={img.altText} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          ) : null}

          <div
            className="relative flex-1 aspect-[3/4] rounded-3xl bg-[#FFF5F9] border border-[#F1DCE6] overflow-hidden cursor-zoom-in"
            onMouseEnter={() => setZoomActive(true)}
            onMouseLeave={() => setZoomActive(false)}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 100;
              const y = ((e.clientY - rect.top) / rect.height) * 100;
              setZoomOrigin({ x, y });
            }}
          >
            <img
              src={activeImage.imageUrl}
              alt={product.name}
              className="w-full h-full object-cover transition-transform duration-200"
              style={{
                transform: zoomActive ? 'scale(1.6)' : 'scale(1)',
                transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
              }}
            />
            {product.discountPercentage > 0 ? (
              <span className="absolute top-4 left-4 bg-[#D70F64] text-white px-3 py-1 rounded-full text-xs font-mono font-bold uppercase shadow-sm">
                -{product.discountPercentage}% {lang === 'bn' ? 'ছাড়' : 'Off'}
              </span>
            ) : null}
            <span className="absolute bottom-4 right-4 bg-white/90 rounded-full px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1.5 text-[#111827] shadow-xs">
              <ZoomIn className="w-3.5 h-3.5 text-[#D70F64]" />{' '}
              {lang === 'bn' ? 'জুম করতে হোভার করুন' : 'Hover to zoom'}
            </span>
          </div>
        </div>

        {/* Right: Variant Configurator & Per-Size/Color Inventory Control */}
        <div className="lg:col-span-5 space-y-6">
          <div className="border-b border-[#F1DCE6] pb-5 space-y-2">
            <div className="flex items-center justify-between text-xs uppercase tracking-[0.14em] text-[#D70F64] font-bold">
              <span>{product.brand} · {getCategoryLabel(product.categorySlug, lang, product.categoryName)}</span>
              <span className="font-mono text-[#475569]">{selectedVariant?.sku || product.sku}</span>
            </div>

            <h1 className="font-editorial text-3xl sm:text-4xl text-[#111827]">
              {lang === 'bn' && product.nameBn ? product.nameBn : product.name}
            </h1>

            <div className="flex items-center gap-4 pt-1">
              <div className="flex items-baseline gap-2.5 font-mono tabular-nums">
                <span className="text-2xl font-extrabold text-[#111827]">
                  {formatBdt(unitPrice, lang)}
                </span>
                {product.discountedPrice && product.discountedPrice < product.originalPrice ? (
                  <span className="text-base text-[#64748B] line-through">
                    {formatBdt(origPrice, lang)}
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-1 text-xs text-[#475569]">
                <Star className="w-4 h-4 fill-[#F9C823] text-[#F9C823]" />
                <span className="font-bold text-[#111827]">{product.ratingAvg}</span>
                <span>({reviews.length} {lang === 'bn' ? 'রিভিউ' : 'reviews'})</span>
              </div>
            </div>

            <p className="text-sm text-[#475569] pt-1 leading-relaxed">
              {product.shortDescription}
            </p>
          </div>

          {/* Color Picker */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="uppercase tracking-wider font-semibold text-[#475569]">
                {lang === 'bn' ? 'কালার:' : 'Color:'} <strong className="text-[#111827]">{selectedColor}</strong>
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {availableColors.map(([colorName, hex]) => {
                const active = colorName === selectedColor;
                const colorTotal = product.variants
                  .filter((v) => v.color === colorName && v.isActive)
                  .reduce((sum, v) => sum + v.stockQuantity, 0);
                return (
                  <button
                    key={colorName}
                    type="button"
                    onClick={() => handleColorPick(colorName)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs transition-colors cursor-pointer ${
                      active
                        ? 'border-[#D70F64] bg-[#D70F64]/10 text-[#111827] font-bold'
                        : 'border-[#F1DCE6] hover:border-[#D70F64]'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-[#CBD5E1]"
                      style={{ backgroundColor: hex }}
                    />
                    <span>{colorName}</span>
                    <span className="text-[10px] font-mono text-[#475569]">({colorTotal})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Picker with Live Per-Size Stock Pieces */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="uppercase tracking-wider font-semibold text-[#475569]">
                {lang === 'bn' ? 'সাইজ বাছাই করুন:' : 'Select Size:'} <strong className="text-[#111827]">{selectedSize}</strong>
              </span>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D70F64] hover:underline cursor-pointer"
              >
                <Ruler className="w-3.5 h-3.5" /> {lang === 'bn' ? 'সাইজ গাইড' : 'Size Guide'}
              </button>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {sizesForColor.map((v) => {
                const active = v.size === selectedSize;
                const soldOut = v.stockQuantity <= 0;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={soldOut}
                    onClick={() => {
                      setSelectedSize(v.size);
                      setQuantity(1);
                    }}
                    className={`py-2 px-1 rounded-xl text-xs font-mono border transition-colors flex flex-col items-center cursor-pointer ${
                      soldOut
                        ? 'border-[#F1DCE6] text-slate-300 line-through cursor-not-allowed bg-[#FFF5F9]'
                        : active
                          ? 'border-[#D70F64] bg-[#D70F64] text-white font-bold shadow-xs'
                          : 'border-[#F1DCE6] hover:border-[#D70F64] bg-white'
                    }`}
                  >
                    <span>{v.size}</span>
                    <span
                      className={`text-[9px] mt-0.5 ${
                        active ? 'text-[#F9C823]' : v.stockQuantity <= 5 ? 'text-[#D70F64]' : 'text-[#475569]'
                      }`}
                    >
                      {lang === 'bn'
                        ? soldOut
                          ? 'স্টক শেষ'
                          : `${v.stockQuantity} পিস`
                        : soldOut
                        ? '0 pcs'
                        : `${v.stockQuantity} pcs`}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className={`text-xs font-mono font-semibold ${stockCount <= 5 && stockCount > 0 ? 'text-[#D70F64]' : 'text-[#111827]'}`}>
              {stockCount > 0
                ? stockCount <= 5
                  ? lang === 'bn'
                    ? `সীমিত স্টক — ${selectedColor} / ${selectedSize} সাইজে মাত্র ${stockCount} পিস বাকি আছে!`
                    : `Low stock — only ${stockCount} pieces left in ${selectedColor} / ${selectedSize}!`
                  : lang === 'bn'
                  ? `${deliveryLocation.area}, ${deliveryLocation.district} ঠিকানায় পাঠানোর জন্য ${stockCount} পিস রেডি স্টকে আছে`
                  : `${stockCount} pieces ready for express dispatch to ${deliveryLocation.area}, ${deliveryLocation.district}`
                : lang === 'bn'
                ? 'এই সাইজ ও কালারটি বর্তমানে স্টকে নেই'
                : 'Out of stock in selected combination'}
            </p>
          </div>

          {/* Quantity + Actions */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center rounded-full border border-[#F1DCE6] h-12 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3.5 h-full hover:bg-[#FFF5F9] cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-4 text-sm font-mono font-bold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, stockCount), q + 1))}
                  className="px-3.5 h-full hover:bg-[#FFF5F9] cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={stockCount <= 0}
                onClick={() => handleAdd(false)}
                className="flex-1 h-12 rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white text-xs uppercase tracking-[0.12em] font-extrabold transition-colors disabled:opacity-40 cursor-pointer shadow-sm"
              >
                {stockCount > 0 ? (lang === 'bn' ? 'ব্যাগে যোগ করুন' : 'Add to Bag') : (lang === 'bn' ? 'স্টক শেষ' : 'Out of Stock')}
              </button>

              <button
                type="button"
                onClick={() => void toggleWishlist(product.id)}
                aria-label="Toggle wishlist"
                className="h-12 w-12 rounded-full border border-[#F1DCE6] flex items-center justify-center hover:border-[#D70F64] cursor-pointer"
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#D70F64] text-[#D70F64]' : ''}`} />
              </button>

              <button
                type="button"
                data-testid="product-qr-toggle"
                onClick={() => setQrOpen((v) => !v)}
                aria-label={lang === 'bn' ? 'পণ্য শেয়ার QR কোড' : 'Product QR Code'}
                className={`h-12 w-12 rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
                  qrOpen
                    ? 'border-[#D70F64] bg-[#D70F64] text-white'
                    : 'border-[#F1DCE6] text-[#111827] hover:border-[#D70F64] hover:text-[#D70F64]'
                }`}
                title={lang === 'bn' ? 'QR কোড শেয়ার করুন' : 'Scan or Share QR'}
              >
                <QrCode className="w-4 h-4" />
              </button>
            </div>

            {qrOpen ? (
              <QrCodeCard
                value={shareUrl}
                title={product.name}
                titleBn={product.nameBn || product.name}
                subtitle="Scan QR to view sizes, price & instant checkout on mobile."
                subtitleBn="মোবাইলে দ্রুত সাইজ দেখতে বা বন্ধুকে শেয়ার করতে QR স্ক্যান করুন।"
                downloadFileName={`${product.slug}-qr.png`}
                compact
              />
            ) : null}

            <button
              type="button"
              disabled={stockCount <= 0}
              onClick={() => handleAdd(true)}
              className="w-full h-12 rounded-full bg-[#111827] hover:bg-[#B80B54] text-white text-xs uppercase tracking-[0.12em] font-extrabold transition-colors disabled:opacity-40 cursor-pointer shadow-sm"
            >
              {lang === 'bn' ? 'এখনই অর্ডার করুন — ক্যাশ অন ডেলিভারি / বিকাশ' : 'Order Now — COD / bKash Checkout'}
            </button>
          </div>

          {/* Fabric, Delivery & Returns */}
          <div className="border-t border-[#F1DCE6] pt-5 space-y-4 text-sm">
            <div>
              <h2 className="text-xs uppercase tracking-[0.14em] font-bold text-[#D70F64] mb-1.5">
                {lang === 'bn' ? 'কাপড় ও কারিগরি বিবরণ' : 'Fabric & Craftsmanship'}
              </h2>
              <p className="text-[#475569] leading-relaxed">{product.description}</p>
              <p className="text-xs font-mono font-semibold text-[#111827] mt-2">
                {lang === 'bn' ? 'উপাদান:' : 'Material:'} {product.material}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#F1DCE6] text-xs">
              <div className="flex items-start gap-2">
                <Truck className="w-4 h-4 text-[#D70F64] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">{lang === 'bn' ? 'ঢাকায় ২৪–৪৮ ঘণ্টা' : 'Dhaka 24–48H'}</p>
                  <p className="text-[#475569]">{lang === 'bn' ? '৳৭০ · ৬৪ জেলা ৳১৩০' : '৳70 · 64 Districts ৳130'}</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <RotateCcw className="w-4 h-4 text-[#D70F64] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">{lang === 'bn' ? '৭ দিনে এক্সচেঞ্জ' : '7-Day Exchange'}</p>
                  <p className="text-[#475569]">{lang === 'bn' ? 'সহজে সাইজ পরিবর্তন' : 'Easy size swap pickup'}</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#D70F64] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">{lang === 'bn' ? 'COD + বিকাশ' : 'COD + bKash'}</p>
                  <p className="text-[#475569]">{lang === 'bn' ? 'হাতে পেয়ে বা বিকাশে পেমেন্ট' : 'Pay on delivery or mobile'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Photo Reviews Section */}
      <section className="mt-16 pt-12 border-t border-[#F1DCE6] grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-script text-3xl sm:text-4xl text-[#D70F64]">
            {lang === 'bn' ? 'ক্রেতাদের ছবি ও রিভিউ' : 'Customer Reviews'}
          </h2>
          <p className="text-sm text-[#475569]">
            {lang === 'bn'
              ? 'স্টাইলোরা বাংলাদেশের ক্রেতাদের প্রকৃত ছবি ও অভিজ্ঞতা।'
              : 'Verified feedback and customer photos from STYLEORA shoppers across Bangladesh.'}
          </p>

          <form onSubmit={handleReviewSubmit} className="rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] p-6 space-y-3.5">
            <h3 className="text-xs uppercase tracking-wider font-extrabold text-[#111827]">
              {lang === 'bn' ? 'ছবি সহ রিভিউ লিখুন' : 'Write a Review (With Photos)'}
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#475569]">{lang === 'bn' ? 'রেটিং:' : 'Rating:'}</span>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRevRating(star)}
                  className="p-0.5 cursor-pointer"
                >
                  <Star
                    className={`w-5 h-5 ${
                      star <= revRating ? 'fill-[#F9C823] text-[#F9C823]' : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              value={revTitle}
              onChange={(e) => setRevTitle(e.target.value)}
              placeholder={lang === 'bn' ? 'শিরোনাম (যেমন: দারুণ ফিট ও আরামদায়ক কাপড়)' : 'Summary headline (e.g. True to size & breathable)'}
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3.5 py-2.5 text-xs outline-none focus:border-[#D70F64]"
            />
            <textarea
              required
              rows={3}
              value={revComment}
              onChange={(e) => setRevComment(e.target.value)}
              placeholder={lang === 'bn' ? 'পোশাকের কাপড়, সাইজ ও ডেলিভারি সম্পর্কে লিখুন...' : 'Share fabric feel, fit, and delivery experience...'}
              className="w-full rounded-xl border border-[#F1DCE6] bg-white px-3.5 py-2.5 text-xs outline-none focus:border-[#D70F64]"
            />

            {/* Upload customer photos (up to 3) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#475569]">
                  {lang === 'bn' ? `পোশাকের ছবি যোগ করুন (${revPhotos.length}/৩)` : `Add Outfit Photos (${revPhotos.length}/3)`}
                </label>
                {revPhotos.length < 3 ? (
                  <label className="inline-flex items-center gap-1.5 rounded-full border border-[#D70F64] bg-white px-3 py-1 text-[11px] font-bold text-[#D70F64] hover:bg-[#FFF5F9] cursor-pointer">
                    <Camera className="w-3.5 h-3.5" />
                    {uploadingPhoto ? '...' : lang === 'bn' ? 'ছবি দিন' : 'Attach Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleReviewPhotoUpload}
                      className="hidden"
                    />
                  </label>
                ) : null}
              </div>

              {revPhotos.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {revPhotos.map((url, idx) => (
                    <div key={idx} className="relative w-16 h-16 rounded-xl overflow-hidden border border-[#F1DCE6] bg-white">
                      <img src={url} alt={`Review upload ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setRevPhotos((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#D70F64] text-white text-[10px] flex items-center justify-center"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={revSubmitting || uploadingPhoto}
              className="w-full rounded-full bg-[#D70F64] hover:bg-[#B80B54] text-white px-5 py-3 text-xs font-extrabold uppercase tracking-wider disabled:opacity-60 cursor-pointer"
            >
              {revSubmitting
                ? '...'
                : user
                ? lang === 'bn'
                  ? 'রিভিউ প্রকাশ করুন'
                  : 'Publish Review'
                : lang === 'bn'
                ? 'রিভিউ দিতে সাইন ইন করুন'
                : 'Sign In to Review'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {reviews.length === 0 ? (
            <p className="text-sm text-[#475569] rounded-2xl border border-[#F1DCE6] p-6">
              {lang === 'bn' ? 'এই পোশাকটির প্রথম রিভিউ দিন!' : 'Be the first to review this piece after your order arrives.'}
            </p>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="rounded-2xl border border-[#F1DCE6] bg-white p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: r.rating }).map((_, idx) => (
                      <Star key={idx} className="w-4 h-4 fill-[#F9C823] text-[#F9C823]" />
                    ))}
                  </div>
                  {r.isVerifiedPurchase ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      <Check className="w-3 h-3" /> {lang === 'bn' ? 'যাচাইকৃত ক্রয়' : 'Verified Purchase'}
                    </span>
                  ) : null}
                </div>
                <h4 className="text-sm font-bold text-[#111827]">{r.title}</h4>
                <p className="text-sm text-[#475569]">{r.comment}</p>

                {r.imageUrls && r.imageUrls.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {r.imageUrls.map((imgUrl, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setLightboxPhoto(imgUrl)}
                        className="w-16 h-20 rounded-xl overflow-hidden border border-[#F1DCE6] hover:border-[#D70F64] transition-colors cursor-pointer"
                      >
                        <img
                          src={imgUrl}
                          alt={`Customer photo ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                ) : null}

                <p className="text-xs text-[#64748B] font-medium">
                  {r.reviewerName} · {new Date(r.createdAt).toLocaleDateString()}
                </p>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 ? (
        <section className="mt-14 pt-10 border-t border-[#F1DCE6]">
          <h2 className="font-editorial text-2xl sm:text-3xl text-[#111827] mb-5">
            {lang === 'bn' ? 'আপনার পছন্দ হতে পারে' : 'You May Also Like'}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      ) : null}

      {/* Recently Viewed */}
      {recentlyViewedProducts.length > 0 ? (
        <section className="mt-14 pt-10 border-t border-[#F1DCE6]">
          <h2 className="font-editorial text-2xl sm:text-3xl text-[#111827] mb-5">
            {lang === 'bn' ? 'সম্প্রতি দেখা হয়েছে' : 'Recently Viewed'}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {recentlyViewedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      ) : null}

      {/* Size Guide Modal */}
      {sizeGuideOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isKidsProduct ? 'Kids Size Guide' : 'Adult Tailoring Size Guide'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSizeGuideOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-[#E2E8F0] max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="font-editorial text-2xl">
                {isKidsProduct ? 'Kids Size Guide (2Y–6Y)' : 'Adult Tailoring Size Guide'}
              </h3>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                aria-label={lang === 'bn' ? 'সাইজ গাইড বন্ধ করুন' : 'Close size guide'}
                className="p-1.5 rounded-full hover:bg-[#F4F7FA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {isKidsProduct ? (
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[#475569] uppercase">
                    <th className="py-2">Size</th>
                    <th className="py-2">Age</th>
                    <th className="py-2">Height</th>
                    <th className="py-2">Chest</th>
                    <th className="py-2">Waist</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4F7FA] font-mono">
                  {SIZE_GUIDE_KIDS.map((row) => (
                    <tr key={row.size}>
                      <td className="py-2 font-semibold">{row.size}</td>
                      <td className="py-2">{row.age}</td>
                      <td className="py-2">{row.height}</td>
                      <td className="py-2">{row.chest}</td>
                      <td className="py-2">{row.waist}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[#475569] uppercase">
                    <th className="py-2">Size</th>
                    <th className="py-2">Chest</th>
                    <th className="py-2">Length</th>
                    <th className="py-2">Shoulder</th>
                    <th className="py-2">Waist</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4F7FA] font-mono">
                  {SIZE_GUIDE_ADULT.map((row) => (
                    <tr key={row.size}>
                      <td className="py-2 font-semibold">{row.size}</td>
                      <td className="py-2">{row.chest}</td>
                      <td className="py-2">{row.length}</td>
                      <td className="py-2">{row.shoulder}</td>
                      <td className="py-2">{row.waist}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : null}

      {/* Review Photo Lightbox */}
      {lightboxPhoto ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'bn' ? 'ছবি প্রিভিউ' : 'Customer photo preview'}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-xl w-full bg-white rounded-3xl p-3 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              aria-label={lang === 'bn' ? 'ছবি প্রিভিউ বন্ধ করুন' : 'Close photo preview'}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white text-[#111827] flex items-center justify-center shadow-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img src={lightboxPhoto} alt="Customer photo preview" className="w-full max-h-[75vh] object-contain rounded-2xl" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
