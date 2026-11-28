import QdpPlot from './QdpPlot.tsx';
import { SolvedTrip } from '../../model/index.ts';
import { bucketsFor } from './arrival-plots';
import { zip } from '../../model/util.ts';
import React, { useLayoutEffect, useRef, type MutableRefObject } from 'react';
import {
  centerPeakInScrollContainer,
  peakIndexForBuckets,
  restoreScrollInContainer,
} from './plot-scroll';

const ArrivalPlots = ({ trips, startAt, plotCenteredRef, plotScrollLeftRef, animate = false, dimmed = false }:
    { trips: SolvedTrip[], startAt: Date, plotCenteredRef: MutableRefObject<boolean>,
      plotScrollLeftRef: MutableRefObject<number>, animate?: boolean, dimmed?: boolean }) => {
  const dimStyle = dimmed ? { opacity: 0.8 } : undefined;
  const { height, buckets } = bucketsFor(trips, startAt);
  const firstPlotSvgRef = useRef<SVGSVGElement | null>(null);
  const firstBuckets = buckets[0]?.buckets ?? [];
  const peakIndex = peakIndexForBuckets(firstBuckets);

  useLayoutEffect(() => {
    if (peakIndex < 0) return;
    const svg = firstPlotSvgRef.current;
    if (!svg) return;

    if (!plotCenteredRef.current) {
      const root = document.getElementById('root');
      if (root) centerPeakInScrollContainer(svg, root, peakIndex);
      plotCenteredRef.current = true;
      if (root && root.scrollWidth > root.clientWidth) {
        plotScrollLeftRef.current = root.scrollLeft;
      }
    } else {
      const root = document.getElementById('root');
      if (root) restoreScrollInContainer(root, plotScrollLeftRef.current);
    }
  }, [peakIndex, plotCenteredRef, plotScrollLeftRef, startAt.getTime(), trips.length]);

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
        svgRef={i === 0 ? firstPlotSvgRef : undefined}
      />
      {/* Would prefer to not have such errors, and if they are
      inevitable, would prefer to viz them */}
      {trip.errors >= .04 ? <pre className="set-in" style={dimStyle}>{errorMessage(trip)}</pre> : null}
    </React.Fragment>);
};

export default ArrivalPlots;
