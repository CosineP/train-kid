import { useEffect, useState } from "react";
import { arrivalProbs } from "../../model/solver";
import DeparturePlot from "./DeparturePlot";
import { compileTrip } from "../../model";
import { planItineraries, tripFromItinerary } from "../planning/planning";
import type { Located } from '../components/LocationInput';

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
  const [data, setData] = useState<DepartureData[]>([]);
  const [inProgress, setInProgress] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setData([]);
      setInProgress(true);
      const itins = await planItineraries(from, to, at);
      const trips = itins.map(tripFromItinerary);
      const departures: DepartureData[] = [];
      for (let i = 0; i < trips.length; i++) {
        if (cancelled) return;
        const compiled = await compileTrip(trips[i], at);
        const samples = arrivalProbs(compiled.exp, at, arrivalTime);
        departures.push({ name: trips[i].name, samples });
        setData(refineSamples([...departures]));
      }
      setInProgress(false);
    })();
    return () => { cancelled = true; };
  }, [from, to, at, arrivalTime]);

  return <div id="plots">
    {inProgress &&
      <div style={{ padding: "1em" }}>⏳ Analyzing the options...</div>}
    {data.map(({ name, samples }) =>
      <div key={name}><DeparturePlot name={name} probs={samples} /></div>
    )}
  </div>;
};

export default Departures;
