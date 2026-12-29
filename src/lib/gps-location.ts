import { haversineDistanceKm } from '@/lib/bangladesh';
import type { Lang } from '@/types/fashion';

export interface GoogleEmbedUrlParams {
  lat: number;
  lng: number;
  targetDistrict: string;
  targetArea: string;
  useExactCoords: boolean;
  lang: Lang;
  hasLiveUserCoords: boolean;
  explicitHubPick: boolean;
  isApproximate?: boolean;
  mapLayer?: 'm' | 'k';
}

/**
 * Builds a clean, stable Google Maps public embed URL (no API key / billing required).
 * Coordinates are rounded to 4 decimal places (~11m) so minor GPS jitter doesn't flicker/remount the iframe.
 * mapLayer: 'm' = standard street map, 'k' = satellite imagery view.
 */
export function buildGoogleMapsEmbedUrl({
  lat,
  lng,
  targetDistrict,
  targetArea,
  useExactCoords,
  lang,
  hasLiveUserCoords,
  explicitHubPick,
  isApproximate,
  mapLayer = 'm',
}: GoogleEmbedUrlParams): string {
  const safeLat = Number.isFinite(lat) ? lat.toFixed(4) : '23.7937';
  const safeLng = Number.isFinite(lng) ? lng.toFixed(4) : '90.4066';

  const cleanAreaQuery =
    targetArea && targetArea.toLowerCase() === 'dhaka city'
      ? `${targetDistrict}, Bangladesh`
      : `${targetArea}, ${targetDistrict}, Bangladesh`;

  const queryParam = useExactCoords
    ? `${safeLat},${safeLng}`
    : encodeURIComponent(cleanAreaQuery);

  const zoom =
    hasLiveUserCoords && !explicitHubPick
      ? isApproximate && (!targetArea || targetArea.toLowerCase() === 'dhaka city')
        ? 13
        : isApproximate
        ? 15
        : 17
      : 15;

  const hl = lang === 'bn' ? 'bn' : 'en';
  const layerParam = mapLayer === 'k' ? '&t=k' : '';
  return `https://maps.google.com/maps?q=${queryParam}&hl=${hl}&z=${zoom}${layerParam}&output=embed`;
}

export function shouldPreservePreciseLocation(
  current:
    | {
        source?: 'gps' | 'ip' | 'map-pin' | 'search' | 'manual';
        district?: string;
        area?: string;
        lat?: number;
        isApproximate?: boolean;
        accuracyMeters?: number;
        insideBangladesh?: boolean;
      }
    | null
    | undefined,
  incomingPrecision: 'gps' | 'coarse' | 'ip',
  incomingAccuracyMeters?: number,
  userInitiated = false
): boolean {
  if (userInitiated) return false;
  if (!current) return false;
  if (current.insideBangladesh === false) return false;

  const isDefaultBananiManual =
    current.source === 'manual' &&
    current.district?.toLowerCase() === 'dhaka' &&
    current.area?.toLowerCase() === 'banani' &&
    typeof current.lat !== 'number';

  const currentIsPrecise =
    !current.isApproximate &&
    !isDefaultBananiManual &&
    (current.source === 'map-pin' ||
      current.source === 'search' ||
      current.source === 'manual' ||
      (current.source === 'gps' &&
        (typeof current.accuracyMeters !== 'number' || current.accuracyMeters <= 100)));

  if (!currentIsPrecise) return false;
  if (incomingPrecision === 'ip') return true;
  if (
    incomingPrecision === 'coarse' &&
    (typeof incomingAccuracyMeters !== 'number' || incomingAccuracyMeters > 250)
  ) {
    return true;
  }
  return false;
}

/**
 * Extracts latitude/longitude if a user pastes a Google Maps share URL or raw "lat, lng" string.
 * Supports @lat,lng, ?q=lat,lng, ll=lat,lng, !3dLAT!4dLNG, and plain "23.7937, 90.4066".
 */
