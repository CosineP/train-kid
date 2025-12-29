import React, { useId } from 'react';
import { msRoundedToMin } from '../../model/util';
import TimeAxis, { CELL_SIZE, MARGIN } from './TimeAxis';

interface QuantileDotPlotProps {
  firstMinute: Date;
  buckets: number[];
  scale: number;
  leaveBy: Date | null;
}

const MINUTE_MS = 60000;

const QuantileDotPlot: React.FC<QuantileDotPlotProps> = ({ firstMinute, buckets, scale, leaveBy }) => {
  const height = CELL_SIZE * scale;
  const width = CELL_SIZE * buckets.length;
  const filterId = useId();

  const dots = buckets.flatMap((count, i) =>
    Array.from({ length: count }, (_, j) => ({
      key: `${i}-${j}`,
      cx: i * CELL_SIZE + CELL_SIZE / 2 + MARGIN.left,
      cy: (scale - 1 - j) * CELL_SIZE + CELL_SIZE / 2 + MARGIN.top,
    }))
  );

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
        {dots.map(({ key, cx, cy }) => (
          <circle key={key} cx={cx} cy={cy} r={CELL_SIZE * 0.45} fill="pink" />
        ))}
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
