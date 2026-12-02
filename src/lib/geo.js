import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import turfDistance from '@turf/distance';
import { point } from '@turf/helpers';
import Boundary from '@/models/Boundary';
import MotherTree from '@/models/MotherTree';

// Rough Maharashtra state bounding envelope as fast pre-filter (lat 15.6..22.1, lng 72.6..80.95)
const MH_BOUNDS = {
  minLat: 15.6,
  maxLat: 22.15,
  minLng: 72.6,
  maxLng: 80.95,
};

export function isRoughlyInMaharashtra(lat, lng) {
  return (
    lat >= MH_BOUNDS.minLat &&
    lat <= MH_BOUNDS.maxLat &&
    lng >= MH_BOUNDS.minLng &&
    lng <= MH_BOUNDS.maxLng
  );
}

/**
 * Server-side GPS Point-in-Polygon assignment for Maharashtra, District, Range, and Beat.
 * Rejects points outside Maharashtra.
 */
export async function resolveGpsJurisdiction(lat, lng) {
  const pt = point([lng, lat]);

  // First check District boundaries in DB
  const districts = await Boundary.find({ level: 'DISTRICT' }).lean();

  if (districts.length === 0) {
    // Fallback if boundaries haven't been seeded yet
    if (!isRoughlyInMaharashtra(lat, lng)) {
      return { inMaharashtra: false, district: null, range: null, beat: null };
    }
    return { inMaharashtra: true, district: null, range: null, beat: null };
  }

  let matchedDistrict = null;
  for (const d of districts) {
    try {
      if (booleanPointInPolygon(pt, { type: 'Feature', geometry: d.geometry, properties: {} })) {
        matchedDistrict = d;
        break;
      }
    } catch {
      // skip malformed geometry
    }
  }

  // Also verify against STATE boundary if present
  if (!matchedDistrict) {
    const stateBoundary = await Boundary.findOne({ level: 'STATE' }).lean();
    let inState = false;
    if (stateBoundary) {
      try {
        inState = booleanPointInPolygon(pt, {
          type: 'Feature',
          geometry: stateBoundary.geometry,
          properties: {},
        });
      } catch {
        inState = false;
      }
    }
    if (!inState) {
      return { inMaharashtra: false, district: null, range: null, beat: null };
    }
    // Point is inside Maharashtra state boundary; assign nearest district polygon centroid
    let bestDist = Infinity;
    for (const d of districts) {
      const ring = d.geometry?.coordinates?.[0];
      if (!Array.isArray(ring) || ring.length === 0) continue;
      const avgLng = ring.reduce((s, p) => s + p[0], 0) / ring.length;
      const avgLat = ring.reduce((s, p) => s + p[1], 0) / ring.length;
      const dist = turfDistance(pt, point([avgLng, avgLat]), { units: 'kilometers' });
      if (dist < bestDist) {
        bestDist = dist;
        matchedDistrict = d;
      }
    }
  }

  // Match Range and Beat inside the district if department polygons exist
  let matchedRange = null;
  let matchedBeat = null;

  if (matchedDistrict) {
    const subBoundaries = await Boundary.find({
      level: { $in: ['RANGE', 'BEAT'] },
      districtName: matchedDistrict.name,
    }).lean();

    for (const b of subBoundaries) {
      try {
        if (booleanPointInPolygon(pt, { type: 'Feature', geometry: b.geometry, properties: {} })) {
          if (b.level === 'RANGE' && !matchedRange) matchedRange = b.name;
          if (b.level === 'BEAT' && !matchedBeat) matchedBeat = b.name;
        }
      } catch {
        // skip
      }
    }
  }

  return {
    inMaharashtra: true,
    district: matchedDistrict?.name || null,
    range: matchedRange,
    beat: matchedBeat,
  };
}

/**
 * Check whether another non-rejected same-species tree lies within minSpacingM.
 */
export async function checkSameSpeciesSpacing({
  lat,
  lng,
  speciesId,
  minSpacingM = 100,
  excludeTreeId = null,
}) {
  const query = {
    speciesId,
    status: { $nin: ['REJECTED', 'WITHDRAWN'] },
    location: {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates: [lng, lat] },
        $maxDistance: minSpacingM,
      },
    },
  };
  if (excludeTreeId) {
    query._id = { $ne: excludeTreeId };
  }

  try {
    const nearby = await MotherTree.findOne(query).select('treeCode location').lean();
    if (!nearby) return { hasSpacingConflict: false, nearbyTreeCode: '' };
    const distKm = turfDistance(
      point([lng, lat]),
      point(nearby.location.coordinates),
      { units: 'kilometers' }
    );
    return {
      hasSpacingConflict: distKm * 1000 <= minSpacingM,
      nearbyTreeCode: nearby.treeCode || '',
    };
  } catch {
    // Fallback haversine scan if 2dsphere index hasn't finished building
    const candidates = await MotherTree.find({
      speciesId,
      status: { $nin: ['REJECTED', 'WITHDRAWN'] },
    })
      .select('treeCode location')
      .lean();
    for (const c of candidates) {
      if (excludeTreeId && String(c._id) === String(excludeTreeId)) continue;
      if (!c.location?.coordinates) continue;
      const distM =
        turfDistance(point([lng, lat]), point(c.location.coordinates), {
          units: 'kilometers',
        }) * 1000;
      if (distM <= minSpacingM) {
        return { hasSpacingConflict: true, nearbyTreeCode: c.treeCode || '' };
      }
    }
    return { hasSpacingConflict: false, nearbyTreeCode: '' };
  }
}
