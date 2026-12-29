import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppCartMessage,
  findNearestBangladeshLocation,
  isBangladeshCoordinate,
  normalizeBangladeshDistrict,
  resolveBangladeshCoordinates,
  searchBangladeshPlaces,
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

test('findNearestBangladeshLocation keeps Narayanganj & Gazipur/Tongi instead of forcing Dhaka', () => {
  const narayanganj = findNearestBangladeshLocation(23.6238, 90.5, {
    district: 'Narayanganj District',
    area: 'Chashara',
  });
  assert.equal(narayanganj.district, 'Narayanganj');
  assert.equal(narayanganj.area, 'Chashara');
  assert.equal(narayanganj.deliveryFeeBdt, 130);

  const tongiOffline = findNearestBangladeshLocation(23.8975, 90.4027);
  assert.equal(tongiOffline.district, 'Gazipur');
  assert.equal(tongiOffline.deliveryFeeBdt, 130);
});

test('findNearestBangladeshLocation resolves Savar as Savar even when OSM returns Dhaka District', () => {
  const savar = findNearestBangladeshLocation(23.8583, 90.2667, {
    district: 'Dhaka District',
    town: 'Savar',
    county: 'Savar Subdistrict',
    area: 'Dokkhinpara',
  });
  assert.equal(savar.district, 'Savar');
  assert.equal(savar.area, 'Dokkhinpara');
  assert.equal(savar.deliveryFeeBdt, 130);
});

test('findNearestBangladeshLocation resolves specific Dhaka neighborhoods when reverse-geo fails or returns noise', () => {
  const motijheel = findNearestBangladeshLocation(23.733, 90.4172, {
    district: 'Dhaka District',
    area: 'Dhaka South City Corporation',
  });
  assert.equal(motijheel.district, 'Dhaka');
  assert.equal(motijheel.area, 'Motijheel');

  const bashundhara = findNearestBangladeshLocation(23.8191, 90.4526, {
    district: 'Dhaka Metropolitan',
    area: 'Ward 17',
  });
  assert.equal(bashundhara.district, 'Dhaka');
  assert.equal(bashundhara.area, 'Bashundhara R/A');
});

test('findNearestBangladeshLocation marks IP precision as Dhaka City without falsely snapping to Old Dhaka', () => {
  const ipCentroid = findNearestBangladeshLocation(23.7104, 90.4074, {
    district: 'Dhaka',
    area: 'Dhaka',
    town: 'Dhaka',
    precision: 'ip',
  });
  assert.equal(ipCentroid.district, 'Dhaka');
  assert.equal(ipCentroid.area, 'Dhaka City');
  assert.notEqual(ipCentroid.area, 'Old Dhaka');
  assert.equal(ipCentroid.nearestHub.id, 'banani-flagship');
  assert.equal(ipCentroid.isApproximate, true);

  // Real GPS at the exact Old Dhaka coordinates must still resolve Old Dhaka
  const gpsOldDhaka = findNearestBangladeshLocation(23.7109, 90.4074, {
    district: 'Dhaka District',
    precision: 'gps',
  });
  assert.equal(gpsOldDhaka.area, 'Old Dhaka');
  assert.equal(gpsOldDhaka.isApproximate, false);
});

