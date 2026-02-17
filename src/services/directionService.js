// src/services/directionService.js

const API_KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY;

/**
 * Decode Google's encoded polyline into array of { lat, lng }
 */
export function decodePolyline(encoded) {
  const points = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let b;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = (result & 1) ? ~(result >> 1) : result >> 1;
    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = (result & 1) ? ~(result >> 1) : result >> 1;
    lat += dlat;
    lng += dlng;
    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}

/**
 * Haversine distance in meters between two points
 */
export function haversineMeters(a, b) {
  const R = 6371000; // Earth radius in meters
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  return R * c;
}

/**
 * Distance in meters from a point to the nearest point on a line segment (for current-step detection).
 * Uses linear projection in lat/lng (valid for short segments).
 */
export function distanceToSegment(point, segStart, segEnd) {
  const ax = segStart.lat;
  const ay = segStart.lng;
  const bx = segEnd.lat;
  const by = segEnd.lng;
  const px = point.lat;
  const py = point.lng;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-18) return haversineMeters(point, segStart);
  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const proj = { lat: ax + t * dx, lng: ay + t * dy };
  return haversineMeters(point, proj);
}

/**
 * Get the nearest reported pin to a location and its distance in meters (for "approaching" warning).
 * Returns { pin, distanceMeters } or null if no pins.
 */
export function getNearestPin(location, pins) {
  if (!location || !pins?.length) return null;
  let nearest = null;
  let minDist = Infinity;
  for (const pin of pins) {
    const lat = Number(pin.lat);
    const lng = Number(pin.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) continue;
    const d = haversineMeters(location, { lat, lng });
    if (d < minDist) {
      minDist = d;
      nearest = pin;
    }
  }
  return nearest ? { pin: nearest, distanceMeters: minDist } : null;
}

/**
 * Find which pins are within radiusMeters of any point on the path.
 * Path can be decoded polyline points (we sample every 3rd to speed up).
 */
export function getPinsNearRoute(pathPoints, pins, radiusMeters = 80) {
  if (!pins?.length || !pathPoints?.length) return [];
  const near = [];
  for (const pin of pins) {
    const lat = Number(pin.lat);
    const lng = Number(pin.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) continue;
    for (let i = 0; i < pathPoints.length; i += 3) {
      const d = haversineMeters(pathPoints[i], { lat, lng });
      if (d <= radiusMeters) {
        near.push(pin);
        break;
      }
    }
  }
  return near;
}

/**
 * Compute one avoidance waypoint: a point offset from the pin so the route
 * is encouraged to go around it. Offset ~150m perpendicular to origin->destination.
 */
function getAvoidanceWaypoint(origin, destination, pin) {
  const o = { lat: Number(origin.lat), lng: Number(origin.lng) };
  const d = { lat: Number(destination.lat), lng: Number(destination.lng) };
  const p = { lat: Number(pin.lat), lng: Number(pin.lng) };
  const dLat = d.lat - o.lat;
  const dLng = d.lng - o.lng;
  const len = Math.sqrt(dLat * dLat + dLng * dLng) || 1;
  const perpLat = (-dLng / len) * 0.0015;
  const perpLng = (dLat / len) * 0.0015;
  return {
    lat: p.lat + perpLat,
    lng: p.lng + perpLng,
  };
}

/**
 * Get waypoints to try to route around the given pins (used after we know route hits them).
 * Returns array of { lat, lng } for use with Directions API waypoints.
 * We use at most 3 waypoints to avoid overly long routes.
 */
export function getAvoidanceWaypoints(origin, destination, pinsNearRoute) {
  if (!pinsNearRoute?.length) return [];
  const waypoints = [];
  const used = new Set();
  for (const pin of pinsNearRoute) {
    if (waypoints.length >= 3) break;
    const key = `${pin.lat},${pin.lng}`;
    if (used.has(key)) continue;
    used.add(key);
    waypoints.push(getAvoidanceWaypoint(origin, destination, pin));
  }
  return waypoints;
}

/**
 * Fetch route details (for display only, not for map rendering)
 */
export const getRouteDetails = async (origin, destination) => {
  try {
    const originStr = `${origin.lat},${origin.lng}`;
    const destinationStr = `${destination.lat},${destination.lng}`;

    if (!API_KEY) {
      throw new Error('Google Maps API key is missing');
    }

    const response = await fetch(
      `https://maps.googleapis.com/maps/api/directions/json?origin=${originStr}&destination=${destinationStr}&mode=walking&key=${API_KEY}`
    );

    const data = await response.json();

    if (data.status === 'OK' && data.routes[0]) {
      const route = data.routes[0];
      const leg = route.legs[0];

      return {
        success: true,
        distance: leg.distance,
        duration: leg.duration,
        polyline: route.overview_polyline.points,
        startAddress: leg.start_address,
        endAddress: leg.end_address,
        steps: leg.steps,
      };
    } else {
      return {
        success: false,
        error: data.error_message || 'Could not calculate route',
      };
    }
  } catch (error) {
    console.error('Directions API error:', error);
    return {
      success: false,
      error: error.message || 'Network error',
    };
  }
};
