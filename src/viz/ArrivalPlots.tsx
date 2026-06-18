import QdpPlot from './QdpPlot.tsx';
import { SolvedTrip } from '../../model/index.ts';
import { bucketsFor } from './arrival-plots';
import { zip } from '../../model/util.ts';
import React from 'react';

const ArrivalPlots = ({ trips, startAt, animate = false, dimmed = false }:
    { trips: SolvedTrip[], startAt: Date, animate?: boolean, dimmed?: boolean }) => {
  const dimStyle = dimmed ? { opacity: 0.8 } : undefined;
  const { height, buckets } = bucketsFor(trips, startAt);
  const errorMessage = (trip: SolvedTrip) =>
    `${Math.floor(trip.errors * 50)} dots are missing because of a hard-to-predict connection :(`;
  return zip(trips, buckets).map(([trip, buckets], i) =>
    <React.Fragment key={`Arr ${trip.name} ${i}`}>
      <QdpPlot
        scale={Math.max(height, 12)}
        firstMinute={buckets.firstMinute}
        buckets={buckets.buckets}
        leaveBy={trip.leaveBy}
        animate={animate}
        dimmed={dimmed}
      />
      {/* Would prefer to not have such errors, and if they are
      inevitable, would prefer to viz them */}
      {trip.errors >= .04 ? <pre className="set-in" style={dimStyle}>{errorMessage(trip)}</pre> : null}
    </React.Fragment>);
};

export default ArrivalPlots;
