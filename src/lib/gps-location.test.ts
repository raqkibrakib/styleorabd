import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleMapsEmbedUrl,
  buildLiveGpsSyncHref,
  classifyPositioningMechanism,
  formatDeliveryAddressLine,
  formatDeliveryDisplayLabel,
  getPositioningMechanismLabel,
  isCellularCarrierIsp,
  normalizeIpGeoPayload,
  parseGeoProxyHeaders,
  parseGoogleMapsInput,
  selectBestIpConsensus,
  shouldAutoLocateOnMount,
  shouldPreservePreciseLocation,
  shouldUpdateTrackedPosition,
} from './gps-location';

test('buildGoogleMapsEmbedUrl uses exact rounded coordinates, satellite layer, and respects zoom/lang', () => {
  const exactBn = buildGoogleMapsEmbedUrl({
    lat: 23.7461234,
    lng: 90.3742199,
    targetDistrict: 'Dhaka',
    targetArea: 'Dhanmondi',
    useExactCoords: true,
    lang: 'bn',
    hasLiveUserCoords: true,
    explicitHubPick: false,
    isApproximate: false,
  });
  assert.equal(
    exactBn,
    'https://maps.google.com/maps?q=23.7461,90.3742&hl=bn&z=17&output=embed'
  );

  const satBn = buildGoogleMapsEmbedUrl({
    lat: 23.7461,
    lng: 90.3742,
    targetDistrict: 'Dhaka',
    targetArea: 'Dhanmondi',
    useExactCoords: true,
    lang: 'bn',
    hasLiveUserCoords: true,
    explicitHubPick: false,
    mapLayer: 'k',
  });
  assert.equal(
    satBn,
    'https://maps.google.com/maps?q=23.7461,90.3742&hl=bn&z=17&t=k&output=embed'
  );

  const areaEn = buildGoogleMapsEmbedUrl({
    lat: 23.7937,
    lng: 90.4066,
    targetDistrict: 'Dhaka',
    targetArea: 'Banani',
    useExactCoords: false,
    lang: 'en',
    hasLiveUserCoords: false,
    explicitHubPick: false,
  });
  assert.equal(
    areaEn,
    'https://maps.google.com/maps?q=Banani%2C%20Dhaka%2C%20Bangladesh&hl=en&z=15&output=embed'
  );

  const ipDhaka = buildGoogleMapsEmbedUrl({
    lat: 23.7805,
    lng: 90.4075,
    targetDistrict: 'Dhaka',
    targetArea: 'Dhaka City',
    useExactCoords: false,
    lang: 'bn',
    hasLiveUserCoords: true,
    explicitHubPick: false,
    isApproximate: true,
  });
  assert.equal(
    ipDhaka,
    'https://maps.google.com/maps?q=Dhaka%2C%20Bangladesh&hl=bn&z=13&output=embed'
  );

  const ipKuril = buildGoogleMapsEmbedUrl({
    lat: 23.8194,
    lng: 90.4206,
    targetDistrict: 'Dhaka',
    targetArea: 'Kuril',
    useExactCoords: false,
    lang: 'bn',
    hasLiveUserCoords: true,
    explicitHubPick: false,
    isApproximate: true,
  });
  assert.equal(
    ipKuril,
    'https://maps.google.com/maps?q=Kuril%2C%20Dhaka%2C%20Bangladesh&hl=bn&z=15&output=embed'
  );
});

test('parseGoogleMapsInput extracts coordinates from Google Maps URLs and raw coordinate strings', () => {
  assert.deepEqual(
    parseGoogleMapsInput('https://www.google.com/maps/@23.7925,90.4175,17z'),
    { lat: 23.7925, lng: 90.4175 }
  );
  assert.deepEqual(
    parseGoogleMapsInput('https://maps.google.com/?q=23.7461,90.3742'),
    { lat: 23.7461, lng: 90.3742 }
  );
  assert.deepEqual(
    parseGoogleMapsInput('23.8042, 90.3667'),
    { lat: 23.8042, lng: 90.3667 }
  );
  assert.equal(parseGoogleMapsInput('Mirpur 10, Dhaka'), null);
});

