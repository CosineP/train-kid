import { useEffect, useState } from "react";
import { arrivalProbs } from "../workers/solverWorker";
import DeparturePlot from "./DeparturePlot";
import { compileTrip } from "../../model";
import { predictivePlan, tripFromItinerary } from "../planning/planning";
import { departuresWithDominators } from "../../model/analysis";
import type { Located } from '../components/LocationInput';
import React from "react";
import { DirectionsAppLink } from "../components/DirectionsAppLink";
import { Itinerary } from "@opentripplanner/types";

type DepartureData = {
  name: string;
  samples: [Date, number][];
};

function refineSamples(data: DepartureData[]): DepartureData[] {
  const maxLength = data.reduce((max, { samples }) => Math.max(max, samples.length), 0) + 1;
  return data.map(({ name, samples }) => {
    if (samples.length === 0) return { name, samples };
    const extendedSamples = [...samples];
    const lastSample = samples[samples.length - 1];
    const lastDate = lastSample[0];
    for (let i = 1; i < maxLength; i++) {
      if (i < samples.length) {
        if (samples[i][1] > samples[i - 1][1]) {
          samples[i][1] = samples[i - 1][1];
        }
      } else {
        const newDate = new Date(lastDate);
        newDate.setMinutes(newDate.getMinutes() + (i - samples.length + 1));
        extendedSamples.push([newDate, 0]);
      }
    }
    return { name, samples: extendedSamples };
  });
}

const Departures = ({ from, to, at, arrivalTime }: { from: Located, to: Located, at: Date, arrivalTime: Date }) => {
  const [departures, setDepartures] = useState<DepartureData[]>([]);
  const [inProgress, setInProgress] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setDepartures([]);
      setInProgress(true);
      const handle = async (itins: Itinerary[]) => {
        if (cancelled) return;
        const trips = itins.map(tripFromItinerary);
        const newDepartures: DepartureData[] = [];
        // Fire off all "compiles" at once (IO-bound)
        // We pull a lot more schedules because we want to look further in the
        // future
        // TODO: this is so fast, it could be simplified by simply doing 64 all the time
        const compilingTrips = trips.map(t => compileTrip(t, at, 64));
        for (const compiling of compilingTrips) {
          if (cancelled) return;
          const compiled = await compiling;
          const samples = await arrivalProbs(compiled.exp, at, arrivalTime);
          newDepartures.push({ name: compiled.name, samples });
        }
        if (cancelled) return;
        setDepartures(refineSamples([...newDepartures]));
        setInProgress(false);
      };
      predictivePlan(from, to, at, handle);
    })();
    return () => { cancelled = true; };
  }, [from, to, at, arrivalTime]);

  // Inline dominator analysis for rendering
  const doms = departuresWithDominators(departures.map(d => d.samples));
  const withNames = departures.map((d, i) => ({ ...d, dominator: doms[i]?.dominator }));
  console.log(withNames);
  const dominators = withNames.filter(d => d.dominator);
  const nondominators = withNames.filter(d => !d.dominator);

  return <>
    {inProgress &&
      <div style={{ padding: "1em" }}>⏳ Analyzing the options...</div>}
    {dominators.map(({ name, samples }, i) =>
      <React.Fragment key={`Dep ${name} ${i}`}><DeparturePlot name={name} probs={samples} /></React.Fragment>
    )}
    <DirectionsAppLink from={from.name} to={to.name} />
    {nondominators.length > 0 && <>
      <h2>Other options (don't use these)</h2>
      {nondominators.map(({ name, samples }) =>
        <div key={name}><DeparturePlot name={name} probs={samples} /></div>
      )}
    </>}
  </>;
};

export default Departures;
