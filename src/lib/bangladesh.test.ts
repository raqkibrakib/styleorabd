import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findNearestBangladeshLocation,
  isBangladeshCoordinate,
  normalizeBangladeshDistrict,
  resolveBangladeshCoordinates,
} from './bangladesh';

test('normalizeBangladeshDistrict maps historical & Nominatim spellings cleanly', () => {
  assert.equal(normalizeBangladeshDistrict('Chittagong District'), 'Chattogram');
  assert.equal(normalizeBangladeshDistrict('Comilla'), 'Cumilla');
  assert.equal(normalizeBangladeshDistrict('Bogra District'), 'Bogura');
  assert.equal(normalizeBangladeshDistrict('Jessore'), 'Jashore');
  assert.equal(normalizeBangladeshDistrict('Barisal Division'), 'Barishal');
  assert.equal(normalizeBangladeshDistrict("Cox's Bazar"), 'Cox’s Bazar');
});

test('resolveBangladeshCoordinates distinguishes specific Dhaka neighborhoods', () => {
  const mirpur = resolveBangladeshCoordinates('Dhaka', 'Mirpur 10');
  const dhanmondi = resolveBangladeshCoordinates('Dhaka', 'Dhanmondi');
  const bashundhara = resolveBangladeshCoordinates('Dhaka', 'Bashundhara R/A');
  assert.notEqual(mirpur.lat, dhanmondi.lat);
  assert.notEqual(bashundhara.lng, dhanmondi.lng);
  assert.ok(isBangladeshCoordinate(bashundhara.lat, bashundhara.lng));
});

test('findNearestBangladeshLocation maps Dhanmondi GPS accurately', () => {
  const loc = findNearestBangladeshLocation(23.7461, 90.3742, {
    district: 'Dhaka District',
    area: 'Dhanmondi',
    formattedAddress: 'Road 27, Dhanmondi, Dhaka',
  });
  assert.equal(loc.insideBangladesh, true);
  assert.equal(loc.district, 'Dhaka');
  assert.equal(loc.area, 'Dhanmondi');
  assert.equal(loc.nearestHub.id, 'dhanmondi-hub');
  assert.equal(loc.deliveryFeeBdt, 70);
});

test('findNearestBangladeshLocation preserves Chattogram with Chittagong Nominatim spelling', () => {
  const loc = findNearestBangladeshLocation(22.3569, 91.7832, {
    district: 'Chittagong District',
    area: 'Nasirabad',
  });
  assert.equal(loc.insideBangladesh, true);
  assert.equal(loc.district, 'Chattogram');
  assert.equal(loc.area, 'Nasirabad');
  assert.equal(loc.deliveryFeeBdt, 130);
});

test('findNearestBangladeshLocation flags outside-Bangladesh GPS without snapping to Dinajpur', () => {
  const loc = findNearestBangladeshLocation(37.422, -122.084, {
    district: 'California',
    area: 'Mountain View',
    formattedAddress: 'Mountain View, California',
  });
  assert.equal(loc.insideBangladesh, false);
  assert.equal(loc.district, 'Dhaka');
  assert.equal(loc.area, 'Banani');
  assert.equal(loc.formattedAddress, 'Mountain View, California');
});