test('shouldUpdateTrackedPosition triggers on initial fix, >=20m movement, or major accuracy improvement', () => {
  assert.equal(shouldUpdateTrackedPosition(null, 23.7937, 90.4066, 25), true);

  // ~3m jitter should be ignored
  assert.equal(
    shouldUpdateTrackedPosition(
      { lat: 23.7937, lng: 90.4066, accuracyMeters: 20 },
      23.79372,
      90.40662,
      18
    ),
    false
  );

  // ~150m movement should update
  assert.equal(
    shouldUpdateTrackedPosition(
      { lat: 23.7937, lng: 90.4066, accuracyMeters: 20 },
      23.795,
      90.4066,
      20
    ),
    true
  );

  // Huge accuracy jump from 200m to 15m should update even if stationary
  assert.equal(
    shouldUpdateTrackedPosition(
      { lat: 23.7937, lng: 90.4066, accuracyMeters: 200 },
      23.7937,
      90.4066,
      15
    ),
    true
  );
});

test('normalizeIpGeoPayload handles ipwho.is, geojs.io, ip-api.com, and rejects error/invalid payloads', () => {
  const ipwho = normalizeIpGeoPayload({
    success: true,
    country_code: 'BD',
    country: 'Bangladesh',
    city: 'Dhaka',
    region: 'Dhaka Division',
    postal: '1229',
    latitude: 23.8103,
    longitude: 90.4125,
    connection: { isp: 'Amber IT Limited' },
  });
  assert.deepEqual(ipwho, {
    lat: 23.8103,
    lng: 90.4125,
    city: 'Dhaka',
    region: 'Dhaka Division',
    postal: '1229',
    isp: 'Amber IT Limited',
    countryCode: 'BD',
    countryName: 'Bangladesh',
  });

  // geojs.io returns string coordinates
  const geojs = normalizeIpGeoPayload({
    country_code: 'SG',
    country: 'Singapore',
    city: 'Singapore',
    latitude: '1.3521',
    longitude: '103.8198',
  });
  assert.equal(geojs?.lat, 1.3521);
  assert.equal(geojs?.lng, 103.8198);
  assert.equal(geojs?.countryCode, 'SG');

  // ip-api.com returns lat/lon/district/zip/isp
  const ipApi = normalizeIpGeoPayload(
    {
      status: 'success',
      countryCode: 'BD',
      country: 'Bangladesh',
      regionName: 'Dhaka Division',
      city: 'Dhaka',
      district: 'Gulshan',
      zip: '1212',
      lat: 23.7925,
      lon: 90.4175,
      isp: 'Amber IT',
    },
    'ip-api'
  );
  assert.equal(ipApi?.district, 'Gulshan');
  assert.equal(ipApi?.postal, '1212');
  assert.equal(ipApi?.isp, 'Amber IT');

  const ipinfo = normalizeIpGeoPayload(
    {
      loc: '23.8042,90.3667',
      city: 'Dhaka',
      postal: '1216',
      country: 'BD',
      org: 'AS58717',
    },
    'ipinfo'
  );
  assert.equal(ipinfo?.lat, 23.8042);
  assert.equal(ipinfo?.lng, 90.3667);
  assert.equal(ipinfo?.postal, '1216');

  assert.equal(normalizeIpGeoPayload({ success: false }), null);
  assert.equal(normalizeIpGeoPayload({ status: 'fail' }), null);
  assert.equal(normalizeIpGeoPayload({ latitude: 'bad' }), null);
});

test('parseGeoProxyHeaders extracts Cloud/Edge location headers accurately', () => {
  const gcp = parseGeoProxyHeaders({
    'x-appengine-citylatlong': '23.7805,90.4267',
    'x-appengine-city': 'dhaka',
    'x-appengine-country': 'bd',
  });
  assert.deepEqual(gcp, {
    lat: 23.7805,
    lng: 90.4267,
    city: 'dhaka',
    region: undefined,
    countryCode: 'BD',
    source: 'edge-proxy-header',
  });

  assert.equal(parseGeoProxyHeaders({ 'x-appengine-citylatlong': '0,0' }), null);
});

