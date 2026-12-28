export type ApproxPosition = { lat: number; lon: number };

export const DEFAULT_NEARBY_RADIUS_KM = 10;

/** Synthetic demo coordinates keyed by fictional locality (ZERO real GPS or external geocoding). */
export const DEMO_LOCALITY_COORDS: Record<string, ApproxPosition> = {
  "Gandhi Nagar": { lat: 12.97, lon: 77.59 },
  "Shanti Puram": { lat: 13.0, lon: 77.62 },
  "Nehru Colony": { lat: 13.08, lon: 77.68 },
  "Kamla Chowk": { lat: 12.91, lon: 77.51 },
};

/** Rounds degrees to ~1 km precision so exact coordinates never leave the device. */
export function roundCoord(degrees: number): number {
  return Math.round(degrees * 100) / 100;
}

/** Local Haversine distance calculation in kilometres. */
export function distanceKm(a: ApproxPosition, b: ApproxPosition): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLon * sinLon;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Filters items with synthetic coordinates within radiusKm (default 10 km). */
export function filterWithinRadius<T extends { locality: string }>(
  items: readonly T[],
  origin: ApproxPosition,
  radiusKm = DEFAULT_NEARBY_RADIUS_KM,
): Array<T & { km?: number }> {
  const results: Array<T & { km?: number }> = [];
  for (const item of items) {
    const pos = DEMO_LOCALITY_COORDS[item.locality];
    if (!pos) continue;
    const km = Math.round(distanceKm(origin, pos) * 10) / 10;
    if (km <= radiusKm) results.push({ ...item, km });
  }
  return results.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
}

/**
 * Explicit user-triggered browser geolocation request rounded to ~1 km.
 * Never called automatically on mount and never sent to external maps/geocoders.
 */
export function requestApproxLocation(): Promise<ApproxPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("unsupported"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: roundCoord(coords.latitude), lon: roundCoord(coords.longitude) }),
      () => reject(new Error("denied")),
      { timeout: 10_000, maximumAge: 600_000 },
    );
  });
}
