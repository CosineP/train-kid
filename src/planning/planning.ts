import { LTrip, Step } from "../../model/trips/syntax";
import { Itinerary, Leg, LegRoute, Stop } from "@opentripplanner/types";
import { memo } from "../../model/util";
import type { Located } from '../components/LocationInput';

const NOMINATIM = import.meta.env.VITE_NOMINATIM_URL;
const OTP = import.meta.env.VITE_OTP_URL;

const PLAN_CACHE_KEY = "plan-cache-v1";
const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;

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
      searchWindow: "PT4H"
      itineraryFilter: {
        groupSimilarityKeepOne: 0.95,
        groupSimilarityKeepThree: 0.9,
        groupedOtherThanSameLegsMaxCostMultiplier: 0.0
      }
      first: 20
    ) {
      edges {
        node {
          legs {
            mode
            duration
            from { name lat lon stop { gtfsId name } }
            to { name lat lon stop { gtfsId name } }
            route { gtfsId shortName longName }
            legGeometry { length }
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

export const isWalkOnlyItinerary = (itinerary: Itinerary): boolean =>
  itinerary.legs.length > 0 && itinerary.legs.every(leg => leg.mode === "WALK");

export const walkingMinutes = (itinerary: Itinerary): number =>
  Math.round(itinerary.legs.reduce((total, leg) => total + leg.duration, 0) / 60);

export const uniqueItineraries = (itineraries: Itinerary[]): Itinerary[] => {
  const key = (i: Itinerary) =>
    JSON.stringify(i.legs.map(({ from: { name: from }, to: { name: to } }) =>
      ({ from, to })))
  return [...new Map(itineraries.map((i: Itinerary) =>
    [key(i), i])).values()];
}

const roundCoord = (v: number) => Math.round(v * 1000) / 1000;
const cacheKeyFor = (from: Located, to: Located) =>
  `${roundCoord(from.lat)},${roundCoord(from.lon)}:${roundCoord(to.lat)},${roundCoord(to.lon)}`;

type CachedPlans = Record<string, { savedAt: number; itineraries: Itinerary[] }>;

const readPlanCache = (): CachedPlans => {
  if (typeof localStorage === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(PLAN_CACHE_KEY) ?? "{}");
  } catch {
    return {};
  }
};

const writePlanCache = (cache: CachedPlans) => {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(PLAN_CACHE_KEY, JSON.stringify(cache));
};

export const findCachedPlan = (from: Located, to: Located): Itinerary[] | null => {
  const cache = readPlanCache();
  const entry = cache[cacheKeyFor(from, to)];
  return entry ? entry.itineraries : null;
};

const saveCachedPlan = (from: Located, to: Located, itineraries: Itinerary[]) => {
  const cache = readPlanCache();
  const now = Date.now();
  for (const key of Object.keys(cache)) {
    if (now - cache[key].savedAt > ONE_MONTH_MS) {
      delete cache[key];
    }
  }
  cache[cacheKeyFor(from, to)] = { savedAt: now, itineraries };
  writePlanCache(cache);
};

export const planItineraries = async (from: Located, to: Located, start: Date): Promise<Itinerary[]> => {
  const itins = await plan(from, to, start);
  saveCachedPlan(from, to, itins);
  return itins;
};

const itinerarySignature = (itin: Itinerary): string =>
  JSON.stringify(itin.legs.map(l => ({
    mode: l.mode,
    from: [roundCoord(l.from.lat), roundCoord(l.from.lon)],
    to: [roundCoord(l.to.lat), roundCoord(l.to.lon)],
    route: typeof l.route === "string" ? l.route : l.route?.gtfsId ?? l.route?.shortName ?? l.route?.longName ?? "",
    duration: Math.round(l.duration)
  })));

const sameItineraries = (a: Itinerary[], b: Itinerary[]): boolean => {
  if (a.length !== b.length) return false;
  const aKeys = a.map(itinerarySignature).sort();
  const bKeys = b.map(itinerarySignature).sort();
  return aKeys.every((key, i) => key === bKeys[i]);
};

/**
 * Plan trips using cache for immediate display and a fresh request for updates.
 * `then` may be invoked twice (cached result and fresh result) and must be idempotent
 * so that a later invocation can replace the earlier one if different.
 * 
 * `done` is invoked when the remote plan has been successfully fetched. If `then` is called a second time, done is called *after* `then` returns.
 * `error` is invoked when the remote plan fails.
 */
export const predictivePlan = (from: Located, to: Located, at: Date, then: (itins: Itinerary[]) => void, done: () => void = () => {}, error: (err: any) => void = () => {}) => {
  const cached = findCachedPlan(from, to);
  planItineraries(from, to, at).then(itins => {
    if (cached && sameItineraries(cached, itins)) {
      done();
    } else {
      then(itins);
      done();
    }
  }).catch(error);
  if (cached) {
    then(cached);
  }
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