test('searchBangladeshPlaces returns instant English and Bengali neighborhood matches', () => {
  const mirpurHits = searchBangladeshPlaces('Mirpur');
  assert.ok(mirpurHits.some((h) => h.area === 'Mirpur 10' && h.district === 'Dhaka'));

  const bnHits = searchBangladeshPlaces('উত্তরা');
  assert.ok(bnHits.some((h) => h.area.includes('Uttara') && h.district === 'Dhaka'));

  const savarHits = searchBangladeshPlaces('Savar');
  assert.ok(savarHits.some((h) => h.district === 'Savar'));

  const sadMusaHits = searchBangladeshPlaces('sad musa');
  assert.ok(sadMusaHits.length > 0);
  assert.ok(sadMusaHits[0].area.includes('Saad Musa'));
  assert.equal(sadMusaHits[0].district, 'Dhaka');
  assert.ok(Math.abs(sadMusaHits[0].lat - 23.818) < 0.01);

  const bnSadMusa = searchBangladeshPlaces('সাদ মুসা');
  assert.ok(bnSadMusa.some((h) => h.area.includes('Saad Musa')));

  const resolvedSadMusa = resolveBangladeshCoordinates('Dhaka', 'sad musa');
  assert.ok(Math.abs(resolvedSadMusa.lat - 23.818) < 0.01);
  assert.ok(Math.abs(resolvedSadMusa.lng - 90.42) < 0.01);

  // Unlocalized IP gateway coordinates in Dhaka should stay Dhaka City rather than inventing Banani/Gulshan/Tejgaon
  const ipPopDhaka = findNearestBangladeshLocation(23.7925, 90.4175, {
    district: 'Dhaka',
    area: 'Tejgaon',
    town: 'Dhaka',
    precision: 'ip',
  });
  assert.equal(ipPopDhaka.area, 'Dhaka City');
  assert.equal(ipPopDhaka.isApproximate, true);

  // Coarse (~1km Wi-Fi/Cell) signal should preserve neighborhood while flagging isApproximate = true
  const coarseKuril = findNearestBangladeshLocation(23.818, 90.42, {
    district: 'Dhaka District',
    area: 'Kuril',
    precision: 'coarse',
  });
  assert.equal(coarseKuril.district, 'Dhaka');
  assert.equal(coarseKuril.area, 'Kuril');
  assert.equal(coarseKuril.isApproximate, true);

  // Postal code 1229 on IP signal should map directly to Kuril, Dhaka instead of Banani/Dhaka City
  const postalKuril = findNearestBangladeshLocation(23.7805, 90.4075, {
    district: 'Dhaka',
    postal: '1229',
    precision: 'ip',
  });
  assert.equal(postalKuril.district, 'Dhaka');
  assert.equal(postalKuril.area, 'Kuril');
  assert.equal(postalKuril.isApproximate, true);

  // Prefixed postal code ("BD-1221") should extract digits and map to Badda
  const prefixedPostal = findNearestBangladeshLocation(23.7805, 90.4075, {
    district: 'Dhaka',
    postal: 'BD-1221',
    precision: 'ip',
  });
  assert.equal(prefixedPostal.district, 'Dhaka');
  assert.equal(prefixedPostal.area, 'Badda');

  // Non-centroid Dhaka North IP coordinates (e.g. Kuril area) without postal should keep detected coords
  const dhakaNorthIp = findNearestBangladeshLocation(23.8194, 90.4206, {
    district: 'Dhaka',
    precision: 'ip',
  });
  assert.equal(dhakaNorthIp.area, 'Dhaka City');
  assert.equal(dhakaNorthIp.lat, 23.8194);
  assert.equal(dhakaNorthIp.lng, 90.4206);
});

test('buildWhatsAppCartMessage avoids repeating district when full address is already passed', () => {
  const bnMsg = buildWhatsAppCartMessage({
    lang: 'bn',
    items: [],
    subtotal: 0,
    deliveryCharge: 0,
    area: 'House 10, Road 11, Banani, Dhaka',
    district: 'Dhaka',
  });
  assert.ok(bnMsg.includes('ডেলিভারি এলাকা: House 10, Road 11, Banani, Dhaka'));
  assert.ok(!bnMsg.includes('Dhaka, Dhaka'));

  const enMsg = buildWhatsAppCartMessage({
    lang: 'en',
    items: [],
    subtotal: 1000,
    deliveryCharge: 70,
    area: 'Dhanmondi',
    district: 'Dhaka',
  });
  assert.ok(enMsg.includes('Location: Dhanmondi, Dhaka'));
});




