import Arrival from "../viz/Arrival";
import Departure from "../viz/Departure";
import Directions from "./Directions";
import { SolvedTrip } from "../../model";
import { Exp } from "../../model/trips/syntax";
import { describe } from "../../model/analysis";
import { CSSProperties, ReactNode, useEffect, useRef, useState } from "react";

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
  const plotEverOpened = useRef(false);
  const animatePlot = open === "plot" && !plotEverOpened.current;

  useEffect(() => {
    if (open === "plot") plotEverOpened.current = true;
  }, [open]);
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
    {!knownArrival && <p className="glowing set-in summary" style={dim}>{describe(itinerary as SolvedTrip)}</p>}
    <div className="set-in" style={dim}>
      <span style={{ padding: "0 0.6em" }}></span>
      <button type="button" onClick={() => setOpen(open === "plot" ? null : "plot")} className="expandable short">
        {open === "plot" ? '▾ ' : '▸ '}
        <span style={{ textDecoration: "underline" }}>Plot</span>
      </button>
      <span style={{ padding: "0 0.5em" }}>|</span>
      <button type="button" onClick={() => setOpen(open === "directions" ? null : "directions")} className="expandable short">
        {open === "directions" ? '▾ ' : '▸ '}
        <span style={{ textDecoration: "underline" }}>Directions</span>
      </button>
    </div>
    {open === "plot" && dimWrap(
      knownArrival ? (
        <Departure itinerary={itinerary as DepartureData} />
      ) : (
        <Arrival itinerary={itinerary as SolvedTrip} baseAt={baseAt} animate={animatePlot} />
      )
    )}
    {open === "directions" && <Directions trip={itinerary.trip} />}
  </>;
};

export default Itinerary;
