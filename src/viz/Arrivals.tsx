import { useEffect, useState } from "react";
import ArrivalPlots from "./ArrivalPlots";
import { arrivalsWithDominators, optionsSummary, sortedByArrival } from "../../model/analysis";
import { predictivePlan } from "../planning/planning";
import { computeTripArrivalTimes, PreparedTrip, prepareTripEvaluation, SolvedTrip } from "../../model";
import { Itinerary } from "@opentripplanner/types";
import type { Located } from '../components/LocationInput';
import { DirectionsAppLink } from "../components/DirectionsAppLink";
import { fromMins, mins } from "../../model/util";

const Arrivals = ({ from, to, at, atOffset }: { from: Located, to: Located, at: Date, atOffset: number }) => {
  const [data, setData] = useState<SolvedTrip[]>([]);
  const [summary, setSummary] = useState<string>("");
  const [preparingTrips, setPreparingTrips] = useState<Promise<PreparedTrip | undefined>[] | undefined>(undefined);
  const [summaryExpanded, setSummaryExpanded] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    const loadTrips = (itineraries: Itinerary[]) => {
      if (cancelled) return;
      const preparingTrips = itineraries.map(itinerary =>
        prepareTripEvaluation(itinerary, at));
      if (cancelled) return;
      setPreparingTrips(preparingTrips);
    };
    if (!from || !to || !at) {
      setData([]);
      setSummary("");
      setPreparingTrips(undefined);
      return;
    }
    predictivePlan(from, to, at, loadTrips);
    return () => { cancelled = true; };
  }, [from, to, at.getTime()]);

  useEffect(() => {
    let cancelled = false;
    if (preparingTrips === undefined) {
      return;
    }
    (async () => {
      const fullAt = fromMins(mins(at) + atOffset);
      const solving: Promise<SolvedTrip | undefined>[] =
        preparingTrips.map(preparing =>
          preparing.then(prepared =>
            prepared && computeTripArrivalTimes(prepared, fullAt)));
      const solved: SolvedTrip[] = (await Promise.all(solving))
        .filter(p => p !== undefined);
      if (cancelled) return;
      const doms = arrivalsWithDominators(sortedByArrival(solved));
      setData(doms);
      setSummary(optionsSummary(doms.filter(t => t.dominator)));
    })();
    return () => { cancelled = true; };
  }, [preparingTrips, atOffset])

  if (!from || !to || !at) {
    return <></>;
  }
  return <>
    <h2>Fastest Route</h2>
    <p
      onClick={() => setSummaryExpanded(!summaryExpanded)}
      style={{
        maxHeight: summaryExpanded ? '9em' : '3em',
        minHeight: '3em',
        overflow: 'hidden',
        cursor: 'pointer',
        transition: 'max-height 0.1s',
        textOverflow: summaryExpanded ? 'clip' : 'ellipsis',
        display: summaryExpanded ? 'block' : '-webkit-box',
        WebkitLineClamp: summaryExpanded ? 'unset' : 2,
        WebkitBoxOrient: 'vertical',
      }}
    >{summary}</p>
    <ArrivalPlots trips={data.filter(t => t.dominator)} startAt={at} />
    <DirectionsAppLink from={from.name} to={to.name} />
    <h2>Other options (don't take these)</h2>
    <ArrivalPlots trips={data.filter(t => !t.dominator)} startAt={at} />
  </>;
};

export default Arrivals;
