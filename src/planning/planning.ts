import { LTrip, Step } from "../../model/trips/syntax";
import { Itinerary, Leg, LegRoute, Stop } from "@opentripplanner/types";
import { memo } from "../../model/util";
import type { Located } from '../components/LocationInput';

const NOMINATIM = "https://nominatim.openstreetmap.org/search";

// TODO: This was configured for offline development - commenting out for now
// const OTP: string = import.meta.env.VITE_OTP_URL ?? "/otp/gtfs/v1";
const OTP: string = import.meta.env.VITE_OTP_URL ?? "https://trainkid.boston/otp/gtfs/v1";

export const geocode = memo(async (q: string) => {
  const url = `${NOMINATIM}?format=jsonv2&q=${encodeURIComponent(q)},ma`;
  const res = await fetch(url, { headers: { "User-Agent": "Train Kid" } });
  const [first] = (await res.json()) as { lat: string; lon: string; display_name: string }[];
  if (!first) throw new Error(`No geocode for ${q}`);
  return {
    lat: parseFloat(first.lat),
    lon: parseFloat(first.lon),
    name: q,
  };
});

const plan = async (from: Located, to: Located, start: Date): Promise<Itinerary[]> => {
  const query = `
  {
    planConnection(
      origin: {
        location: { coordinate: {
          latitude: ${from.lat},
          longitude: ${from.lon}
        } }
      }
      destination: {
        location: { coordinate: {
          latitude: ${to.lat},
          longitude: ${to.lon}
        } }
      }
      dateTime: { earliestDeparture: "${start.toISOString()}" }
    ) {
      edges {
        node {
          legs {
            mode
            duration
            from { name lat lon stop { gtfsId name } }
            to { name lat lon stop { gtfsId name } }
            route { gtfsId shortName longName }
            legGeometry { length points }
          }
        }
      }
    }
  }`;
  const res = await fetch(OTP, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query })
  });

  const { data, errors } = await res.json();
  if (errors) throw new Error(JSON.stringify(errors));

  const itineraries: Itinerary[] = data.planConnection.edges.map((e: any) =>
    e.node);

  return uniqueItineraries(itineraries);
};

export const uniqueItineraries = (itineraries: Itinerary[]): Itinerary[] => {
  const key = (i: Itinerary) =>
    JSON.stringify(i.legs.map(({ from: { name: from }, to: { name: to } }) =>
      ({ from, to })))
  return [...new Map(itineraries.map((i: Itinerary) =>
    [key(i), i])).values()];
}

let cache: [string, Date, Promise<Itinerary[]>] = ["", new Date(), Promise.reject()];
export const planItineraries = (from: Located, to: Located, start: Date): Promise<Itinerary[]> => {
  const [cK, cS, cR] = cache;
  if (cK === JSON.stringify({ from, to }) && (start.getTime() - cS.getTime()) / 60 / 60 / 1000 < 1) {
    return cR;
  }
  const result = plan(from, to, start);
  cache = [JSON.stringify({ from, to }), start, result];
  return result;
};

export const tripFromItinerary = (itin: Itinerary): LTrip => {
  const stop = (stop: Stop) =>
    ({ id: stop.gtfsId.split(":")[1], name: stop.name });
  const steps = itin.legs.map<Step>((l: Leg) =>
    l.mode === "WALK"
      ? { kind: "walk", for: Math.round(l.duration / 60) }
      : {
          kind: "leg",
          from: stop(l.from.stop!),
          to: stop(l.to.stop!),
          marginalMinutes: Math.round(l.duration / 60)
        });
  const shortRoute = (r: string | LegRoute | undefined): string =>
    typeof r === "string" ? r : r?.shortName ?? r?.longName ?? "";
  const part = (l: Leg) => l.mode === "WALK" ?
    l.duration / 60 > 10 ? `Walk` : "" : shortRoute(l.route);
  const summary = itin.legs.map(part)
    .filter((s: string) => s !== "")
    .join(", ");
  return { name: summary, exp: { kind: "seq", steps } };
};

