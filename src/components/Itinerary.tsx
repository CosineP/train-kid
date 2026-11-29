import Arrival from "../viz/Arrival";
import Departure from "../viz/Departure";
import Directions from "./Directions";
import { SolvedTrip } from "../../model";
import { Exp } from "../../model/trips/syntax";
import { describe } from "../../model/analysis";
import { CSSProperties, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from "react";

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
  plotCenteredRef: MutableRefObject<boolean>;
  plotScrollLeftRef: MutableRefObject<number>;
  dominated?: boolean;
};

const Itinerary = ({ itinerary, knownArrival, baseAt, plotCenteredRef, plotScrollLeftRef, dominated }: ItineraryProps) => {
  const [open, setOpen] = useState<"plot" | "directions" | null>(null);
  const plotEverOpened = useRef(false);
  const animatePlot = open === "plot" && !plotEverOpened.current;
  const showDirections = !("contingent" in itinerary && itinerary.contingent);

  useEffect(() => {
    if (open === "plot") plotEverOpened.current = true;
  }, [open]);

  useLayoutEffect(() => {
    if (open !== "plot" || !knownArrival) return;
    const root = document.getElementById('root');
    if (!root) return;
    const max = root.scrollWidth - root.clientWidth;
    root.scrollLeft = Math.min(Math.max(0, plotScrollLeftRef.current), max);
  }, [open, knownArrival, plotScrollLeftRef]);
  const dim: CSSProperties | undefined = dominated ? { opacity: 0.8 } : undefined;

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
      {showDirections && <>
        <span style={{ padding: "0 0.5em" }}>|</span>
        <button type="button" onClick={() => setOpen(open === "directions" ? null : "directions")} className="expandable short">
          {open === "directions" ? '▾ ' : '▸ '}
          <span style={{ textDecoration: "underline" }}>Directions</span>
        </button>
      </>}
    </div>
    {open === "plot" && (
      knownArrival ? (
        <Departure itinerary={itinerary as DepartureData} dimmed={dominated} />
      ) : (
        <Arrival
          itinerary={itinerary as SolvedTrip}
          baseAt={baseAt}
          plotCenteredRef={plotCenteredRef}
          plotScrollLeftRef={plotScrollLeftRef}
          animate={animatePlot}
          dimmed={dominated}
        />
      )
    )}
    {showDirections && open === "directions" && <Directions trip={itinerary.trip} />}
  </>;
};

export default Itinerary;
