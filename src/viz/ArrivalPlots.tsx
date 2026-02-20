import QDP from './QDP.tsx';
import { describe } from '../../model/analysis/index.ts';
import { SolvedTrip } from '../../model/index.ts';
import { bucketsFor } from './arrival-plots';
import { zip } from '../../model/util.ts';
import React from 'react';

const ArrivalPlots = ({ trips, startAt }:
    { trips: SolvedTrip[], startAt: Date }) => {
  const { height, buckets } = bucketsFor(trips, startAt);
  const errorMessage = (trip: SolvedTrip) =>
    `${Math.floor(trip.errors * 50)} dots are missing because of a hard-to-predict connection :(`;
  return zip(trips, buckets).map(([trip, buckets], i) =>
    <React.Fragment key={`Arr ${trip.name} ${i}`}>
      <h2 className="glowing set-in">{trip.name}</h2>
      <QDP
        scale={Math.max(height, 12)}
        firstMinute={buckets.firstMinute}
        buckets={buckets.buckets}
        leaveBy={trip.leaveBy} />
      {/* TODO: QDP should accept data, not strings. Ew. And then,
      I would like the description to be rendered in the svg, in the right
      position, with a little line indicating it. */}
      <p className="glowing set-in">{describe(trip)}</p>
      {/* Would prefer to not have such errors, and if they are
      inevitable, would prefer to viz them */}
      {trip.errors >= .04 ? <pre className="set-in">{errorMessage(trip)}</pre> : null}
    </React.Fragment>);
};

export default ArrivalPlots;
