import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  findNearestBangladeshLocation,
  haversineDistanceKm,
  isBangladeshCoordinate,
  normalizeRomanizedSearchQuery,
  resolveBangladeshCoordinates,
  searchBangladeshPlaces,
} from '@/lib/bangladesh';
import {
  normalizeIpGeoPayload,
  parseGeoProxyHeaders,
  selectBestIpConsensus,
  type NormalizedIpLocation,
} from '@/lib/gps-location';

export const dynamic = 'force-dynamic';

const coordsSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  precision: z.enum(['gps', 'coarse', 'ip']).optional(),
  cityHint: z.string().trim().max(80).optional(),
  districtHint: z.string().trim().max(80).optional(),
  postalHint: z.string().trim().max(24).optional(),
  ispHint: z.string().trim().max(80).optional(),
  countryHint: z.string().trim().max(80).optional(),
});

const searchSchema = z.object({
  searchQuery: z.string().trim().min(2).max(180),
  district: z.string().trim().max(80).optional(),
});

const ipFallbackSchema = z.object({
  mode: z.literal('ip-fallback'),
});

interface NominatimAddress {
  house_number?: string;
  house_name?: string;
  building?: string;
  office?: string;
  shop?: string;
  amenity?: string;
  commercial?: string;
  road?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  residential?: string;
  city_district?: string;
  city?: string;
  town?: string;
  village?: string;
  county?: string;
  state_district?: string;
  state?: string;
  country?: string;
}

interface NominatimReverseResponse {
  name?: string;
  display_name?: string;
  address?: NominatimAddress;
}

interface NominatimSearchHit {
  lat: string;
  lon: string;
  display_name?: string;
  address?: NominatimAddress;
}

interface PhotonFeature {
  geometry?: {
    coordinates?: [number, number];
  };
  properties?: {
    name?: string;
    street?: string;
    locality?: string;
    district?: string;
    suburb?: string;
    city?: string;
    town?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
  };
}

interface ReverseGeoResult {
  reverseDistrict: string;
  reverseArea: string;
  reverseTown: string;
  reverseCounty: string;
  formattedAddress: string;
  provider: 'nominatim-osm' | 'photon-osm' | 'none';
}

const ADMIN_NOISE_REGEX =
  /^(ward(\s+no\.?)?\s*\d*|zone\s*\d*|dhaka\s+(north|south)\s+city\s+corporation|city\s+corporation|bangladesh)$/i;

function pickCleanLabel(...candidates: Array<string | undefined>): string {
  for (const raw of candidates) {
    const firstPart = (raw || '').split(';')[0] || '';
    const val = firstPart.trim();
    if (!val) continue;
    if (ADMIN_NOISE_REGEX.test(val)) continue;
    if (/metropolitan|division$|subdistrict$|upazila$/i.test(val)) continue;
    return val;
  }
  return '';
}

function extractClientIp(req: NextRequest): string | null {
  const rawCandidates = [
    req.headers.get('cf-connecting-ip'),
    req.headers.get('true-client-ip'),
    req.headers.get('fastly-client-ip'),
    req.headers.get('x-client-ip'),
    req.headers.get('x-real-ip'),
    ...(req.headers.get('x-forwarded-for')?.split(',') || []),
  ];
  for (const item of rawCandidates) {
    const candidate = item?.trim();
    if (!candidate) continue;
    const low = candidate.toLowerCase();
    if (
      low === '127.0.0.1' ||
      low === '::1' ||
      low.startsWith('10.') ||
      low.startsWith('192.168.') ||
      low.startsWith('fc') ||
      low.startsWith('fd') ||
      low.startsWith('fe80:') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(low) ||
      /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(low)
    ) {
      continue;
    }
    return candidate;
  }
  return null;
}

