import { tripSummary } from "../../model/analysis";
import { Exp } from "../../model/trips/syntax";

const Directions = ({ trip }: { trip: Exp }) => {
  return <p className="set-in">{tripSummary(trip.steps)}</p>;
};

export default Directions;

