import { useEffect, useState } from "react";
import ArrivalPlots from "./ArrivalPlots";
import { arrivalsWithDominators, optionsSummary, sortedByArrival } from "../../model/analysis";
import { planItineraries as planItineraries } from "../planning/planning";
import { computeTripArrivalTimes, prepareTripEvaluation, SolvedTrip } from "../../model";
import type { Located } from '../components/LocationInput';
import { DirectionsAppLink } from "../components/DirectionsAppLink";

const Arrivals = ({ from, to, at }: { from: Located, to: Located, at: Date }) => {
  const [data, setData] = useState<SolvedTrip[]>([]);
  const [summary, setSummary] = useState<string>("");
  const [inProgress, setInProgress] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setData([]);
      setSummary("");
      setInProgress(true);
      if (!from || !to || !at) {
        setInProgress(false);
        return;
      }
      const itineraries = await planItineraries(from, to, at);
      if (itineraries.length === 0) {
        setInProgress(false);
        return;
      }
      const preparingTrips = itineraries.map(itinerary =>
        prepareTripEvaluation(itinerary, at));
      const solved: SolvedTrip[] = [];
      for (const preparing of preparingTrips) {
        if (cancelled) return;
        const prepared = await preparing;
        if (!prepared) continue;
        const trip = await computeTripArrivalTimes(prepared, at);
        solved.push(trip);
        setData([...solved]); // update UI as each trip is solved
      }
      if (cancelled) return;
      // Only run analysis after all are solved
      // TODO: I probably want to change this decision!
      const doms = arrivalsWithDominators(sortedByArrival(solved));
      setData(doms);
      setSummary(optionsSummary(doms.filter(t => t.dominator)));
      setInProgress(false);
    })();
    return () => { cancelled = true; };
  }, [from, to, at]);

  return <>
    <div>
      <h2>What to do</h2>
      <p>{inProgress ? "⏳ Analyzing the options..." : summary}</p>
    </div>
    <div id="plots">
      <ArrivalPlots trips={data.filter(t => t.dominator)} startAt={at} />
      <DirectionsAppLink from={from.name} to={to.name} />
      <h2>Other options (don't take these)</h2>
      <ArrivalPlots trips={data.filter(t => !t.dominator)} startAt={at} />
    </div>
  </>;
};

export default Arrivals;
