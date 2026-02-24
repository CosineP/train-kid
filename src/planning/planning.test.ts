import { describe, expect, test } from 'vitest';
import { geocode, planItineraries, tripFromItinerary } from './planning';

const startDate = new Date(2025, 2, 12, 14, 17, 0);

describe('planning', () => {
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
