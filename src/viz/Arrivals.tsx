import { useEffect, useState } from "react";
import ArrivalPlots from "./ArrivalPlots";
import { dominators, optionsSummary, sortedByArrival } from "../../model/analysis";
import { planItineraries as planItineraries } from "../planning/planning";
import { evaluateItineraries, SolvedTrip } from "../../model";
import type { Located } from '../components/LocationInput';

const Arrivals = ({ from, to, at }: { from: Located, to: Located, at: Date }) => {
  const [data, setData] = useState<SolvedTrip[]>([]);
  const [summary, setSummary] = useState<string>("");
  useEffect(() => { (async () => {
    if (!from || !to || !at) {
      return;
    }
    setSummary("");
    const itineraries = await planItineraries(from, to, at);
    if (itineraries.length === 0) {
      return;
    }
    const solved = await evaluateItineraries(itineraries, at);
    console.log(dominators(sortedByArrival(solved)));
    const data = dominators(sortedByArrival(solved)).filter(t => t.dominator);
    setData(data);
    setSummary(optionsSummary(data))
  })() }, [from, to, at]);
  
  return <>
    {summary && <div style={{ padding: "1em" }}>
      <h2>What to do</h2>
      <p>{summary}</p>
    </div>}
    <ArrivalPlots trips={data} startAt={at} />
  </>;
};

export default Arrivals;