export function parseGoogleMapsInput(
  input: string
): { lat: number; lng: number } | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;

  const patterns = [
    /@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/,
    /[?&](?:q|ll|destination)=(-?\d{1,2}\.\d+)(?:,|%2C)\s*(-?\d{1,3}\.\d+)/i,
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/,
    /^(-?\d{1,2}\.\d+)[,\s]+(-?\d{1,3}\.\d+)$/,
  ];

  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180 &&
        (lat !== 0 || lng !== 0)
      ) {
        return { lat, lng };
      }
    }
  }

  return null;
}

/**
 * Determines whether a live watchPosition coordinate update differs enough from the previous
 * fix to justify updating UI/reverse-geocoding (default 20m threshold).
 */
export function shouldUpdateTrackedPosition(
  prev: { lat: number; lng: number; accuracyMeters?: number } | null,
  nextLat: number,
  nextLng: number,
  nextAccuracyMeters?: number,
  minDistanceMeters = 20
): boolean {
  if (!Number.isFinite(nextLat) || !Number.isFinite(nextLng)) return false;
  if (!prev) return true;

  const movedKm = haversineDistanceKm(prev.lat, prev.lng, nextLat, nextLng);
  if (movedKm * 1000 >= minDistanceMeters) {
    return true;
  }

  // Also update if accuracy improved substantially (>50% better and >30m gain)
  if (
    typeof prev.accuracyMeters === 'number' &&
    typeof nextAccuracyMeters === 'number' &&
    prev.accuracyMeters - nextAccuracyMeters >= 30 &&
    nextAccuracyMeters <= prev.accuracyMeters * 0.5
  ) {
    return true;
  }

  return false;
}

export interface NormalizedIpLocation {
  lat: number;
  lng: number;
  city?: string;
  district?: string;
  region?: string;
  postal?: string;
  isp?: string;
  countryCode?: string;
  countryName?: string;
  source?: string;
}

/**
 * Normalizes public HTTPS/server IP & Wi-Fi ISP geolocation payloads
 * (ipwho.is, geojs.io, ipapi.co, freeipapi.com, ip-api.com) regardless of country.
 */
export function normalizeIpGeoPayload(
  raw: Record<string, unknown> | null | undefined,
  source?: string
): NormalizedIpLocation | null {
  if (!raw || typeof raw !== 'object') return null;

  if (raw.success === false || raw.error === true || raw.status === 'fail') return null;

  const locStr = typeof raw.loc === 'string' ? raw.loc.trim() : '';
  const locParts = locStr ? locStr.split(',').map((s) => Number(s.trim())) : [];

  const latVal =
    typeof raw.latitude === 'number'
      ? raw.latitude
      : typeof raw.latitude === 'string'
      ? Number(raw.latitude)
      : typeof raw.lat === 'number'
      ? raw.lat
      : typeof raw.lat === 'string'
      ? Number(raw.lat)
      : locParts.length === 2 && Number.isFinite(locParts[0])
      ? locParts[0]
      : NaN;

  const lngVal =
    typeof raw.longitude === 'number'
      ? raw.longitude
      : typeof raw.longitude === 'string'
      ? Number(raw.longitude)
      : typeof raw.lon === 'number'
      ? raw.lon
      : typeof raw.lon === 'string'
      ? Number(raw.lon)
      : typeof raw.lng === 'number'
      ? raw.lng
      : typeof raw.lng === 'string'
      ? Number(raw.lng)
      : locParts.length === 2 && Number.isFinite(locParts[1])
      ? locParts[1]
      : NaN;

  if (!Number.isFinite(latVal) || !Number.isFinite(lngVal)) return null;
  if (latVal < -90 || latVal > 90 || lngVal < -180 || lngVal > 180) return null;

  const pickStr = (...keys: string[]) => {
    for (const k of keys) {
      const val = raw[k];
      if (typeof val === 'string' && val.trim()) return val.trim();
    }
    return undefined;
  };

  const city = pickStr('city', 'cityName');
  const district = pickStr('district');
  const region = pickStr('region', 'regionName');
  const postal = pickStr('postal', 'zip', 'zipCode');
  const connObj =
    raw.connection && typeof raw.connection === 'object'
      ? (raw.connection as Record<string, unknown>)
      : undefined;
  const connIsp =
    typeof connObj?.isp === 'string' && connObj.isp.trim()
      ? connObj.isp.trim()
      : typeof connObj?.org === 'string' && connObj.org.trim()
      ? connObj.org.trim()
      : undefined;
  const isp = pickStr('isp', 'org') || connIsp;

  const rawCode = pickStr('country_code', 'countryCode');
  const countryCode = rawCode ? rawCode.toUpperCase() : undefined;
  const countryName = pickStr('country', 'country_name', 'countryName');

  const out: NormalizedIpLocation = {
    lat: latVal,
    lng: lngVal,
    city,
    region,
    countryCode,
    countryName,
  };
  if (district) out.district = district;
  if (postal) out.postal = postal;
  if (isp) out.isp = isp;
  if (source) out.source = source;
  return out;
}

