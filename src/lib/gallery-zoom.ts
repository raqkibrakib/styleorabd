export interface GalleryMediaItem {
  id: string | number;
  imageUrl: string;
  altText: string;
}

export interface ZoomLensGeometry {
  /** Normalized cursor origin inside image (0..100%) */
  originX: number;
  originY: number;
  /** Clamped magnifier lens box position & size in percentages (0..100%) */
  lensLeftPct: number;
  lensTopPct: number;
  lensWidthPct: number;
  lensHeightPct: number;
  /** Exact background-position percentages (0..100%) aligned to the lens */
  bgPosX: number;
  bgPosY: number;
}

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * Computes clamped cursor origin, magnifier lens overlay bounds, and
 * 1:1 synchronized high-resolution zoom viewport coordinates.
 */
export function computeZoomCursor(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  zoomScale = 2.6
): ZoomLensGeometry {
  const safeScale = Math.max(1.2, zoomScale);
  const safeWidth = rect.width > 0 ? rect.width : 1;
  const safeHeight = rect.height > 0 ? rect.height : 1;

  const rawOriginX = ((clientX - rect.left) / safeWidth) * 100;
  const rawOriginY = ((clientY - rect.top) / safeHeight) * 100;

  const originX = clamp(rawOriginX, 0, 100);
  const originY = clamp(rawOriginY, 0, 100);

  const lensSizePct = clamp(100 / safeScale, 15, 70);
  const halfLens = lensSizePct / 2;

  const lensLeftPct = clamp(originX - halfLens, 0, 100 - lensSizePct);
  const lensTopPct = clamp(originY - halfLens, 0, 100 - lensSizePct);

  const travelRange = 100 - lensSizePct;
  const bgPosX = travelRange > 0 ? clamp((lensLeftPct / travelRange) * 100, 0, 100) : 50;
  const bgPosY = travelRange > 0 ? clamp((lensTopPct / travelRange) * 100, 0, 100) : 50;

  return {
    originX,
    originY,
    lensLeftPct,
    lensTopPct,
    lensWidthPct: lensSizePct,
    lensHeightPct: lensSizePct,
    bgPosX,
    bgPosY,
  };
}

/**
 * Wraps gallery navigation index smoothly in both directions.
 */
export function getNextImageIndex(currentIdx: number, delta: number, total: number): number {
  if (total <= 0) return 0;
  return (((currentIdx + delta) % total) + total) % total;
}

/**
 * Builds a deduplicated, non-empty gallery list prioritizing mainImageUrl
 * followed by distinct additional product gallery images.
 */
export function dedupeGalleryImages(
  mainImageUrl: string,
  productTitle: string,
  galleryImages?: Array<{ id?: string | number; imageUrl: string; altText?: string }>
): GalleryMediaItem[] {
  const seen = new Set<string>();
  const items: GalleryMediaItem[] = [];

  const pushUnique = (url: string, altText: string, id: string | number) => {
    const clean = url?.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    items.push({ id, imageUrl: clean, altText: altText || productTitle });
  };

  if (galleryImages && galleryImages.length > 0) {
    galleryImages.forEach((img, idx) => {
      pushUnique(
        img.imageUrl,
        img.altText || `${productTitle} (${idx + 1})`,
        img.id ?? `gallery-${idx}`
      );
    });
  }

  if (items.length === 0 && mainImageUrl) {
    pushUnique(mainImageUrl, productTitle, 'main');
  } else if (mainImageUrl && !seen.has(mainImageUrl.trim())) {
    items.unshift({ id: 'main', imageUrl: mainImageUrl.trim(), altText: productTitle });
  }

  return items;
}