test('selectBestIpConsensus prefers dense cluster and retains district/postal metadata', () => {
  const best = selectBestIpConsensus([
    { lat: 23.8103, lng: 90.4125, city: 'Dhaka', countryName: 'Bangladesh', source: 'ipwho' },
    {
      lat: 23.7925,
      lng: 90.4175,
      city: 'Dhaka',
      district: 'Gulshan',
      postal: '1212',
      isp: 'Link3',
      countryName: 'Bangladesh',
      source: 'ip-api',
    },
    // Outlier datacenter IP far away (Chattogram)
    { lat: 22.3569, lng: 91.7832, city: 'Chattogram', countryName: 'Bangladesh', source: 'geojs' },
  ]);
  assert.ok(best);
  assert.equal(best?.district, 'Gulshan');
  assert.equal(best?.postal, '1212');
  assert.ok(best!.lat > 23.78 && best!.lat < 23.82);

  // Client provider without postal merged with server provider containing postal 1229
  const mergedKuril = selectBestIpConsensus([
    { lat: 23.8103, lng: 90.4125, city: 'Dhaka', countryName: 'Bangladesh', source: 'ipinfo' },
    {
      lat: 23.8194,
      lng: 90.4206,
      city: 'Dhaka',
      district: 'Khilkhet',
      postal: '1229',
      isp: 'Amber IT',
      countryName: 'Bangladesh',
      source: 'ip-api',
    },
  ]);
  assert.equal(mergedKuril?.postal, '1229');
  assert.equal(mergedKuril?.district, 'Khilkhet');
});

test('classifyPositioningMechanism classifies all 5 location technologies accurately', () => {
  assert.equal(classifyPositioningMechanism({ rawSource: 'map-pin' }), 'map-pin');
  assert.equal(classifyPositioningMechanism({ rawSource: 'search' }), 'google-maps');
  assert.equal(classifyPositioningMechanism({ rawSource: 'manual' }), 'google-maps');

  // Precise satellite GNSS (<= 80m)
  assert.equal(
    classifyPositioningMechanism({ rawSource: 'gps', accuracyMeters: 15 }),
    'gnss'
  );

  // Urban/indoor OS Wi-Fi positioning (81m..2500m)
  assert.equal(
    classifyPositioningMechanism({ rawSource: 'gps', accuracyMeters: 320 }),
    'wifi'
  );

  // Very coarse cellular tower fix (> 2500m or cellular connection)
  assert.equal(
    classifyPositioningMechanism({ rawSource: 'gps', accuracyMeters: 4200 }),
    'cell'
  );
  assert.equal(
    classifyPositioningMechanism({
      rawSource: 'gps',
      accuracyMeters: 500,
      connectionType: 'cellular',
    }),
    'cell'
  );

  // IP/Network fallback differentiates mobile carriers (Cell Tower) vs broadband/Wi-Fi
  assert.equal(isCellularCarrierIsp('Grameenphone Ltd'), true);
  assert.equal(isCellularCarrierIsp('Amber IT Limited'), false);

  assert.equal(
    classifyPositioningMechanism({ rawSource: 'ip', isp: 'Robi Axiata Limited' }),
    'cell'
  );
  assert.equal(
    classifyPositioningMechanism({ rawSource: 'ip', isp: 'Link3 Technologies' }),
    'wifi'
  );
  assert.equal(
    classifyPositioningMechanism({ rawSource: 'ip', preferredSignal: 'cell' }),
    'cell'
  );

  assert.equal(getPositioningMechanismLabel('gnss', 'en'), 'GPS / GNSS Satellite');
  assert.equal(getPositioningMechanismLabel('map-pin', 'bn'), 'ম্যাপ পিন (হাতে সেট)');
});

test('shouldPreservePreciseLocation protects searched/pinned/exact-GPS addresses from IP or coarse overwrites', () => {
  const searchedSaadMusa = {
    source: 'search' as const,
    isApproximate: false,
    insideBangladesh: true,
  };
  assert.equal(shouldPreservePreciseLocation(searchedSaadMusa, 'ip'), true);
  assert.equal(shouldPreservePreciseLocation(searchedSaadMusa, 'coarse', 1200), true);
  assert.equal(shouldPreservePreciseLocation(searchedSaadMusa, 'gps', 18), false);

  // Explicit 1-click Locate Me (userInitiated = true) ALWAYS replaces any existing pin
  assert.equal(shouldPreservePreciseLocation(searchedSaadMusa, 'ip', undefined, true), false);
  assert.equal(shouldPreservePreciseLocation(searchedSaadMusa, 'coarse', 50000, true), false);

  const ipApprox = {
    source: 'ip' as const,
    isApproximate: true,
    insideBangladesh: true,
  };
  assert.equal(shouldPreservePreciseLocation(ipApprox, 'ip'), false);
  assert.equal(shouldPreservePreciseLocation(ipApprox, 'coarse', 900), false);
});

