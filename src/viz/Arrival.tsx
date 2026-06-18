import { useEffect, useState } from "react";
import ArrivalPlots from "./ArrivalPlots";
import { sortedByArrival } from "../../model/analysis";
import { SolvedTrip } from "../../model";

const Arrival = ({ itinerary, baseAt, animate = false, dimmed = false }: {
  itinerary: SolvedTrip;
  baseAt: Date;
  animate?: boolean;
  dimmed?: boolean;
}) => {
  const [sorted, setSorted] = useState<SolvedTrip[]>([]);

  useEffect(() => {
    // sortedByArrival expects an array, so we pass a singleton
    const sortedTrips = sortedByArrival([itinerary]);
    setSorted(sortedTrips);
  }, [itinerary]);

  return <ArrivalPlots trips={sorted} startAt={baseAt} animate={animate} dimmed={dimmed} />;
};

export default Arrival;