/**
 * Parses Cloud Run / App Engine / Cloudflare / Vercel proxy geolocation headers when present.
 */
export function parseGeoProxyHeaders(
  headers: Record<string, string | null | undefined>
): NormalizedIpLocation | null {
  const getHeader = (name: string): string | undefined => {
    const val = headers[name] ?? headers[name.toLowerCase()];
    return typeof val === 'string' && val.trim() ? val.trim() : undefined;
  };

  // Google App Engine / Cloud Load Balancer: "lat,lng"
  const appEngineLatLng = getHeader('x-appengine-citylatlong') || getHeader('x-client-geo-latlong');
  if (appEngineLatLng) {
    const [latStr, lngStr] = appEngineLatLng.split(',');
    const lat = Number(latStr);
    const lng = Number(lngStr);
    if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
      return {
        lat,
        lng,
        city: getHeader('x-appengine-city') || getHeader('x-client-geo-city'),
        region: getHeader('x-appengine-region') || getHeader('x-client-geo-region'),
        countryCode: (getHeader('x-appengine-country') || getHeader('x-client-geo-country'))?.toUpperCase(),
        source: 'edge-proxy-header',
      };
    }
  }

  // Cloudflare Workers / Proxy headers
  const cfLat = Number(getHeader('cf-iplatitude'));
  const cfLng = Number(getHeader('cf-iplongitude'));
  if (Number.isFinite(cfLat) && Number.isFinite(cfLng) && (cfLat !== 0 || cfLng !== 0)) {
    return {
      lat: cfLat,
      lng: cfLng,
      city: getHeader('cf-ipcity'),
      region: getHeader('cf-region'),
      postal: getHeader('cf-postal-code'),
      countryCode: getHeader('cf-ipcountry')?.toUpperCase(),
      source: 'cloudflare-edge',
    };
  }

  // Vercel Edge headers
  const vLat = Number(getHeader('x-vercel-ip-latitude'));
  const vLng = Number(getHeader('x-vercel-ip-longitude'));
  if (Number.isFinite(vLat) && Number.isFinite(vLng) && (vLat !== 0 || vLng !== 0)) {
    return {
      lat: vLat,
      lng: vLng,
      city: getHeader('x-vercel-ip-city'),
      region: getHeader('x-vercel-ip-country-region'),
      countryCode: getHeader('x-vercel-ip-country')?.toUpperCase(),
      source: 'vercel-edge',
    };
  }

  return null;
}

/**
 * Combines multi-provider network/ISP location candidates, picking the densest
 * geographic cluster while preferring entries with district/postal granularity.
 */
