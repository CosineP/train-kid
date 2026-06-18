import React, { useId, useMemo, type Ref } from 'react';
import { msRoundedToMin } from '../../model/util';
import TimeAxis, { CELL_SIZE, MARGIN } from './TimeAxis';
import {
  buildQuantSlots,
  defaultQdpSeed,
  DOT_REVEAL_DURATION_MS,
  slotPosition,
  subsetQuantSlots,
  visibleFromOrderedKeys,
} from './qdp-dots';
import { useDotReveal } from './useDotReveal';

interface QuantileDotPlotProps {
  firstMinute: Date;
  buckets: number[];
  scale: number;
  leaveBy: Date | null;
  /** Play the one-by-one reveal when true (typically only on first open). */
  animate?: boolean;
  /** Shared seed for deterministic reveal order across dot counts. */
  seed?: string | number;
  /** Show only the first N quant slots (stable prefix of the full set). */
  visibleDotCount?: number;
  /** Explicit slot keys to show, bottom-up within each bucket (overrides animate/count). */
  orderedVisibleKeys?: string[];
  svgRef?: Ref<SVGSVGElement>;
}

const MINUTE_MS = 60000;

const QuantileDotPlot: React.FC<QuantileDotPlotProps> = ({
  firstMinute,
  buckets,
  scale,
  leaveBy,
  animate = false,
  seed,
  visibleDotCount,
  orderedVisibleKeys,
  svgRef,
}) => {
  const height = CELL_SIZE * scale;
  const width = CELL_SIZE * buckets.length;
  const filterId = useId();

  const allSlots = useMemo(() => buildQuantSlots(buckets), [buckets]);
  const slots = useMemo(
    () => subsetQuantSlots(allSlots, visibleDotCount),
    [allSlots, visibleDotCount],
  );
  const slotByKey = useMemo(
    () => new Map(allSlots.map(s => [s.key, s])),
    [allSlots],
  );
  const revealSeed = seed ?? defaultQdpSeed(buckets);
  const animatedVisible = useDotReveal(
    slots,
    animate && !orderedVisibleKeys,
    revealSeed,
    DOT_REVEAL_DURATION_MS,
  );
  const staticVisible = useMemo(
    () => orderedVisibleKeys
      ? visibleFromOrderedKeys(allSlots, orderedVisibleKeys)
      : null,
    [allSlots, orderedVisibleKeys],
  );
  const visible = staticVisible ?? animatedVisible;

  const leaveByX = (() => {
    if (!leaveBy) return null;
    const startMs = msRoundedToMin(firstMinute);
    const leaveByIndex = Math.floor((msRoundedToMin(leaveBy) - startMs) / MINUTE_MS);
    return leaveByIndex >= 0
      ? leaveByIndex * CELL_SIZE + CELL_SIZE / 2 + MARGIN.left
      : null;
  })();

  return (
    <svg
      ref={svgRef}
      width={width + MARGIN.left}
      height={height + MARGIN.top + MARGIN.bottom}
      style={{ background: 'transparent' }}
      filter={`url(#${filterId}-glow)`}
    >
      <defs>
        <filter id={`${filterId}-glow`}>
          <feGaussianBlur stdDeviation={4} result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {buckets.length > 0 && (
        <TimeAxis
          firstMinute={firstMinute}
          count={buckets.length}
          height={height}
        />
      )}

      <g>
        {[...visible.entries()].map(([key, displayStackIndex]) => {
          const slot = slotByKey.get(key);
          if (!slot) return null;
          const { cx, cy } = slotPosition(slot.bucketIndex, displayStackIndex, scale);
          return (
            <circle
              key={key}
              cx={cx}
              cy={cy}
              r={CELL_SIZE * 0.45}
              fill="pink"
            />
          );
        })}
      </g>

      {leaveByX !== null && (
        <line
          x1={leaveByX}
          x2={leaveByX}
          y1={MARGIN.top}
          y2={height + MARGIN.top}
          stroke="#96ffaf"
          strokeWidth={1}
        />
      )}
    </svg>
  );
};

export default QuantileDotPlot;
