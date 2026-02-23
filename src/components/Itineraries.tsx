import { useEffect, useState } from "react";
import { predictivePlan } from "../planning/planning";
import { computeTripArrivalTimes, PreparedTrip, prepareTripEvaluation, SolvedTrip } from "../../model";
import { arrivalsWithDominators, sortedByArrival, departuresWithDominators } from "../../model/analysis";
import { Itinerary as OTPItinerary } from "@opentripplanner/types";
import type { Located } from './LocationInput';
import { arrivalProbs } from "../workers/solverWorker";
import { Exp } from "../../model/trips/syntax";
import Expandable from "./Expandable";
import Itinerary from "./Itinerary";
import { fromMins, mins } from "../../model/util";

type DepartureData = {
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

  // Common logic: call predictivePlan and prepare trip evaluation
  useEffect(() => {
    let cancelled = false;
    const loadTrips = (itins: OTPItinerary[]) => {
      if (cancelled) return;
      setItineraries(itins);
      const preparingTrips = itins.map(itinerary =>
        prepareTripEvaluation(itinerary, baseAt));
      if (cancelled) return;
      setPreparingTrips(preparingTrips);
    };
    if (!from || !to || !baseAt) {
      setArrivalTrips([]);
      setDepartureTrips([]);
      setPreparingTrips(undefined);
      setItineraries([]);
      return;
    }
    predictivePlan(from, to, baseAt, loadTrips);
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
      const solving: Promise<SolvedTrip | undefined>[] =
        preparingTrips.map(preparing =>
          preparing.then(prepared =>
            prepared && computeTripArrivalTimes(prepared, at)));
      const solved: SolvedTrip[] = (await Promise.all(solving))
        .filter(p => p !== undefined);
      if (cancelled) return;
      const doms = arrivalsWithDominators(sortedByArrival(solved));
      setArrivalTrips(doms);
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
      const solving: Promise<DepartureData | undefined>[] =
        preparingTrips.map(preparing =>
          preparing.then(prepared =>
            prepared &&
              arrivalProbs(prepared.grounded, at, arrivalTime)
                .then(samples => ({
                  samples,
                  name: prepared.name,
                  trip: prepared.grounded,
                  dominated: false,
                }))));
      const solved: DepartureData[] = (await Promise.all(solving))
        .filter(p => p !== undefined);
      if (cancelled) return;
      const doms = departuresWithDominators(solved);
      setDepartureTrips(doms);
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

  // Check for duplicate names in best array
  const bestNames = best.map(d => d.name);
  const bestUniqueNames = new Set(bestNames);
  if (bestNames.length !== bestUniqueNames.size) {
    const duplicates = bestNames.filter((name, index) => bestNames.indexOf(name) !== index);
    console.error('Duplicate names in best array:', duplicates);
    debugger;
  }

  // Check for duplicate names in dominated array
  const dominatedNames = dominated.map(d => d.name);
  const dominatedUniqueNames = new Set(dominatedNames);
  if (dominatedNames.length !== dominatedUniqueNames.size) {
    const duplicates = dominatedNames.filter((name, index) => dominatedNames.indexOf(name) !== index);
    console.error('Duplicate names in dominated array:', duplicates);
    debugger;
  }

  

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
    </>
  );
};

export default Itineraries;