test('formatDeliveryDisplayLabel displays real detected city when outside Bangladesh and area/district inside BD', () => {
  assert.equal(
    formatDeliveryDisplayLabel({
      area: 'Banani',
      district: 'Dhaka',
      detectedAddress: 'Taipei, Taiwan',
      insideBangladesh: false,
    }),
    'Taipei, Taiwan'
  );
  assert.equal(
    formatDeliveryDisplayLabel({
      area: 'Kuril',
      district: 'Dhaka',
      detectedAddress: 'Pragati Sarani, Kuril, Dhaka',
      insideBangladesh: true,
    }),
    'Kuril, Dhaka'
  );
  assert.equal(
    formatDeliveryDisplayLabel({
      area: 'Banani',
      district: 'Dhaka',
    }),
    'Banani, Dhaka'
  );
});

test('shouldAutoLocateOnMount auto-locates fresh/stale/auto/default entries while preserving explicit map pins and searches', () => {
  assert.equal(shouldAutoLocateOnMount(null), true);
  assert.equal(shouldAutoLocateOnMount({ district: 'Dhaka', area: 'Banani', source: 'manual' }), true);
  assert.equal(shouldAutoLocateOnMount({ district: 'Dhaka', area: 'Kuril', source: 'ip', isApproximate: true }), true);
  assert.equal(shouldAutoLocateOnMount({ district: 'Dhaka', area: 'Kuril', source: 'gps', autoDetected: true }), true);
  assert.equal(
    shouldAutoLocateOnMount({
      district: 'Dhaka',
      area: 'Kuril',
      lat: 23.82,
      source: 'gps',
      autoDetected: false,
      isApproximate: false,
    }),
    false
  );
  assert.equal(shouldAutoLocateOnMount({ district: 'Dhaka', area: 'Dhanmondi', source: 'manual', isApproximate: false, autoDetected: false }), false);
  assert.equal(shouldAutoLocateOnMount({ district: 'Dhaka', area: 'Uttara', source: 'map-pin', isApproximate: false, autoDetected: false }), false);
  assert.equal(shouldAutoLocateOnMount({ district: 'Chattogram', area: 'GEC Circle', source: 'search', isApproximate: false, autoDetected: false }), false);
});

test('formatDeliveryAddressLine prefers detectedAddress and avoids duplicate area/district names', () => {
  assert.equal(
    formatDeliveryAddressLine({
      area: 'Kuril',
      district: 'Dhaka',
      detectedAddress: 'Pragati Sarani, Kuril, Dhaka',
    }),
    'Pragati Sarani, Kuril, Dhaka'
  );
  assert.equal(
    formatDeliveryAddressLine({
      area: 'Banani',
      district: 'Dhaka',
      detectedAddress: '   ',
    }),
    'Banani, Dhaka'
  );
  assert.equal(
    formatDeliveryAddressLine({
      area: 'Dhaka',
      district: 'Dhaka',
    }),
    'Dhaka'
  );
  assert.equal(
    formatDeliveryAddressLine({
      area: '',
      district: 'Sylhet',
    }),
    'Sylhet'
  );
  assert.equal(formatDeliveryAddressLine({}), '');
});

test('buildLiveGpsSyncHref appends safe relative returnTo and blocks loops or external redirects', () => {
  assert.equal(
    buildLiveGpsSyncHref('/live-gps?token=abc12345', '/checkout?coupon=STYLE15'),
    '/live-gps?token=abc12345&returnTo=%2Fcheckout%3Fcoupon%3DSTYLE15'
  );
  assert.equal(
    buildLiveGpsSyncHref('https://example.com/live-gps', '/checkout'),
    'https://example.com/live-gps?returnTo=%2Fcheckout'
  );
  assert.equal(
    buildLiveGpsSyncHref('/live-gps?token=abc', '//evil.com/phish'),
    '/live-gps?token=abc'
  );
  assert.equal(
    buildLiveGpsSyncHref('/live-gps?token=abc', 'https://evil.com'),
    '/live-gps?token=abc'
  );
  assert.equal(
    buildLiveGpsSyncHref('/live-gps?token=abc', '/live-gps?token=xyz'),
    '/live-gps?token=abc'
  );
  assert.equal(buildLiveGpsSyncHref('', '/cart'), '/live-gps?returnTo=%2Fcart');
});

