import { useEffect, useRef, useState } from "react";
import { isWalkOnlyItinerary, predictivePlan, walkingMinutes } from "../planning/planning";
import { computeTripArrivalTimes, PreparedTrip, prepareTripEvaluation, SolvedTrip, TripError } from "../../model";
import { arrivalsWithDominators, sortedByArrival, departuresWithDominators } from "../../model/analysis";
import { Itinerary as OTPItinerary } from "@opentripplanner/types";
import type { Located } from './LocationInput';
import { arrivalProbs } from "../workers/solverWorker";
import { Exp } from "../../model/trips/syntax";
import { contingentForRoutes, splitCommonPrefix } from "../../model";
import Expandable from "./Expandable";
import Itinerary from "./Itinerary";
import { fromMins, mins } from "../../model/util";

export type DepartureData = {
  name: string;
  samples: [Date, number][];
  dominated: boolean;
  trip: Exp;
};

const Itineraries = ({ from, to, baseAt, atOffset, arrivalTime }: {
  from: Located;
  to: Located;
  baseAt: Date;
  atOffset: number;
  arrivalTime?: Date | null;
}) => {
  const [preparingTrips, setPreparingTrips] = useState<Promise<PreparedTrip | undefined>[] | undefined>(undefined);
  const [itineraries, setItineraries] = useState<OTPItinerary[]>([]);
  const [arrivalTrips, setArrivalTrips] = useState<SolvedTrip[]>([]);
  const [departureTrips, setDepartureTrips] = useState<DepartureData[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [tripErrors, setTripErrors] = useState<TripError[]>([]);
  const [walkOnlyMinutes, setWalkOnlyMinutes] = useState<number | null>(null);
  const [displayOrder, setDisplayOrder] = useState<string[] | null>(null);
  const [showSlower, setShowSlower] = useState(false);
  const prevAtOffset = useRef(atOffset);
  const plotCenteredRef = useRef(false);
  const plotScrollLeftRef = useRef(0);
  const planGeneration = useRef(0);
  const planDone = useRef(false);
  const preparingComplete = useRef(false);

  useEffect(() => {
    plotCenteredRef.current = false;
    plotScrollLeftRef.current = 0;
  }, [from.lat, from.lon, to.lat, to.lon]);

  useEffect(() => {
    const root = document.getElementById('root');
    if (!root) return;
    const onScroll = () => {
      // Only track horizontal scroll while plots are wide; closing plots clamps
      // scrollLeft to 0 and would overwrite the saved position.
      if (root.scrollWidth > root.clientWidth) {
        plotScrollLeftRef.current = root.scrollLeft;
      }
    };
    root.addEventListener('scroll', onScroll, { passive: true });
    return () => root.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (prevAtOffset.current !== atOffset) {
      prevAtOffset.current = atOffset;
      setShowSlower(true);
    }
  }, [atOffset]);

  // Common logic: call predictivePlan and prepare trip evaluation
  useEffect(() => {
    // Telemetry
    fetch(import.meta.env.VITE_TELEMETRY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'plan',
        from,
        to,
        token: localStorage.getItem('token') ?? 'impossible',
        'first-use': localStorage.getItem('first-use') ?? 'impossible',
        version: import.meta.env.VITE_APP_VERSION,
      }),
    })
      .then((res) => {
        if (res.ok) console.log('telemetry: plan');
        else console.error('telemetry: plan failed', res.status);
      })
      .catch((err) => console.error('telemetry: plan failed', err));

    // Compute trips
    let cancelled = false;
    let loadedCached = false;
    const generation = ++planGeneration.current;
    cancelled = false;
    planDone.current = false;
    preparingComplete.current = false;
    setLoading(true);
    setItineraries([]);
    setPreparingTrips(undefined);
    setArrivalTrips([]);
    setDepartureTrips([]);
    setTripErrors([]);
    setErrorMessage(undefined);
    setWalkOnlyMinutes(null);
    const loadTrips = (itins: OTPItinerary[]) => {
      loadedCached = true;
      if (cancelled || generation !== planGeneration.current) return;
      preparingComplete.current = false;

      if (itins.length > 0 && itins.every(isWalkOnlyItinerary)) {
        setWalkOnlyMinutes(walkingMinutes(itins[0]));
        setItineraries([]);
        setPreparingTrips([]);
        preparingComplete.current = true;
        if (planDone.current) setLoading(false);
        return;
      }

      setWalkOnlyMinutes(null);
      const usableItins = itins.filter(itin => !isWalkOnlyItinerary(itin));
      setItineraries(usableItins);
      const preparingTrips = usableItins.map(itinerary =>
        prepareTripEvaluation(itinerary, baseAt));
      if (cancelled || generation !== planGeneration.current) return;
      setPreparingTrips(preparingTrips);
    };
    const error = (err: any) => {
      if (cancelled || generation !== planGeneration.current) return;
      if (loadedCached)
        setErrorMessage("Routes MAY be out of date due to error: " + err);
      else
        setErrorMessage("Error loading routes: " + err);
      planDone.current = true;
      setLoading(false);
    };
    const done = () => {
      if (cancelled || generation !== planGeneration.current) return;
      planDone.current = true;
      if (preparingComplete.current) {
        setLoading(false);
      }
    };
    setDisplayOrder(null);
    predictivePlan(from, to, baseAt, loadTrips, done, error);
    return () => { cancelled = true; };
  }, [from, to, baseAt.getTime()]);

  // If arrivalTime is not present: calculate arrival times and dominators
  useEffect(() => {
    let cancelled = false;
    const generation = planGeneration.current;
    if (preparingTrips === undefined || arrivalTime) {
      return;
    }
    (async () => {
      if (cancelled || generation !== planGeneration.current) return;
      const at = fromMins(mins(baseAt) + atOffset);
      const prepared = await Promise.all(preparingTrips);
      const solving: Promise<SolvedTrip | TripError | undefined>[] =
        prepared.map(preparedTrip =>
          preparedTrip
            ? computeTripArrivalTimes(preparedTrip, at)
              .catch(error => ({
                name: preparedTrip.name,
                trip: preparedTrip.enriched,
                error,
              }))
            : Promise.resolve(undefined));
      const solved: (SolvedTrip | TripError)[] = (await Promise.all(solving))
        .filter(p => p !== undefined);
      if (cancelled || generation !== planGeneration.current) return;
      const contingentTrips: SolvedTrip[] = [];
      const contingentErrors: TripError[] = [];
      for (let i = 0; i < prepared.length; i++) {
        const A = prepared[i];
        if (!A) continue;
        for (let j = i + 1; j < prepared.length; j++) {
          const B = prepared[j];
          if (!B) continue;
          const split = splitCommonPrefix(A.grounded, B.grounded);
          if (!split?.commonPrefix.steps.some(step => step.kind === "leg")) continue;

          const name = `${A.name} | ${B.name}`;
          try {
            const Contingent = contingentForRoutes(A.grounded, B.grounded, 0.85, at);
            if (!Contingent) continue;
            const sampleCount = Math.floor(50 - 50 * Contingent.errors);
            contingentTrips.push({
              name,
              samples: Contingent.arrival.toQuantiles(sampleCount).map(fromMins),
              errors: Contingent.errors,
              itinerary: A.itinerary,
              trip: split.commonPrefix,
              dominated: false,
              leaveBy: null,
              contingent: true,
            });
          } catch (error) {
            contingentErrors.push({
              name,
              trip: split.commonPrefix,
              error: error instanceof Error ? error : new Error(String(error)),
            });
          }
        }
      }

      const allSolved = [...solved, ...contingentTrips, ...contingentErrors];
      const doms = arrivalsWithDominators(sortedByArrival(allSolved.filter(s => !('error' in s)) as SolvedTrip[]));
      const errors = allSolved.filter(s => 'error' in s) as TripError[];
      if (atOffset === 0) {
        setDisplayOrder(doms.map((d) => d.name));
      }
      setArrivalTrips(doms);
      setTripErrors(errors);
      preparingComplete.current = true;
      if (planDone.current) {
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [preparingTrips, baseAt, atOffset, arrivalTime]);

  // If arrivalTime is present: calculate arrivalProbs and departuresWithDominators
  useEffect(() => {
    let cancelled = false;
    const generation = planGeneration.current;
    if (preparingTrips === undefined || !arrivalTime) {
      return;
    }
    (async () => {
      if (cancelled || generation !== planGeneration.current) return;
      const at = fromMins(mins(baseAt) + atOffset);
      const solving: Promise<DepartureData | TripError | undefined>[] =
        preparingTrips.map(preparing =>
          preparing.then(prepared =>
            prepared &&
              arrivalProbs(prepared.grounded, at, arrivalTime)
                .then(samples => ({
                  samples,
                  name: prepared.name,
                  trip: prepared.grounded,
                  dominated: false,
                }))
                .catch(error => {
                  return { name: prepared.name, trip: prepared.enriched, error };
                })));
      const all = await Promise.all(solving);
      if (cancelled || generation !== planGeneration.current) return;
      const solved: DepartureData[] = all
        .filter(p => p !== undefined && !('error' in p)) as DepartureData[];
      const errors = all.filter(s => s !== undefined && 'error' in s) as TripError[];
      setTripErrors(errors);
      const doms = departuresWithDominators(solved);
      if (atOffset === 0) {
        setDisplayOrder(doms.map((d) => d.name));
      }
      setDepartureTrips(doms);
      preparingComplete.current = true;
      if (planDone.current) {
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [preparingTrips, itineraries, baseAt, atOffset, arrivalTime]);

  if (!from || !to || !baseAt) {
    return <></>;
  }

  type TripRow = SolvedTrip | DepartureData;
  const trips: TripRow[] = arrivalTime ? departureTrips : arrivalTrips;
  const ordered: TripRow[] = displayOrder
    ? displayOrder
        .map((name) => trips.find((t) => t.name === name))
        .filter((t): t is TripRow => t !== undefined)
    : trips;

  const hasSlower = ordered.some((d) => d.dominated);

  return (
    <>
      {hasSlower && (
        <label className="set-in" style={{ display: "block", marginBottom: "0.5em" }}>
          <input
            id="showSlower"
            type="checkbox"
            checked={showSlower}
            onChange={(e) => setShowSlower(e.target.checked)}
            style={{ margin: "0 .3em" }}
          />
          Show slower options
        </label>
      )}
      {ordered.map((d, i) => {
        if (d.dominated && !showSlower) {
          return null;
        }
        return (
          <Itinerary
            key={`${i}-${d.name}`}
            itinerary={d as any}
            knownArrival={!!arrivalTime}
            baseAt={baseAt}
            plotCenteredRef={plotCenteredRef}
            plotScrollLeftRef={plotScrollLeftRef}
            dominated={d.dominated}
          />
        );
      })}
      {tripErrors.length > 0 && (
        <Expandable name="Trips with errors">
          {tripErrors.map((d) => <>
            <h2>{d.name}</h2>
            <p>{d.error.message}</p>
          </>)}
        </Expandable>
      )}
      {errorMessage && <p className="error">{errorMessage}</p>}
      {loading && <p>⌛</p>}
      {walkOnlyMinutes !== null && (
        <p>Just friggin walk there, bud ({walkOnlyMinutes} mins).</p>
      )}
      {!loading && planDone.current && preparingComplete.current && walkOnlyMinutes === null &&
        ordered.length === 0 && tripErrors.length === 0 && !errorMessage && (
          <p>You can't get there from here.</p>
        )}
    </>
  );
};

export default Itineraries;

