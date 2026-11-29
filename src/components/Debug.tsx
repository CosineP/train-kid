import { useEffect, useRef, useState } from "react";
import type { Itinerary } from "@opentripplanner/types";
import { ground } from "../../model/ground-preds";
import { contingentForRoutes } from "../../model/analysis/contingent";
import {
  contingentExampleItineraries,
  mockPredictions,
  contingentExampleStart,
} from "../../model/analysis/contingent-example";
import type { SolvedTrip } from "../../model";
import { arrivalTimes } from "../../model/solver";
import { tripFromItinerary } from "../planning/planning";
import ArrivalPlots from "../viz/ArrivalPlots";
import { fromMins } from "../../model/util";
import type { Exp, Step } from "../../model/trips/syntax";

const names = ["57 Walk", "57 70"] as const;
const p = 0.75;

const groundedContingentExample = (itinerary: Itinerary): Exp => {
  const source = tripFromItinerary(itinerary);
  const steps = source.exp.steps.map((step, index): Step => {
    if (step.kind === "walk") {
      return step;
    }

    const route = itinerary.legs[index].route;
    if (!route || typeof route === "string") {
      throw new Error(`Missing route metadata for transit leg ${index}`);
    }

    return {
      ...step,
      preds: mockPredictions,
      routes: [{ id: route.id, name: route.shortName || route.longName || route.id }],
    };
  });
  return ground({ kind: "seq", steps }, contingentExampleStart);
};

const asSolvedTrip = (
  name: string,
  itinerary: Itinerary,
  trip: Exp,
  samples: Date[],
  errors: number
): SolvedTrip => ({
  name,
  itinerary,
  trip,
  samples,
  errors,
  dominated: false,
  leaveBy: null,
});

const buildContingentExampleTrips = (): SolvedTrip[] => {
  const [itineraryA, itineraryB] = contingentExampleItineraries;
  const [routeA, routeB] = [
    groundedContingentExample(itineraryA),
    groundedContingentExample(itineraryB),
  ];
  const arrivalA = arrivalTimes(routeA, contingentExampleStart);
  const arrivalB = arrivalTimes(routeB, contingentExampleStart);
  const Contingent = contingentForRoutes(routeA, routeB, p, contingentExampleStart);
  if (!Contingent) {
    throw new Error("The example itineraries have no common prefix");
  }
  const contingentCount = Math.floor(50 - 50 * Contingent.errors);
  const contingentSamples = Contingent.arrival
    .toQuantiles(contingentCount)
    .map(fromMins);

  return [
    asSolvedTrip(names[0], itineraryA, routeA, arrivalA.samples, arrivalA.errors),
    asSolvedTrip(names[1], itineraryB, routeB, arrivalB.samples, arrivalB.errors),
    asSolvedTrip(
      "Contingent",
      itineraryA,
      Contingent.commonPrefix,
      contingentSamples,
      Contingent.errors
    ),
  ];
};

const Debug = () => {
  const [trips, setTrips] = useState<SolvedTrip[]>();
  const [errorMessage, setErrorMessage] = useState<string>();
  const plotCenteredRef = useRef(false);
  const plotScrollLeftRef = useRef(0);

  useEffect(() => {
    try {
      setTrips(buildContingentExampleTrips());
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
    }
  }, []);

  return (
    <div>
      <h1>Contingent arrivals</h1>
      <p className="set-in">
        Captured route 57 itineraries with the fixed prediction fixture from the
        tests. Departure: {contingentExampleStart.toLocaleString()}.
      </p>
      <p className="set-in">Contingent chooses the faster suffix with p = {p}.</p>
      {errorMessage && <p className="set-in">{errorMessage}</p>}
      {!trips && !errorMessage && <p className="set-in">Computing arrivals…</p>}
      {trips?.map(trip => (
        <section key={trip.name}>
          <h2>{trip.name}</h2>
          <ArrivalPlots
            trips={[trip]}
            startAt={contingentExampleStart}
            plotCenteredRef={plotCenteredRef}
            plotScrollLeftRef={plotScrollLeftRef}
          />
        </section>
      ))}
    </div>
  );
};

export default Debug;
