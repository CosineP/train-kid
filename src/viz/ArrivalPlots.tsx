import QdpPlot from './QdpPlot.tsx';
import { SolvedTrip } from '../../model/index.ts';
import { bucketsFor, peakBucketIndex } from './arrival-plots';
import { zip } from '../../model/util.ts';
import React, { useLayoutEffect, useRef, type MutableRefObject } from 'react';
import { CELL_SIZE, MARGIN } from './TimeAxis';

function centerPeakInRoot(svg: SVGSVGElement, peakIndex: number) {
  const root = document.getElementById('root');
  if (!root) return;

  const peakX = peakIndex * CELL_SIZE + CELL_SIZE / 2 + MARGIN.left;
  const svgRect = svg.getBoundingClientRect();
  const rootRect = root.getBoundingClientRect();
  const peakPageX = svgRect.left + peakX;
  const targetScrollLeft = root.scrollLeft + (peakPageX - rootRect.left) - rootRect.width / 2;
  const maxScrollLeft = root.scrollWidth - root.clientWidth;

  root.scrollLeft = Math.min(Math.max(0, targetScrollLeft), maxScrollLeft);
}

function restoreScrollInRoot(scrollLeft: number) {
  const root = document.getElementById('root');
  if (!root) return;
  const maxScrollLeft = root.scrollWidth - root.clientWidth;
  root.scrollLeft = Math.min(Math.max(0, scrollLeft), maxScrollLeft);
}

const ArrivalPlots = ({ trips, startAt, plotCenteredRef, plotScrollLeftRef, animate = false, dimmed = false }:
    { trips: SolvedTrip[], startAt: Date, plotCenteredRef: MutableRefObject<boolean>,
      plotScrollLeftRef: MutableRefObject<number>, animate?: boolean, dimmed?: boolean }) => {
  const dimStyle = dimmed ? { opacity: 0.8 } : undefined;
  const { height, buckets } = bucketsFor(trips, startAt);
  const firstPlotSvgRef = useRef<SVGSVGElement | null>(null);
  const firstBuckets = buckets[0]?.buckets ?? [];
  const peakIndex = firstBuckets.length > 0 ? peakBucketIndex(firstBuckets) : -1;

  useLayoutEffect(() => {
    if (peakIndex < 0) return;
    const svg = firstPlotSvgRef.current;
    if (!svg) return;

    if (!plotCenteredRef.current) {
      centerPeakInRoot(svg, peakIndex);
      plotCenteredRef.current = true;
      const root = document.getElementById('root');
      if (root && root.scrollWidth > root.clientWidth) {
        plotScrollLeftRef.current = root.scrollLeft;
      }
    } else {
      restoreScrollInRoot(plotScrollLeftRef.current);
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
