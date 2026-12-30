'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  computeZoomCursor,
  getNextImageIndex,
  type GalleryMediaItem,
  type ZoomLensGeometry,
} from '@/lib/gallery-zoom';

interface ProductImageGalleryProps {
  images: GalleryMediaItem[];
  productName: string;
  lang: 'bn' | 'en';
  variant?: 'pdp' | 'compact';
  discountPercentage?: number;
}

const PDP_ZOOM_LEVELS = [2, 3, 4] as const;
const LIGHTBOX_ZOOM_LEVELS = [1, 2, 3, 4] as const;

const DEFAULT_ZOOM: ZoomLensGeometry = {
  originX: 50,
  originY: 50,
  lensLeftPct: 30,
  lensTopPct: 30,
  lensWidthPct: 38,
  lensHeightPct: 38,
  bgPosX: 50,
  bgPosY: 50,
};

export function ProductImageGallery({
  images,
  productName,
  lang,
  variant = 'pdp',
  discountPercentage = 0,
}: ProductImageGalleryProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [zoomScale, setZoomScale] = useState<number>(variant === 'compact' ? 2.4 : 2.8);
  const [isHoveringStage, setIsHoveringStage] = useState(false);
  const [tapZoomActive, setTapZoomActive] = useState(false);
  const [zoomGeom, setZoomGeom] = useState<ZoomLensGeometry>(DEFAULT_ZOOM);
  const [isLargeViewport, setIsLargeViewport] = useState(false);

  // High-resolution Lightbox state (PDP)
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxScale, setLightboxScale] = useState<number>(1);
  const [lightboxOrigin, setLightboxOrigin] = useState({ x: 50, y: 50 });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const safeImages = useMemo(
    () =>
      images.length > 0
        ? images
        : [{ id: 'fallback', imageUrl: '/images/prod_women_linen_ivory.jpg', altText: productName }],
    [images, productName]
  );

  const boundedIdx = activeIdx < safeImages.length ? activeIdx : 0;
  const activeImage = safeImages[boundedIdx];

  // Track lg breakpoint for side HD loupe panel vs inline zoom
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsLargeViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Preload all gallery images so hover thumbnail switching is instantaneous
  useEffect(() => {
    if (typeof window === 'undefined') return;
    safeImages.forEach((item) => {
      const preloader = new window.Image();
      preloader.src = item.imageUrl;
    });
  }, [safeImages]);

  const selectImage = useCallback((idx: number) => {
    setActiveIdx(idx);
    setTapZoomActive(false);
  }, []);

  const stepImage = useCallback(
    (delta: number) => {
      setActiveIdx((prev) => getNextImageIndex(prev, delta, safeImages.length));
      setTapZoomActive(false);
    },
    [safeImages.length]
  );

  // Keyboard navigation inside lightbox
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
        setLightboxScale(1);
      } else if (e.key === 'ArrowRight' && safeImages.length > 1) {
        stepImage(1);
      } else if (e.key === 'ArrowLeft' && safeImages.length > 1) {
        stepImage(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, safeImages.length, stepImage]);

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setZoomGeom(computeZoomCursor(e.clientX, e.clientY, rect, zoomScale));
  };

  const showSideLoupe = variant === 'pdp' && isLargeViewport && isHoveringStage;
  const showInlineZoom =
    (variant === 'compact' && (isHoveringStage || tapZoomActive)) ||
    (variant === 'pdp' && !isLargeViewport && (isHoveringStage || tapZoomActive));

  const openLightbox = () => {
    setLightboxScale(2);
    setLightboxOrigin({ x: 50, y: 40 });
    setLightboxOpen(true);
  };

  const handlePrimaryStageClick = () => {
    if (variant === 'pdp') {
      openLightbox();
    } else {
      setTapZoomActive((prev) => !prev);
    }
  };

  return (
    <div
      data-testid="product-image-gallery"
      className={
        variant === 'pdp'
          ? 'flex flex-col-reverse sm:flex-row gap-3.5 sm:gap-4 relative'
          : 'space-y-2.5 relative'
      }
    >
      {/* Thumbnail Rail: switches immediately on hover, focus, or click */}
      {safeImages.length > 1 ? (
        <div
          role="list"
          aria-label={lang === 'bn' ? 'প্রোডাক্ট থাম্বনেইল' : 'Product thumbnails'}
          className={
            variant === 'pdp'
              ? 'flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-visible sm:w-20 shrink-0 pb-1 sm:pb-0'
              : 'flex gap-2 overflow-x-auto pb-0.5'
          }
        >
          {safeImages.map((img, idx) => {
            const isActive = boundedIdx === idx;
            return (
              <button
                key={`${img.id}-${idx}`}
                type="button"
                data-testid={`gallery-thumb-${idx}`}
                aria-label={
                  lang === 'bn'
                    ? `${productName} ছবি ${idx + 1} দেখুন`
                    : `View ${productName} image ${idx + 1}`
                }
                aria-current={isActive ? 'true' : undefined}
                onMouseEnter={() => selectImage(idx)}
                onFocus={() => selectImage(idx)}
                onClick={() => selectImage(idx)}
                className={`${
                  variant === 'pdp'
                    ? 'aspect-[3/4] w-16 sm:w-full rounded-xl'
                    : 'w-12 h-14 rounded-xl'
                } relative overflow-hidden border-2 shrink-0 cursor-pointer transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#D70F64] ${
                  isActive
                    ? 'border-[#D70F64] ring-2 ring-[#D70F64]/20 opacity-100 scale-[1.02]'
                    : 'border-[#F1DCE6] opacity-75 hover:opacity-100 hover:border-[#D70F64]/65'
                }`}
              >
                <img
                  src={img.imageUrl}
                  alt={img.altText || `${productName} view ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Main High-Resolution Interactive Stage */}
      <div className="relative flex-1 min-w-0">
        <div
          ref={stageRef}
          data-testid="gallery-main-stage"
          onMouseEnter={(e) => {
            setIsHoveringStage(true);
            handleStageMouseMove(e);
          }}
          onMouseLeave={() => setIsHoveringStage(false)}
          onMouseMove={handleStageMouseMove}
          className={`relative w-full overflow-hidden bg-[#FFF5F9] border border-[#F1DCE6] ${
            variant === 'pdp'
              ? 'aspect-[3/4] sm:aspect-[4/5] max-h-[580px] rounded-3xl'
              : 'aspect-[4/4.5] rounded-2xl'
          }`}
        >
          <button
            type="button"
            data-testid="gallery-stage-trigger"
            onClick={handlePrimaryStageClick}
            aria-label={
              variant === 'pdp'
                ? lang === 'bn'
                  ? `${productName} হাই-রেজ জুম লাইটবক্স খুলুন`
                  : `Open high-resolution zoom view for ${productName}`
                : lang === 'bn'
                ? `${productName} জুম টগল করুন`
                : `Toggle zoom on ${productName}`
            }
            className={`block w-full h-full text-left focus-visible:outline-2 focus-visible:outline-[#D70F64] ${
              variant === 'pdp' ? 'cursor-zoom-in' : tapZoomActive ? 'cursor-zoom-out' : 'cursor-zoom-in'
            }`}
          >
            <img
              data-testid="gallery-main-image"
              src={activeImage.imageUrl}
              alt={activeImage.altText || productName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top transition-transform duration-150 ease-out will-change-transform"
              style={
                showInlineZoom
                  ? {
                      transform: `scale(${zoomScale})`,
                      transformOrigin: `${zoomGeom.originX}% ${zoomGeom.originY}%`,
                    }
                  : undefined
              }
            />
          </button>

          {/* Desktop Precision Magnifier Reticle (when Side Loupe is active) */}
          {showSideLoupe ? (
            <div
              data-testid="gallery-zoom-lens"
              aria-hidden="true"
              className="pointer-events-none absolute border border-[#D70F64]/80 bg-white/20 shadow-[0_0_0_9999px_rgba(17,24,39,0.08)] rounded-lg transition-[left,top] duration-75 ease-out"
              style={{
                left: `${zoomGeom.lensLeftPct}%`,
                top: `${zoomGeom.lensTopPct}%`,
                width: `${zoomGeom.lensWidthPct}%`,
                height: `${zoomGeom.lensHeightPct}%`,
              }}
            >
              <span className="absolute top-1 left-1 w-2 h-2 border-t-2 border-l-2 border-[#D70F64]" />
              <span className="absolute top-1 right-1 w-2 h-2 border-t-2 border-r-2 border-[#D70F64]" />
              <span className="absolute bottom-1 left-1 w-2 h-2 border-b-2 border-l-2 border-[#D70F64]" />
              <span className="absolute bottom-1 right-1 w-2 h-2 border-b-2 border-r-2 border-[#D70F64]" />
            </div>
          ) : null}

          {/* Discount Badge (kept minimal, top-left) */}
          {discountPercentage > 0 ? (
            <span className="pointer-events-none absolute top-3.5 left-3.5 z-10 bg-[#D70F64] text-white px-2.5 py-1 rounded-md text-xs font-mono font-bold uppercase shadow-xs tabular-nums">
              -{discountPercentage}% {lang === 'bn' ? 'ছাড়' : 'Off'}
            </span>
          ) : null}

          {/* Top-right High-Res Expand / Lightbox Button (PDP) */}
          {variant === 'pdp' ? (
            <button
              type="button"
              data-testid="gallery-expand-btn"
              onClick={openLightbox}
              aria-label={
                lang === 'bn' ? 'পূর্ণ স্ক্রিন হাই-রেজ জুম' : 'Expand high-resolution zoom view'
              }
              className="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-white/95 hover:bg-white text-[#111827] hover:text-[#D70F64] border border-[#F1DCE6] shadow-sm flex items-center justify-center cursor-pointer transition-colors"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          ) : null}

          {/* Prev / Next Gallery Arrows */}
          {safeImages.length > 1 ? (
            <>
              <button
                type="button"
                data-testid="gallery-prev-btn"
                onClick={() => stepImage(-1)}
                aria-label={lang === 'bn' ? 'আগের ছবি' : 'Previous image'}
                className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#111827] hover:text-[#D70F64] border border-[#F1DCE6] shadow-sm flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-testid="gallery-next-btn"
                onClick={() => stepImage(1)}
                aria-label={lang === 'bn' ? 'পরের ছবি' : 'Next image'}
                className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#111827] hover:text-[#D70F64] border border-[#F1DCE6] shadow-sm flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          ) : null}

          {/* Bottom Interactive Zoom Bar (PDP) or Subtle Counter */}
          {variant === 'pdp' ? (
            <div className="absolute inset-x-3.5 bottom-3.5 z-10 flex items-center justify-between gap-2 pointer-events-none">
              <div className="pointer-events-auto inline-flex items-center gap-1 rounded-lg bg-white/95 border border-[#F1DCE6] px-1.5 py-1 shadow-xs">
                <ZoomIn className="w-3.5 h-3.5 text-[#D70F64] ml-1 mr-0.5" />
                {PDP_ZOOM_LEVELS.map((lvl) => {
                  const active = Math.round(zoomScale) === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      data-testid={`gallery-zoom-level-${lvl}`}
                      onClick={() => setZoomScale(lvl)}
                      aria-label={`Set zoom level ${lvl}x`}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold transition-colors cursor-pointer tabular-nums ${
                        active
                          ? 'bg-[#D70F64] text-white'
                          : 'text-[#475569] hover:text-[#111827] hover:bg-[#FFF5F9]'
                      }`}
                    >
                      {lvl}x
                    </button>
                  );
                })}
              </div>

              <span className="bg-white/95 border border-[#F1DCE6] rounded-lg px-2.5 py-1 text-[11px] font-medium text-[#111827] shadow-xs tabular-nums">
                {safeImages.length > 1 ? `${boundedIdx + 1} / ${safeImages.length} · ` : ''}
                {lang === 'bn' ? 'হোভার জুম' : 'Hover zoom'}
              </span>
            </div>
          ) : (
            <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 bg-white/90 border border-[#F1DCE6] rounded-md px-2 py-1 text-[10px] font-semibold text-[#111827] inline-flex items-center gap-1 shadow-xs">
              <ZoomIn className="w-3 h-3 text-[#D70F64]" />
              <span>{lang === 'bn' ? 'হোভার জুম' : 'Hover zoom'}</span>
            </div>
          )}
        </div>

        {/* Desktop PDP Floating High-Resolution Loupe Viewport */}
        {showSideLoupe ? (
          <div
            data-testid="gallery-highres-loupe"
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute top-0 left-[calc(100%+1rem)] z-40 w-[min(430px,34vw)] h-full max-h-[580px] rounded-3xl border border-[#F1DCE6] bg-[#FFF5F9] shadow-2xl overflow-hidden"
          >
            <div
              className="w-full h-full bg-no-repeat"
              style={{
                backgroundImage: `url("${activeImage.imageUrl}")`,
                backgroundSize: `${zoomScale * 100}%`,
                backgroundPosition: `${zoomGeom.bgPosX}% ${zoomGeom.bgPosY}%`,
              }}
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-4 py-3 flex items-center justify-between text-white text-xs">
              <span className="font-semibold truncate">{activeImage.altText || productName}</span>
              <span className="font-mono font-bold tabular-nums shrink-0 ml-2">
                {zoomScale}x HD
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Fullscreen High-Resolution Zoom Inspector Lightbox (PDP) */}
      {lightboxOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="gallery-lightbox"
          aria-label={
            lang === 'bn' ? `${productName} হাই-রেজ প্রিভিউ` : `${productName} high-resolution gallery`
          }
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setLightboxOpen(false);
              setLightboxScale(1);
            }
          }}
          className="fixed inset-0 z-50 bg-[#0F172A]/90 backdrop-blur-xs flex flex-col justify-between p-4 sm:p-6"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-4 text-white max-w-6xl w-full mx-auto">
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">{productName}</p>
              <p className="text-xs text-slate-300 tabular-nums">
                {boundedIdx + 1} / {safeImages.length} ·{' '}
                {lightboxScale > 1
                  ? lang === 'bn'
                    ? 'ডিটেইল দেখতে মাউস ঘোরান'
                    : 'Move cursor to pan high-resolution detail'
                  : lang === 'bn'
                  ? 'জুম করতে নিচের বাটন বা ছবিতে ক্লিক করুন'
                  : 'Click image or select magnification'}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-1 rounded-lg bg-white/10 border border-white/15 p-1">
                {LIGHTBOX_ZOOM_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    data-testid={`lightbox-zoom-${lvl}`}
                    onClick={() => setLightboxScale(lvl)}
                    className={`px-2.5 py-1 rounded text-xs font-mono font-bold cursor-pointer transition-colors tabular-nums ${
                      lightboxScale === lvl
                        ? 'bg-[#D70F64] text-white'
                        : 'text-slate-200 hover:bg-white/15'
                    }`}
                  >
                    {lvl}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                data-testid="lightbox-close-btn"
                onClick={() => {
                  setLightboxOpen(false);
                  setLightboxScale(1);
                }}
                aria-label={lang === 'bn' ? 'লাইটবক্স বন্ধ করুন' : 'Close high-resolution gallery'}
                className="w-9 h-9 rounded-full bg-white text-[#111827] hover:bg-[#FFF5F9] flex items-center justify-center cursor-pointer shadow-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Center High-Res Zoom Stage */}
          <div className="relative flex-1 flex items-center justify-center my-3 overflow-hidden max-w-5xl w-full mx-auto">
            {safeImages.length > 1 ? (
              <button
                type="button"
                onClick={() => stepImage(-1)}
                aria-label={lang === 'bn' ? 'আগের ছবি' : 'Previous image'}
                className="absolute left-2 sm:left-4 z-20 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#111827] flex items-center justify-center shadow-lg cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            ) : null}

            <div
              onMouseMove={(e) => {
                if (lightboxScale <= 1) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const geom = computeZoomCursor(e.clientX, e.clientY, rect, lightboxScale);
                setLightboxOrigin({ x: geom.originX, y: geom.originY });
              }}
              className="relative aspect-[3/4] h-[min(70vh,640px)] max-w-full flex items-center justify-center overflow-hidden rounded-2xl bg-[#FFF5F9] border border-white/15 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setLightboxScale((prev) => (prev > 1 ? 1 : 2.5))}
                aria-label={
                  lightboxScale > 1
                    ? lang === 'bn'
                      ? 'জুম রিসেট করুন'
                      : 'Reset zoom'
                    : lang === 'bn'
                    ? 'হাই-রেজ জুম করুন'
                    : 'Zoom into high-resolution detail'
                }
                className={`w-full h-full flex items-center justify-center ${
                  lightboxScale > 1 ? 'cursor-zoom-out' : 'cursor-zoom-in'
                }`}
              >
                <img
                  data-testid="lightbox-main-image"
                  src={activeImage.imageUrl}
                  alt={activeImage.altText || productName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top transition-transform duration-150 ease-out will-change-transform select-none"
                  style={{
                    transform: `scale(${lightboxScale})`,
                    transformOrigin: `${lightboxOrigin.x}% ${lightboxOrigin.y}%`,
                  }}
                />
              </button>

              <span className="pointer-events-none absolute bottom-3 right-3 rounded-md bg-black/70 text-white px-2.5 py-1 text-[11px] font-mono inline-flex items-center gap-1.5">
                {lightboxScale > 1 ? (
                  <ZoomOut className="w-3.5 h-3.5 text-[#F9C823]" />
                ) : (
                  <ZoomIn className="w-3.5 h-3.5 text-[#F9C823]" />
                )}
                {lightboxScale}x
              </span>
            </div>

            {safeImages.length > 1 ? (
              <button
                type="button"
                onClick={() => stepImage(1)}
                aria-label={lang === 'bn' ? 'পরের ছবি' : 'Next image'}
                className="absolute right-2 sm:right-4 z-20 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#111827] flex items-center justify-center shadow-lg cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            ) : null}
          </div>

          {/* Bottom Lightbox Thumbnail Strip (also switches on hover) */}
          {safeImages.length > 1 ? (
            <div className="flex items-center justify-center gap-2.5 overflow-x-auto pb-1">
              {safeImages.map((img, idx) => (
                <button
                  key={`lb-${img.id}-${idx}`}
                  type="button"
                  data-testid={`lightbox-thumb-${idx}`}
                  aria-label={`${productName} thumbnail ${idx + 1}`}
                  onMouseEnter={() => selectImage(idx)}
                  onFocus={() => selectImage(idx)}
                  onClick={() => selectImage(idx)}
                  className={`w-14 h-18 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                    boundedIdx === idx
                      ? 'border-[#D70F64] ring-2 ring-[#D70F64]/40 opacity-100'
                      : 'border-white/25 opacity-65 hover:opacity-100 hover:border-white/70'
                  }`}
                >
                  <img
                    src={img.imageUrl}
                    alt={img.altText || `${productName} view ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </button>
              ))}
            </div>
          ) : (
            <div className="h-2" />
          )}
        </div>
      ) : null}
    </div>
  );
}
