import Arrival from "../viz/Arrival";
import Departure from "../viz/Departure";
import Expandable from "./Expandable";
import Directions from "./Directions";
import { SolvedTrip } from "../../model";
import { Exp } from "../../model/trips/syntax";

type DepartureData = {
  name: string;
  samples: [Date, number][];
  dominator: boolean;
  trip: Exp;
};

type ItineraryProps = {
  itinerary: DepartureData | SolvedTrip;
  knownArrival: boolean;
  at: Date;
};

const Itinerary = ({ itinerary, knownArrival, at }: ItineraryProps) => {
  return (
    <div>
      <h2>{itinerary.name}</h2>
      <Expandable name="Plot">
        {knownArrival ? (
          <Departure itinerary={itinerary as DepartureData} />
        ) : (
          <Arrival itinerary={itinerary as SolvedTrip} at={at} />
        )}
      </Expandable>
      <Expandable name="Directions">
        <Directions trip={itinerary.trip} />
      </Expandable>
    </div>
  );
};

export default Itinerary;

