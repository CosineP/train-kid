import Arrival from "../viz/Arrival";
import Departure from "../viz/Departure";
import Directions from "./Directions";
import { SolvedTrip } from "../../model";
import { Exp } from "../../model/trips/syntax";
import { describe } from "../../model/analysis";
import { CSSProperties, ReactNode, useState } from "react";

type DepartureData = {
  name: string;
  samples: [Date, number][];
  dominator: boolean;
  trip: Exp;
};

type ItineraryProps = {
  itinerary: DepartureData | SolvedTrip;
  knownArrival: boolean;
  baseAt: Date;
  dominated?: boolean;
};

const Itinerary = ({ itinerary, knownArrival, baseAt, dominated }: ItineraryProps) => {
  const [open, setOpen] = useState<"plot" | "directions" | null>(null);
  const dim: CSSProperties | undefined = dominated ? { opacity: 0.8 } : undefined;
  const dimWrap = (content: ReactNode) =>
    <div style={dim}>{content}</div>;

  if (itinerary.samples.length === 0) {
    return <>
      <h2 style={dim}>
        {itinerary.name}
        {dominated && " 🐢"}
      </h2>
      <p style={dim}>An internal error occurred while computing the arrival times.</p>
    </>;
  }
  return <>
    <h2 style={dim}>
      {itinerary.name}
      {dominated && " 🐢"}
    </h2>
    {!knownArrival && <p className="glowing set-in" style={dim}>{describe(itinerary as SolvedTrip)}</p>}
    <div className="set-in" style={dim}>
      <button type="button" onClick={() => setOpen(open === "plot" ? null : "plot")} style={{ backgroundColor: open === "plot" ? '#a3197e' : undefined, margin: '0.2em', padding: '0.4em 1em' }}>
        Plot
      </button>
      <button type="button" onClick={() => setOpen(open === "directions" ? null : "directions")} style={{ backgroundColor: open === "directions" ? '#a3197e' : undefined, margin: '0.2em', padding: '0.4em 1em' }}>
        Directions
      </button>
    </div>
    {open === "plot" && dimWrap(
      knownArrival ? (
        <Departure itinerary={itinerary as DepartureData} />
      ) : (
        <Arrival itinerary={itinerary as SolvedTrip} baseAt={baseAt} />
      )
    )}
    {open === "directions" && <Directions trip={itinerary.trip} />}
  </>;
};

export default Itinerary;
