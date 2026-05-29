import { useEffect, useState } from "react";
import { predictivePlan } from "../planning/planning";
import { computeTripArrivalTimes, PreparedTrip, prepareTripEvaluation, SolvedTrip, TripError } from "../../model";
import { arrivalsWithDominators, sortedByArrival, departuresWithDominators } from "../../model/analysis";
import { Itinerary as OTPItinerary } from "@opentripplanner/types";
import type { Located } from './LocationInput';
import { arrivalProbs } from "../workers/solverWorker";
import { Exp } from "../../model/trips/syntax";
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
  const [doneLoadingWhenEffectDone, setDoneLoadingWhenEffectDone] = useState(false);
  const [tripErrors, setTripErrors] = useState<TripError[]>([]);

  // Common logic: call predictivePlan and prepare trip evaluation
  useEffect(() => {
    let cancelled = false;
    let loadedCached = false;
    setLoading(true);
    const loadTrips = (itins: OTPItinerary[]) => {
      loadedCached = true;
      if (cancelled) return;
      setItineraries(itins);
      const preparingTrips = itins.map(itinerary =>
        prepareTripEvaluation(itinerary, baseAt));
      if (cancelled) return;
      setPreparingTrips(preparingTrips);
    };
    const error = (err: any) => {
      if (loadedCached)
        setErrorMessage("Routes MAY be out of date due to error: " + err);
      else
        setErrorMessage("Error loading routes: " + err);
      // This is set to false when the effect completes
      // If it is true, the effect is not complete on the CACHED plan.
      // So we wait and allow loading to be set to false when the effect completes.
      // However, if it is false, the effect is COMPLETE on the cached plan, but loading has not yet been set to false because we were waiting for a remote plan.
      if (!doneLoadingWhenEffectDone) {
        setLoading(false);
      }
    }
    const done = () => {
      setDoneLoadingWhenEffectDone(true);
    }
    predictivePlan(from, to, baseAt, loadTrips, done, error);
    return () => { cancelled = true; };
  }, [from, to, baseAt.getTime()]);

  // If arrivalTime is not present: calculate arrival times and dominators
  useEffect(() => {
    let cancelled = false;
    if (preparingTrips === undefined || arrivalTime) {
      return;
    }
    (async () => {
      if (cancelled) return;
      const at = fromMins(mins(baseAt) + atOffset);
      const solving: Promise<SolvedTrip | TripError | undefined>[] =
        preparingTrips.map(preparing =>
          preparing.then(prepared =>
            prepared && computeTripArrivalTimes(prepared, at)
            .catch(error => {
              return { name: prepared.name, trip: prepared.enriched, error };
            })));
      const solved: (SolvedTrip | TripError)[] = (await Promise.all(solving))
        .filter(p => p !== undefined);
      if (cancelled) return;
      const doms = arrivalsWithDominators(sortedByArrival(solved.filter(s => !('error' in s)) as SolvedTrip[]));
      const errors = solved.filter(s => 'error' in s) as TripError[];
      setArrivalTrips(doms);
      setTripErrors(errors);
      if (doneLoadingWhenEffectDone) {
        setLoading(false);
      }
      setDoneLoadingWhenEffectDone(false);
    })();
    return () => { cancelled = true; };
  }, [preparingTrips, baseAt, atOffset, arrivalTime]);

  // If arrivalTime is present: calculate arrivalProbs and departuresWithDominators
  useEffect(() => {
    let cancelled = false;
    if (preparingTrips === undefined || !arrivalTime) {
      return;
    }
    (async () => {
      if (cancelled) return;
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
      const solved: DepartureData[] = (await Promise.all(solving))
        .filter(p => p !== undefined && !('error' in p)) as DepartureData[];
      const errors = solved.filter(s => 'error' in s) as TripError[];
      setTripErrors(errors);
      if (cancelled) return;
      const doms = departuresWithDominators(solved);
      setDepartureTrips(doms);
      if (doneLoadingWhenEffectDone) {
        setLoading(false);
      }
      setDoneLoadingWhenEffectDone(false);
    })();
    return () => { cancelled = true; };
  }, [preparingTrips, itineraries, baseAt, atOffset, arrivalTime]);

  if (!from || !to || !baseAt) {
    return <></>;
  }

  const best = arrivalTime
    ? departureTrips.filter(d => !d.dominated)
    : arrivalTrips.filter(t => !t.dominated);
  const dominated = arrivalTime
    ? departureTrips.filter(d => d.dominated)
    : arrivalTrips.filter(t => t.dominated);

  

  return (
    <>
      {best.map((d) => (
        <Itinerary
          key={d.name}
          itinerary={d as any}
          knownArrival={!!arrivalTime}
          baseAt={baseAt}
        />
      ))}
      <br />
      {dominated.length > 0 && (
        <Expandable name="Slower options">
          {dominated.map((d) => (
            <Itinerary
              key={d.name}
              itinerary={d as any}
              knownArrival={!!arrivalTime}
              baseAt={baseAt}
            />
          ))}
        </Expandable>
      )}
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
    </>
  );
};

export default Itineraries;

