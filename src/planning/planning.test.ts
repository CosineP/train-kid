import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { geocode, planItineraries, tripFromItinerary } from './planning';

const startDate = new Date(2025, 2, 12, 14, 17, 0);
const otpUrl = "https://trainkid.boston/otp/gtfs/v1";
const geocodeResults: Record<string, { lat: number, lon: number, name: string }> = {
  "6 Hollis Pl": {
    lat: 42.3516699,
    lon: -71.1348715,
    name: "6 Hollis Pl",
  },
  "215 Forest Hills St, Boston": {
    lat: 42.3051316,
    lon: -71.1036734,
    name: "215 Forest Hills St, Boston",
  },
};

const mockPlanResponse = {
  data: {
    planConnection: {
      edges: [
        {
          node: {
            legs: [
              {
                mode: "WALK",
                duration: 5923,
                from: { name: "Origin", lat: 42.3516699, lon: -71.1348715, stop: null },
                to: { name: "Destination", lat: 42.3051316, lon: -71.1036734, stop: null },
                route: null,
                legGeometry: { length: 559 },
              },
            ],
          },
        },
      ],
    },
  },
};

describe('planning', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', async (input: any) => {
      const url = typeof input === "string" ? input : input?.url ?? String(input);
      if (url.includes("nominatim.openstreetmap.org")) {
        const search = new URL(url);
        const lookup = decodeURIComponent(search.searchParams.get("q") ?? "").replace(/,ma$/i, "");
        const result = geocodeResults[lookup];
        if (!result) {
          throw new Error(`Unexpected geocode for ${lookup}`);
        }
        return new Response(JSON.stringify([
          {
            lat: result.lat.toString(),
            lon: result.lon.toString(),
            display_name: result.name,
          }
        ]), { status: 200 });
      }
      if (url.includes(otpUrl)) {
        return new Response(JSON.stringify(mockPlanResponse), { status: 200 });
      }
      throw new Error(`Unexpected fetch to ${url}`);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('OTP query: 6 Hollis Pl to 215 Forest Hills St, Boston', async () => {
    // Geocode both endpoints
    const from = await geocode('6 Hollis Pl');
    const to = await geocode('215 Forest Hills St, Boston');
    
    // Call plan directly (this is what planning.ts does internally)
    const itineraries = await planItineraries(from, to, startDate);
    
    // Convert to our trip format for analysis
    const trips = itineraries.map(tripFromItinerary);
    
    // Create snapshot of the raw OTP response
  const snapshot = {
    query: {
      from: { name: from.name, lat: from.lat, lon: from.lon },
      to: { name: to.name, lat: to.lat, lon: to.lon },
      startTime: startDate.toISOString(),
    },
    rawItineraries: itineraries,
    convertedTrips: trips
  };
    
    expect(snapshot).toMatchSnapshot();
  });
});
