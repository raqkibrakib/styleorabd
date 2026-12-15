import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  findNearestBangladeshLocation,
  isBangladeshCoordinate,
  resolveBangladeshCoordinates,
} from '@/lib/bangladesh';

export const dynamic = 'force-dynamic';

const coordsSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

const searchSchema = z.object({
  searchQuery: z.string().trim().min(2).max(180),
  district: z.string().trim().max(80).optional(),
});

const ipFallbackSchema = z.object({
  mode: z.literal('ip-fallback'),
});

interface NominatimAddress {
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
  display_name?: string;
  address?: NominatimAddress;
}

interface NominatimSearchHit {
  lat: string;
  lon: string;
  display_name?: string;
  address?: NominatimAddress;
}

function extractClientIp(req: NextRequest): string | null {
  const fwd = req.headers.get('x-forwarded-for');
  const candidate = fwd ? fwd.split(',')[0].trim() : req.headers.get('x-real-ip')?.trim();
  if (!candidate) return null;
  if (
    candidate === '127.0.0.1' ||
    candidate === '::1' ||
    candidate.startsWith('10.') ||
    candidate.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(candidate)
  ) {
    return null;
  }
  return candidate;
}

async function reverseGeocodeNominatim(lat: number, lng: number) {
  let reverseDistrict = '';
  let reverseArea = '';
  let formattedAddress = '';

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      String(lat)
    )}&lon=${encodeURIComponent(String(lng))}&zoom=18&addressdetails=1&accept-language=en`;

    const res = await fetch(url, {
      headers: {
        'User-Agent': 'STYLEORA-BD-Store/1.0 (+https://styleora.bd)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(4500),
    });

    if (res.ok) {
      const data = (await res.json()) as NominatimReverseResponse;
      const addr = data.address || {};
      reverseDistrict =
        addr.state_district || addr.city || addr.county || addr.state || '';
      reverseArea =
        addr.suburb ||
        addr.neighbourhood ||
        addr.quarter ||
        addr.city_district ||
        addr.residential ||
        addr.town ||
        addr.village ||
        addr.road ||
        '';
      formattedAddress = [addr.road, reverseArea, reverseDistrict]
        .filter((part, idx, arr) => Boolean(part) && arr.indexOf(part) === idx)
        .join(', ');
      if (!formattedAddress && data.display_name) {
        formattedAddress = data.display_name.split(',').slice(0, 3).join(',').trim();
      }
    }
  } catch {
    // Graceful fallback to Haversine Bangladesh hub matching
  }

  return { reverseDistrict, reverseArea, formattedAddress };
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  // Branch A: Server-side IP fallback (when browser geolocation is blocked/unavailable)
  const parsedIpFallback = ipFallbackSchema.safeParse(body);
  if (parsedIpFallback.success) {
    const ip = extractClientIp(req);
    if (!ip) {
      return NextResponse.json({ ok: false, reason: 'local-or-missing-ip' });
    }
    try {
      const ipRes = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
        signal: AbortSignal.timeout(3500),
      });
      if (ipRes.ok) {
        const ipData = (await ipRes.json()) as {
          success?: boolean;
          country_code?: string;
          latitude?: number;
          longitude?: number;
          city?: string;
        };
        if (
          ipData.success &&
          typeof ipData.latitude === 'number' &&
          typeof ipData.longitude === 'number' &&
          (ipData.country_code === 'BD' ||
            isBangladeshCoordinate(ipData.latitude, ipData.longitude))
        ) {
          const { reverseDistrict, reverseArea, formattedAddress } =
            await reverseGeocodeNominatim(ipData.latitude, ipData.longitude);
          const detected = findNearestBangladeshLocation(ipData.latitude, ipData.longitude, {
            district: reverseDistrict || ipData.city,
            area: reverseArea || ipData.city,
            formattedAddress,
          });
          return NextResponse.json({
            ok: true,
            location: detected,
            geocoder: 'server-ip-fallback',
          });
        }
      }
    } catch {
      // ignore network timeout
    }
    return NextResponse.json({ ok: false, reason: 'ip-not-in-bangladesh' });
  }

  // Branch B: Forward search by area / road / district query in Bangladesh
  const parsedSearch = searchSchema.safeParse(body);
  if (parsedSearch.success) {
    const { searchQuery, district } = parsedSearch.data;
    const fullQuery = searchQuery.toLowerCase().includes('bangladesh')
      ? searchQuery
      : [searchQuery, district, 'Bangladesh'].filter(Boolean).join(', ');

    try {
      const searchUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
        fullQuery
      )}&countrycodes=bd&limit=1&addressdetails=1&accept-language=en`;

      const res = await fetch(searchUrl, {
        headers: {
          'User-Agent': 'STYLEORA-BD-Store/1.0 (+https://styleora.bd)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(4500),
      });

      if (res.ok) {
        const hits = (await res.json()) as NominatimSearchHit[];
        const top = hits[0];
        if (top && top.lat && top.lon) {
          const lat = Number(top.lat);
          const lng = Number(top.lon);
          const addr = top.address || {};
          const reverseDistrict =
            district || addr.state_district || addr.city || addr.county || addr.state || '';
          const reverseArea =
            addr.suburb ||
            addr.neighbourhood ||
            addr.quarter ||
            addr.city_district ||
            addr.town ||
            addr.road ||
            searchQuery;
          const formattedAddress =
            [addr.road, reverseArea, reverseDistrict]
              .filter((part, idx, arr) => Boolean(part) && arr.indexOf(part) === idx)
              .join(', ') ||
            top.display_name?.split(',').slice(0, 3).join(',').trim() ||
            searchQuery;

          const detected = findNearestBangladeshLocation(lat, lng, {
            district: reverseDistrict,
            area: reverseArea,
            formattedAddress,
          });

          return NextResponse.json({
            ok: true,
            location: detected,
            geocoder: 'nominatim-search',
          });
        }
      }
    } catch {
      // Fallback below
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

  const { lat, lng } = parsed.data;
  const { reverseDistrict, reverseArea, formattedAddress } = await reverseGeocodeNominatim(
    lat,
    lng
  );

  const detected = findNearestBangladeshLocation(lat, lng, {
    district: reverseDistrict,
    area: reverseArea,
    formattedAddress,
  });

  return NextResponse.json({
    ok: true,
    location: detected,
    geocoder: formattedAddress ? 'nominatim-osm' : 'haversine-hub-fallback',
  });
}