async function reverseGeocodePhoton(lat: number, lng: number): Promise<ReverseGeoResult> {
  try {
    const url = `https://photon.komoot.io/reverse?lat=${encodeURIComponent(
      String(lat)
    )}&lon=${encodeURIComponent(String(lng))}&lang=en`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const data = (await res.json()) as { features?: PhotonFeature[] };
      const props = data.features?.[0]?.properties;
      if (props) {
        const reverseTown = (props.town || props.city || '').trim();
        const reverseCounty = (props.county || '').trim();
        const reverseDistrict =
          props.city || props.county || props.state || '';
        const reverseArea = pickCleanLabel(
          props.district,
          props.locality,
          props.suburb,
          props.street,
          props.name
        );
        const formattedAddress = [props.street, reverseArea, reverseDistrict]
          .filter((part, idx, arr) => Boolean(part) && arr.indexOf(part) === idx)
          .join(', ');
        if (reverseDistrict || reverseArea || formattedAddress) {
          return {
            reverseDistrict,
            reverseArea,
            reverseTown,
            reverseCounty,
            formattedAddress,
            provider: 'photon-osm',
          };
        }
      }
    }
  } catch {
    // ignore timeout
  }
  return {
    reverseDistrict: '',
    reverseArea: '',
    reverseTown: '',
    reverseCounty: '',
    formattedAddress: '',
    provider: 'none',
  };
}