export function selectBestIpConsensus(
  candidates: NormalizedIpLocation[]
): NormalizedIpLocation | null {
  const valid = candidates.filter(
    (c) => Number.isFinite(c.lat) && Number.isFinite(c.lng) && (c.lat !== 0 || c.lng !== 0)
  );
  if (valid.length === 0) return null;
  if (valid.length === 1) return valid[0];

  const specificityScore = (c: NormalizedIpLocation) =>
    (c.district ? 4 : 0) +
    (c.postal ? 3 : 0) +
    (c.city ? 2 : 0) +
    (c.region ? 1 : 0) +
    (c.isp ? 1 : 0);

  let bestCluster: NormalizedIpLocation[] = [valid[0]];
  let bestScore = -1;

  for (const anchor of valid) {
    const cluster = valid.filter(
      (other) => haversineDistanceKm(anchor.lat, anchor.lng, other.lat, other.lng) <= 50
    );
    const score =
      cluster.length * 10 + cluster.reduce((sum, item) => sum + specificityScore(item), 0);
    if (score > bestScore) {
      bestScore = score;
      bestCluster = cluster;
    }
  }

  const mostSpecific = [...bestCluster].sort(
    (a, b) => specificityScore(b) - specificityScore(a)
  )[0];

  const avgLat = bestCluster.reduce((s, c) => s + c.lat, 0) / bestCluster.length;
  const avgLng = bestCluster.reduce((s, c) => s + c.lng, 0) / bestCluster.length;

  return {
    ...mostSpecific,
    lat: Number(avgLat.toFixed(4)),
    lng: Number(avgLng.toFixed(4)),
    city: mostSpecific.city || bestCluster.find((c) => c.city)?.city,
    district: mostSpecific.district || bestCluster.find((c) => c.district)?.district,
    region: mostSpecific.region || bestCluster.find((c) => c.region)?.region,
    postal: mostSpecific.postal || bestCluster.find((c) => c.postal)?.postal,
    isp: mostSpecific.isp || bestCluster.find((c) => c.isp)?.isp,
    countryCode: mostSpecific.countryCode || bestCluster.find((c) => c.countryCode)?.countryCode,
    countryName: mostSpecific.countryName || bestCluster.find((c) => c.countryName)?.countryName,
  };
}

export type PositioningMechanism =
  | 'gnss'
  | 'google-maps'
  | 'wifi'
  | 'cell'
  | 'map-pin';

export interface ClassifyPositioningInput {
  rawSource?: 'gps' | 'ip' | 'map-pin' | 'search' | 'manual';
  accuracyMeters?: number;
  connectionType?: string | null;
  effectiveType?: string | null;
  isp?: string | null;
  preferredSignal?: 'gnss' | 'wifi' | 'cell';
}

const CELLULAR_CARRIER_RE =
  /\b(grameenphone|robi|banglalink|teletalk|airtel|citycell|cellular|mobile\s*network|mobile\s*data|lte|4g|5g|gsm|vodafone|t-mobile|verizon|at&t|jio|bsnl|orange|telekom)\b/i;

export function isCellularCarrierIsp(isp?: string | null): boolean {
  if (!isp || typeof isp !== 'string') return false;
  return CELLULAR_CARRIER_RE.test(isp);
}

/**
 * Classifies an active location fix into one of the 5 integrated location positioning mechanisms:
 * - 'gnss': GPS / GNSS global satellite high-precision fix (<= 80m)
 * - 'wifi': Wi-Fi indoor/urban positioning (80m..2500m geolocation or residential/office Wi-Fi network)
 * - 'cell': Cell tower / mobile network coarse fix (> 2500m or cellular carrier connection/ISP)
 * - 'google-maps': Google Maps / place search / geocoded route selection
 * - 'map-pin': Manual tap or drag pin on the map canvas
 */
export function classifyPositioningMechanism({
  rawSource,
  accuracyMeters,
  connectionType,
  isp,
  preferredSignal,
}: ClassifyPositioningInput): PositioningMechanism {
  if (rawSource === 'map-pin') return 'map-pin';
  if (rawSource === 'search' || rawSource === 'manual') return 'google-maps';

  const normalizedConn = (connectionType || '').trim().toLowerCase();
  const hasAcc = typeof accuracyMeters === 'number' && Number.isFinite(accuracyMeters);

  if (rawSource === 'gps') {
    if (hasAcc && accuracyMeters > 2500) {
      return 'cell';
    }
    if (normalizedConn === 'cellular' && (!hasAcc || accuracyMeters > 80)) {
      return 'cell';
    }
    if (hasAcc && accuracyMeters > 80 && accuracyMeters <= 2500) {
      return 'wifi';
    }
    if (preferredSignal === 'wifi' && (!hasAcc || accuracyMeters > 35)) {
      return 'wifi';
    }
    return 'gnss';
  }

  if (
    preferredSignal === 'cell' ||
    normalizedConn === 'cellular' ||
    isCellularCarrierIsp(isp)
  ) {
    return 'cell';
  }

  return 'wifi';
}

