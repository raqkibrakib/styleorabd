import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clamp,
  computeZoomCursor,
  dedupeGalleryImages,
  getNextImageIndex,
} from './gallery-zoom';

test('clamp constrains values to [min, max] and handles NaN', () => {
  assert.equal(clamp(50, 0, 100), 50);
  assert.equal(clamp(-12, 0, 100), 0);
  assert.equal(clamp(140, 0, 100), 100);
  assert.equal(clamp(Number.NaN, 10, 90), 10);
});

test('computeZoomCursor centers lens and background position at midpoint', () => {
  const geom = computeZoomCursor(150, 200, { left: 0, top: 0, width: 300, height: 400 }, 2.5);
  assert.equal(geom.originX, 50);
  assert.equal(geom.originY, 50);
  assert.equal(geom.lensWidthPct, 40);
  assert.equal(geom.lensLeftPct, 30);
  assert.equal(geom.lensTopPct, 30);
  assert.equal(geom.bgPosX, 50);
  assert.equal(geom.bgPosY, 50);
});

test('computeZoomCursor clamps lens strictly inside image boundaries at corners', () => {
  const topLeft = computeZoomCursor(100, 100, { left: 100, top: 100, width: 400, height: 500 }, 2.5);
  assert.equal(topLeft.lensLeftPct, 0);
  assert.equal(topLeft.lensTopPct, 0);
  assert.equal(topLeft.bgPosX, 0);
  assert.equal(topLeft.bgPosY, 0);

  const bottomRight = computeZoomCursor(500, 600, { left: 100, top: 100, width: 400, height: 500 }, 2.5);
  assert.equal(bottomRight.lensLeftPct, 60);
  assert.equal(bottomRight.lensTopPct, 60);
  assert.equal(bottomRight.bgPosX, 100);
  assert.equal(bottomRight.bgPosY, 100);
});

test('computeZoomCursor guards against zero-dimension rects', () => {
  const geom = computeZoomCursor(10, 10, { left: 10, top: 10, width: 0, height: 0 }, 2);
  assert.equal(geom.originX, 0);
  assert.equal(geom.originY, 0);
  assert.equal(geom.lensWidthPct, 50);
});

test('getNextImageIndex wraps smoothly forward and backward', () => {
  assert.equal(getNextImageIndex(0, 1, 3), 1);
  assert.equal(getNextImageIndex(2, 1, 3), 0);
  assert.equal(getNextImageIndex(0, -1, 3), 2);
  assert.equal(getNextImageIndex(1, -1, 3), 0);
  assert.equal(getNextImageIndex(0, 1, 0), 0);
});

test('dedupeGalleryImages removes duplicates and preserves main image fallback', () => {
  const deduped = dedupeGalleryImages('/images/a.jpg', 'Silk Panjabi', [
    { id: 1, imageUrl: '/images/a.jpg', altText: 'View 1' },
    { id: 2, imageUrl: '/images/b.jpg', altText: 'View 2' },
    { id: 3, imageUrl: '/images/b.jpg', altText: 'Duplicate View 2' },
  ]);
  assert.equal(deduped.length, 2);
  assert.equal(deduped[0].imageUrl, '/images/a.jpg');
  assert.equal(deduped[1].imageUrl, '/images/b.jpg');

  const fallback = dedupeGalleryImages('/images/main.jpg', 'Minimal Tee', []);
  assert.deepEqual(fallback, [{ id: 'main', imageUrl: '/images/main.jpg', altText: 'Minimal Tee' }]);
});
