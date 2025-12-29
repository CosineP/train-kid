import { getPrimaryColor } from '../util';
import { timeOnly } from '../../model/util';
import React from 'react';

type TimeAxisProps = {
  firstMinute: Date;
  count: number;
  height: number;
};

const MINUTE_MS = 60000;
export const CELL_SIZE = 8;
export const MARGIN = { top: 0, bottom: 42, left: 35 };
const formatTime12Hour = (d: Date): string => timeOnly(d);

const TimeAxis = React.memo(({ firstMinute, count, height }: TimeAxisProps) => {
  const firstMs = firstMinute.getTime();

  let lastTick = '';
  const ticks: { index: number; label: string }[] = [];
  for (let index = 0; index < count; index++) {
    const label = formatTime12Hour(new Date(firstMs + index * MINUTE_MS));
    if (label !== lastTick && (label[label.length - 1] === '0' || label[label.length - 1] === '5')) {
      ticks.push({ index, label });
    }
    lastTick = label;
  }

  return (
    <g>
      {ticks.map(({ index, label }) => {
        const x = index * CELL_SIZE + CELL_SIZE / 2 + MARGIN.left;
        const y = height + MARGIN.top + 12;
        return (
          <g key={`${index}-${label}`}>
            <line
              x1={x}
              x2={x}
              y1={MARGIN.top}
              y2={height + MARGIN.top}
              stroke={getPrimaryColor()}
              strokeWidth={1.5}
            />
            <text
              x={x}
              y={y}
              transform={`rotate(-45, ${x}, ${y})`}
              textAnchor="end"
              fill={getPrimaryColor()}
              style={{ fontSize: '1em', fontWeight: 'bold' }}
            >
              {label}
            </text>
          </g>
        );
      })}
    </g>
  );
});

export default TimeAxis;