export function getPositioningMechanismLabel(
  method: PositioningMechanism | undefined,
  lang: Lang
): string {
  switch (method) {
    case 'gnss':
      return lang === 'bn' ? 'GPS / GNSS (স্যাটেলাইট)' : 'GPS / GNSS Satellite';
    case 'google-maps':
      return lang === 'bn' ? 'Google Maps সার্চ' : 'Google Maps Platform';
    case 'wifi':
      return lang === 'bn' ? 'Wi-Fi পজিশনিং' : 'Wi-Fi Positioning';
    case 'cell':
      return lang === 'bn' ? 'Cell Tower (মোবাইল নেটওয়ার্ক)' : 'Cell Tower Network';
    case 'map-pin':
      return lang === 'bn' ? 'ম্যাপ পিন (হাতে সেট)' : 'Map Pin (Manual)';
    default:
      return lang === 'bn' ? 'অবস্থান নির্ধারিত' : 'Positioned';
  }
}

export function formatDeliveryDisplayLabel(loc: {
  area: string;
  district: string;
  detectedAddress?: string;
  insideBangladesh?: boolean;
}): string {
  if (loc.insideBangladesh === false && loc.detectedAddress?.trim()) {
    return loc.detectedAddress.trim();
  }
  return `${loc.area}, ${loc.district}`;
}

export function formatDeliveryAddressLine(loc: {
  area?: string;
  district?: string;
  detectedAddress?: string;
  insideBangladesh?: boolean;
}): string {
  const detected = (loc.detectedAddress || '').trim();
  if (detected) {
    return detected;
  }
  const cleanArea = (loc.area || '').trim();
  const cleanDistrict = (loc.district || '').trim();
  if (cleanArea && cleanDistrict) {
    if (cleanArea.toLowerCase() === cleanDistrict.toLowerCase()) {
      return cleanDistrict;
    }
    return `${cleanArea}, ${cleanDistrict}`;
  }
  return cleanArea || cleanDistrict || '';
}

export function shouldAutoLocateOnMount(
  saved:
    | {
        district?: string;
        area?: string;
        lat?: number;
        source?: 'gps' | 'ip' | 'map-pin' | 'search' | 'manual';
        isApproximate?: boolean;
        autoDetected?: boolean;
      }
    | null
    | undefined
): boolean {
  if (!saved || !saved.district || !saved.area) return true;
  if (saved.isApproximate) return true;
  if (saved.autoDetected) return true;
  if (
    saved.source === 'gps' &&
    saved.autoDetected === false &&
    typeof saved.lat === 'number' &&
    !saved.isApproximate
  ) {
    return false;
  }
  if (!saved.source || saved.source === 'ip' || saved.source === 'gps') return true;
  // Unblock old default "Banani, Dhaka" entries saved without explicit coordinates/pin
  if (
    saved.source === 'manual' &&
    saved.district.toLowerCase() === 'dhaka' &&
    saved.area.toLowerCase() === 'banani' &&
    typeof saved.lat !== 'number'
  ) {
    return true;
  }
  return false;
}

/**
 * Safely appends a relative same-origin returnTo path to a Live GPS sync URL
 * so /live-gps always returns the user to the page they started from.
 */
export function buildLiveGpsSyncHref(
  baseSyncUrl: string,
  returnTo?: string | null
): string {
  const base = (baseSyncUrl || '/live-gps').trim() || '/live-gps';
  const rawReturn = (returnTo || '').trim();
  if (
    !rawReturn ||
    !rawReturn.startsWith('/') ||
    rawReturn.startsWith('//') ||
    rawReturn.startsWith('/live-gps')
  ) {
    return base;
  }
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}returnTo=${encodeURIComponent(rawReturn)}`;
}

