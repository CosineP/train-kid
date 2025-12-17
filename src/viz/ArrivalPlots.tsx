import QDP from './QDP.tsx';
import { describe } from '../../model/analysis/index.ts';
import { SolvedTrip } from '../../model/index.ts';
import { bucketsFor } from './arrival-plots';
import { zip } from '../../model/util.ts';

const ArrivalPlots = ({ trips, startAt }:
    { trips: SolvedTrip[], startAt: Date }) => {
  const { height, buckets } = bucketsFor(trips, startAt);
  const errorMessage = (trip: SolvedTrip) =>
    `${Math.floor(trip.errors * 50)} dots are missing because of a hard-to-predict connection :(`;
  return zip(trips, buckets).map(([trip, buckets]) =>
    <div className="plot" key={trip.name}>
      <div>
        <h2 className="floating">{trip.name}</h2>
      </div>
      <QDP
        scale={height}
        buckets={buckets}
        leaveBy={trip.leaveBy}
        startAt={startAt} />
      <pre>{trip.leaveBy?.toISOString()}</pre>
      {/* TODO: QDP should accept data, not strings. Ew. And then,
      I would like the description to be rendered in the svg, in the right
      position, with a little line indicating it. */}
      <div>
        <p className="floating">{describe(trip)}</p>
      </div>
      {/* Would prefer to not have such errors, and if they are
      inevitable, would prefer to viz them */}
      {trip.errors >= .04 ? <pre>{errorMessage(trip)}</pre> : null}
    </div>);
};

export default ArrivalPlots;

