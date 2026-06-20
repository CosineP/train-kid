import { useEffect, useState, type MutableRefObject } from "react";
import ArrivalPlots from "./ArrivalPlots";
import { sortedByArrival } from "../../model/analysis";
import { SolvedTrip } from "../../model";

const Arrival = ({ itinerary, baseAt, plotCenteredRef, plotScrollLeftRef, animate = false, dimmed = false }: {
  itinerary: SolvedTrip;
  baseAt: Date;
  plotCenteredRef: MutableRefObject<boolean>;
  plotScrollLeftRef: MutableRefObject<number>;
  animate?: boolean;
  dimmed?: boolean;
}) => {
  const [sorted, setSorted] = useState<SolvedTrip[]>([]);

  useEffect(() => {
    // sortedByArrival expects an array, so we pass a singleton
    const sortedTrips = sortedByArrival([itinerary]);
    setSorted(sortedTrips);
  }, [itinerary]);

  return (
    <ArrivalPlots
      trips={sorted}
      startAt={baseAt}
      plotCenteredRef={plotCenteredRef}
      plotScrollLeftRef={plotScrollLeftRef}
      animate={animate}
      dimmed={dimmed}
    />
  );
};

export default Arrival;

