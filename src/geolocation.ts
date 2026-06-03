type GeoCoords = { latitude: number; longitude: number };
type GeoPosition = { coords: GeoCoords };

const devGeo = import.meta.env.VITE_DEV_GEO as { lat: number; lon: number } | null;

/** Browser geolocation, or a fixed position in dev when VITE_DEV_GEO is set. */
export function getCurrentPosition(
  success: (position: GeoPosition) => void,
  error?: (err: GeolocationPositionError) => void,
  options?: PositionOptions,
): void {
  if (devGeo) {
    queueMicrotask(() =>
      success({ coords: { latitude: devGeo.lat, longitude: devGeo.lon } }),
    );
    return;
  }
  navigator.geolocation.getCurrentPosition(success, error, options);
}