async function reverseGeocodeBest(lat: number, lng: number, zoom = 18): Promise<ReverseGeoResult> {
  let nominatimResult: ReverseGeoResult | null = null;

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      String(lat)
    )}&lon=${encodeURIComponent(String(lng))}&zoom=${zoom}&addressdetails=1&accept-language=en`;

    const res = await fetch(url, {
      headers: {
        'User-Agent': 'STYLEORA-BD-Store/1.0 (+https://styleora.bd)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(4000),
    });

    if (res.ok) {
      const data = (await res.json()) as NominatimReverseResponse;
      const addr = data.address || {};
      const reverseTown = (addr.town || addr.city || '').trim();
      const reverseCounty = (addr.county || '').trim();
      const reverseDistrict =
        addr.state_district || addr.city || addr.county || addr.state || '';
      const landmark =
        zoom >= 17
          ? pickCleanLabel(
              data.name,
              addr.house_name,
              addr.office,
              addr.commercial,
              addr.building,
              addr.amenity,
              addr.shop
            )
          : '';
      const houseNo =
        zoom >= 17 && addr.house_number && addr.house_number.trim().length <= 20
          ? addr.house_number.trim()
          : '';
      const reverseArea = pickCleanLabel(
        addr.suburb,
        addr.quarter,
        addr.neighbourhood,
        addr.city_district,
        addr.residential,
        addr.town,
        addr.village,
        zoom >= 16 ? addr.road : undefined,
        landmark
      );
      let formattedAddress = [
        landmark && landmark !== reverseArea ? landmark : undefined,
        houseNo,
        zoom >= 16 ? addr.road : undefined,
        reverseArea,
        reverseDistrict,
      ]
        .filter((part, idx, arr) => Boolean(part) && arr.indexOf(part) === idx)
        .join(', ');
      if (!formattedAddress && data.display_name) {
        formattedAddress = data.display_name.split(',').slice(0, 3).join(',').trim();
      }
      nominatimResult = {
        reverseDistrict,
        reverseArea,
        reverseTown,
        reverseCounty,
        formattedAddress,
        provider: 'nominatim-osm',
      };
      if (reverseDistrict && reverseArea) {
        return nominatimResult;
      }
    }
  } catch {
    // Graceful fallback to secondary geocoder
  }

  const photonResult = await reverseGeocodePhoton(lat, lng);
  if (nominatimResult) {
    return {
      reverseDistrict: nominatimResult.reverseDistrict || photonResult.reverseDistrict,
      reverseArea: nominatimResult.reverseArea || photonResult.reverseArea,
      reverseTown: nominatimResult.reverseTown || photonResult.reverseTown,
      reverseCounty: nominatimResult.reverseCounty || photonResult.reverseCounty,
      formattedAddress: nominatimResult.formattedAddress || photonResult.formattedAddress,
      provider: nominatimResult.formattedAddress ? 'nominatim-osm' : photonResult.provider,
    };
  }
  return photonResult;
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  // Branch A: Multi-node Wi-Fi ISP / Edge proxy geolocation ensemble
  const parsedIpFallback = ipFallbackSchema.safeParse(body);
  if (parsedIpFallback.success) {
    const headerRecord: Record<string, string | null> = {};
    for (const key of [
      'x-appengine-citylatlong',
      'x-appengine-city',
      'x-appengine-region',
      'x-appengine-country',
      'x-client-geo-latlong',
      'x-client-geo-city',
      'x-client-geo-region',
      'x-client-geo-country',
      'cf-iplatitude',
      'cf-iplongitude',
      'cf-ipcity',
      'cf-region',
      'cf-postal-code',
      'cf-ipcountry',
      'x-vercel-ip-latitude',
      'x-vercel-ip-longitude',
      'x-vercel-ip-city',
      'x-vercel-ip-country-region',
      'x-vercel-ip-country',
    ]) {
      headerRecord[key] = req.headers.get(key);
    }

    const candidates: NormalizedIpLocation[] = [];
    const proxyGeo = parseGeoProxyHeaders(headerRecord);
    if (proxyGeo) candidates.push(proxyGeo);

    const ip = extractClientIp(req);
    if (ip) {
      const encodedIp = encodeURIComponent(ip);
      const serverLookups = await Promise.allSettled([
        fetch(
          `http://ip-api.com/json/${encodedIp}?fields=status,country,countryCode,regionName,city,district,zip,lat,lon,isp`,
          { signal: AbortSignal.timeout(3000) }
        ).then(async (r) =>
          r.ok ? normalizeIpGeoPayload((await r.json()) as Record<string, unknown>, 'ip-api') : null
        ),
        fetch(`https://ipwho.is/${encodedIp}`, {
          signal: AbortSignal.timeout(3000),
        }).then(async (r) =>
          r.ok ? normalizeIpGeoPayload((await r.json()) as Record<string, unknown>, 'ipwho') : null
        ),
        fetch(`https://get.geojs.io/v1/ip/geo/${encodedIp}.json`, {
          signal: AbortSignal.timeout(3000),
        }).then(async (r) =>
          r.ok ? normalizeIpGeoPayload((await r.json()) as Record<string, unknown>, 'geojs') : null
        ),
        fetch(`https://ipinfo.io/${encodedIp}/json`, {
          signal: AbortSignal.timeout(3000),
        }).then(async (r) =>
          r.ok ? normalizeIpGeoPayload((await r.json()) as Record<string, unknown>, 'ipinfo') : null
        ),
        fetch(`https://api.ip.sb/geoip/${encodedIp}`, {
          signal: AbortSignal.timeout(3000),
        }).then(async (r) =>
          r.ok ? normalizeIpGeoPayload((await r.json()) as Record<string, unknown>, 'ipsb') : null
        ),
      ]);

      for (const item of serverLookups) {
        if (item.status === 'fulfilled' && item.value) {
          candidates.push(item.value);
        }
      }
    }

    const consensus = selectBestIpConsensus(candidates);
    if (consensus) {
      const formatted = [
        consensus.district && consensus.district !== consensus.city ? consensus.district : undefined,
        consensus.city || consensus.region,
        consensus.countryName || consensus.countryCode,
      ]
        .filter(Boolean)
        .join(', ');
      const detected = findNearestBangladeshLocation(consensus.lat, consensus.lng, {
        district: consensus.city || consensus.region,
        area: consensus.district || consensus.city,
        town: consensus.city,
        postal: consensus.postal,
        formattedAddress: formatted || undefined,
        precision: 'ip',
      });
      return NextResponse.json({
        ok: true,
        location: detected,
        meta: {
          consensusCount: candidates.length,
          isp: consensus.isp,
          postal: consensus.postal,
          city: consensus.city,
          district: consensus.district,
          region: consensus.region,
          countryCode: consensus.countryCode,
          countryName: consensus.countryName,
          lat: consensus.lat,
          lng: consensus.lng,
          source: consensus.source,
        },
        geocoder: 'multi-node-network-ensemble',
      });
    }

    return NextResponse.json({
      ok: false,
      reason: ip ? 'ip-lookup-unavailable' : 'local-or-missing-ip',
    });
  }

  // Branch B: Forward search by area / road / district query in Bangladesh
  const parsedSearch = searchSchema.safeParse(body);
  if (parsedSearch.success) {
    const { searchQuery, district } = parsedSearch.data;
    const localMatch = searchBangladeshPlaces(searchQuery, 1)[0];
    const normalizedQuery = searchQuery.trim().toLowerCase().normalize('NFC');
    const isStrongLocalMatch = (() => {
      if (!localMatch) return false;
      const districtCompatible =
        !district || district.toLowerCase() === localMatch.district.toLowerCase();
      if (!districtCompatible) return false;
      const terms = [
        localMatch.area,
        localMatch.label.split(',')[0],
        localMatch.bnHint,
        ...(localMatch.aliases || []),
      ]
        .filter((t): t is string => Boolean(t))
        .flatMap((t) => [t, ...t.split('/')])
        .map((t) => t.trim().toLowerCase().normalize('NFC'))
        .filter(Boolean);
      return terms.some(
        (t) => normalizedQuery === t || (normalizedQuery.length >= 4 && t.includes(normalizedQuery)) || (t.length >= 4 && normalizedQuery.includes(t))
      );
    })();
    const buildLocalResponse = () => {
      if (!localMatch) return null;
      const detected = findNearestBangladeshLocation(localMatch.lat, localMatch.lng, {
        district: district || localMatch.district,
        area: localMatch.area,
        formattedAddress: `${localMatch.area}, ${localMatch.district}`,
      });
      return NextResponse.json({
        ok: true,
        location: detected,
        geocoder: 'bangladesh-place-catalog',
      });
    };

    // Fast-path exact/strong neighborhood matches (e.g. Kuril, কুড়িল, Kuril Biswaroad)
    // so external geocoders cannot misroute them to another district or suburb.
    if (isStrongLocalMatch && localMatch && normalizedQuery.split(/\s+/).length <= 3) {
      const exactResp = buildLocalResponse();
      if (exactResp) return exactResp;
    }

    const normalizedTerm = normalizeRomanizedSearchQuery(searchQuery);
    const buildBdQuery = (term: string) =>
      term.toLowerCase().includes('bangladesh')
        ? term
        : [term, district, 'Bangladesh'].filter(Boolean).join(', ');

    const queryVariants = [buildBdQuery(searchQuery)];
    const normFull = buildBdQuery(normalizedTerm);
    if (normFull.toLowerCase() !== queryVariants[0].toLowerCase()) {
      queryVariants.push(normFull);
    }

    const fetchNominatimHits = async (q: string): Promise<NominatimSearchHit[]> => {
      const searchUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
        q
      )}&countrycodes=bd&limit=5&addressdetails=1&accept-language=en`;
      const res = await fetch(searchUrl, {
        headers: {
          'User-Agent': 'STYLEORA-BD-Store/1.0 (+https://styleora.bd)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) return [];
      return (await res.json()) as NominatimSearchHit[];
    };

    try {
      let hits: NominatimSearchHit[] = [];
      for (const variant of queryVariants) {
        hits = await fetchNominatimHits(variant);
        if (hits.length > 0) break;
      }
      const top =
        hits.find((h) => {
          const hLat = Number(h.lat);
          const hLng = Number(h.lon);
          return Number.isFinite(hLat) && Number.isFinite(hLng) && isBangladeshCoordinate(hLat, hLng);
        }) || hits[0];
      if (top && top.lat && top.lon) {
        const lat = Number(top.lat);
        const lng = Number(top.lon);
        if (
          isStrongLocalMatch &&
          localMatch &&
          haversineDistanceKm(lat, lng, localMatch.lat, localMatch.lng) > 6
        ) {
          const guardedResp = buildLocalResponse();
          if (guardedResp) return guardedResp;
        }
        const addr = top.address || {};
        const landmark = pickCleanLabel(
          addr.office,
          addr.commercial,
          addr.building,
          addr.amenity,
          addr.shop
        );
        const houseNo =
          addr.house_number && addr.house_number.trim().length <= 20
            ? addr.house_number.trim()
            : '';
        const reverseDistrict =
          district || addr.state_district || addr.city || addr.county || addr.state || '';
        const reverseArea =
          pickCleanLabel(
            addr.suburb,
            addr.neighbourhood,
            addr.quarter,
            addr.city_district,
            addr.town,
            addr.road,
            landmark
          ) || localMatch?.area || searchQuery;
        const formattedAddress =
          [
            landmark && landmark !== reverseArea ? landmark : undefined,
            houseNo,
            addr.road,
            reverseArea,
            reverseDistrict,
          ]
            .filter((part, idx, arr) => Boolean(part) && arr.indexOf(part) === idx)
            .join(', ') ||
          top.display_name?.split(',').slice(0, 3).join(',').trim() ||
          searchQuery;

        const detected = findNearestBangladeshLocation(lat, lng, {
          district: reverseDistrict,
          area: reverseArea,
          town: addr.town || addr.city,
          county: addr.county,
          formattedAddress,
        });

        return NextResponse.json({
          ok: true,
          location: detected,
          geocoder: 'nominatim-search',
        });
      }
    } catch {
      // Try Photon forward search below
    }

    try {
      let photonHit: PhotonFeature | undefined;
      for (const variant of queryVariants) {
        const photonSearchUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
          variant
        )}&limit=5&lang=en`;
        const pRes = await fetch(photonSearchUrl, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(3500),
        });
        if (pRes.ok) {
          const pData = (await pRes.json()) as { features?: PhotonFeature[] };
          photonHit = (pData.features || []).find((f) => {
            const coords = f.geometry?.coordinates;
            return coords && isBangladeshCoordinate(coords[1], coords[0]);
          });
          if (photonHit) break;
        }
      }
      if (photonHit?.geometry?.coordinates) {
        const [lng, lat] = photonHit.geometry.coordinates;
        const props = photonHit.properties || {};
        const reverseDistrict = district || props.city || props.county || props.state || '';
        const reverseArea =
          pickCleanLabel(props.district, props.locality, props.suburb, props.name) ||
          localMatch?.area ||
          searchQuery;
        const detected = findNearestBangladeshLocation(lat, lng, {
          district: reverseDistrict,
          area: reverseArea,
          town: props.city || props.town,
          county: props.county,
          formattedAddress: [props.name && props.name !== reverseArea ? props.name : undefined, reverseArea, reverseDistrict]
            .filter(Boolean)
            .join(', '),
        });
        return NextResponse.json({
          ok: true,
          location: detected,
          geocoder: 'photon-search',
        });
      }
    } catch {
      // Fallback below
    }

    if (localMatch) {
      const detected = findNearestBangladeshLocation(localMatch.lat, localMatch.lng, {
        district: district || localMatch.district,
        area: localMatch.area,
        formattedAddress: localMatch.label,
      });
      return NextResponse.json({
        ok: true,
        location: detected,
        geocoder: 'bangladesh-place-catalog',
      });
    }

    const fallbackCoords = resolveBangladeshCoordinates(district || 'Dhaka', searchQuery);
    const detected = findNearestBangladeshLocation(fallbackCoords.lat, fallbackCoords.lng, {
      district: district || undefined,
      area: searchQuery,
      formattedAddress: [searchQuery, district, 'Bangladesh'].filter(Boolean).join(', '),
    });

    return NextResponse.json({
      ok: true,
      location: detected,
      geocoder: 'bangladesh-coordinate-fallback',
    });
  }

  // Branch C: Reverse geocode from GPS or Map-Pin coordinates
  const parsed = coordsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Valid latitude and longitude required.' }, { status: 400 });
  }

  const { lat, lng, precision, cityHint, districtHint, postalHint, countryHint } = parsed.data;

  // For coarse network/IP coordinates, do not reverse-geocode a misleading ISP server street
  if (precision === 'ip') {
    const formattedIp = [
      districtHint && districtHint !== cityHint ? districtHint : undefined,
      cityHint,
      countryHint,
    ]
      .filter(Boolean)
      .join(', ');
    const detected = findNearestBangladeshLocation(lat, lng, {
      district: cityHint || districtHint,
      area: districtHint || cityHint,
      town: cityHint,
      postal: postalHint,
      formattedAddress: formattedIp || undefined,
      precision: 'ip',
    });
    return NextResponse.json({
      ok: true,
      location: detected,
      geocoder: 'ip-city-level',
    });
  }

  const effectivePrecision = precision === 'coarse' ? 'coarse' : 'gps';
  const geo = await reverseGeocodeBest(lat, lng, effectivePrecision === 'coarse' ? 15 : 18);

  const detected = findNearestBangladeshLocation(lat, lng, {
    district: geo.reverseDistrict,
    area: geo.reverseArea,
    town: geo.reverseTown,
    county: geo.reverseCounty,
    formattedAddress: geo.formattedAddress,
    precision: effectivePrecision,
  });

  return NextResponse.json({
    ok: true,
    location: detected,
    geocoder: geo.provider !== 'none' ? geo.provider : 'haversine-area-fallback',
  });
}
