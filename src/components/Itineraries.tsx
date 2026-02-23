import { useEffect, useState } from "react";
import { predictivePlan } from "../planning/planning";
import { computeTripArrivalTimes, PreparedTrip, prepareTripEvaluation, SolvedTrip } from "../../model";
import { arrivalsWithDominators, sortedByArrival, departuresWithDominators } from "../../model/analysis";
import { Itinerary as OTPItinerary } from "@opentripplanner/types";
import type { Located } from './LocationInput';
import { fromMins, mins } from "../../model/util";
import { arrivalProbs } from "../workers/solverWorker";
import { compileTrip } from "../../model";
import { tripFromItinerary } from "../planning/planning";
import { Exp } from "../../model/trips/syntax";
import Expandable from "./Expandable";
import Itinerary from "./Itinerary";

type DepartureData = {
  name: string;
  samples: [Date, number][];
  dominator: boolean;
  trip: Exp;
};

const Itineraries = ({ from, to, at, atOffset, arrivalTime }: {
  from: Located;
  to: Located;
  at: Date;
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
        prepareTripEvaluation(itinerary, at));
      if (cancelled) return;
      setPreparingTrips(preparingTrips);
    };
    if (!from || !to || !at) {
      setArrivalTrips([]);
      setDepartureTrips([]);
      setPreparingTrips(undefined);
      setItineraries([]);
      return;
    }
    predictivePlan(from, to, at, loadTrips);
    return () => { cancelled = true; };
  }, [from, to, at.getTime()]);

  // If arrivalTime is not present: calculate arrival times and dominators
  useEffect(() => {
    let cancelled = false;
    if (preparingTrips === undefined || arrivalTime) {
      return;
    }
    (async () => {
      const fullAt = fromMins(mins(at) + atOffset);
      const solving: Promise<SolvedTrip | undefined>[] =
        preparingTrips.map(preparing =>
          preparing.then(prepared =>
            prepared && computeTripArrivalTimes(prepared, fullAt)));
      const solved: SolvedTrip[] = (await Promise.all(solving))
        .filter(p => p !== undefined) as SolvedTrip[];
      if (cancelled) return;
      const doms = arrivalsWithDominators(sortedByArrival(solved));
      setArrivalTrips(doms);
    })();
    return () => { cancelled = true; };
  }, [preparingTrips, atOffset, arrivalTime]);

  // If arrivalTime is present: calculate arrivalProbs and departuresWithDominators
  useEffect(() => {
    let cancelled = false;
    if (preparingTrips === undefined || !arrivalTime) {
      return;
    }
    (async () => {
      if (cancelled) return;
      const trips = itineraries.map(tripFromItinerary);
      const newDepartures: Omit<DepartureData, 'dominator'>[] = [];
      const compilingTrips = trips.map(t => compileTrip(t, at, 64));
      const preparedResults = await Promise.all(preparingTrips);
      for (let i = 0; i < compilingTrips.length; i++) {
        if (cancelled) return;
        const compiled = await compilingTrips[i];
        const samples = await arrivalProbs(compiled.exp, at, arrivalTime);
        const prepared = preparedResults[i];
        if (prepared) {
          newDepartures.push({ name: compiled.name, samples, trip: prepared.enriched });
        }
      }
      if (cancelled) return;
      const doms = departuresWithDominators(newDepartures.map(d => d.samples));
      const withNames = newDepartures.map((d, i) => ({
        ...d,
        dominator: doms[i]?.dominator ?? false
      }));
      setDepartureTrips(withNames);
    })();
    return () => { cancelled = true; };
  }, [preparingTrips, itineraries, at, arrivalTime]);

  if (!from || !to || !at) {
    return <></>;
  }

  const dominators = arrivalTime
    ? departureTrips.filter(d => d.dominator)
    : arrivalTrips.filter(t => t.dominator);
  const nondominators = arrivalTime
    ? departureTrips.filter(d => !d.dominator)
    : arrivalTrips.filter(t => !t.dominator);

  return (
    <>
      {dominators.map((d) => (
        <Itinerary
          key={d.name}
          itinerary={d}
          knownArrival={!!arrivalTime}
          at={at}
        />
      ))}
      {nondominators.length > 0 && (
        <Expandable name="Worse options">
          {nondominators.map((d) => (
            <Itinerary
              key={d.name}
              itinerary={d}
              knownArrival={!!arrivalTime}
              at={at}
            />
          ))}
        </Expandable>
      )}
    </>
  );
};

export default Itineraries;

