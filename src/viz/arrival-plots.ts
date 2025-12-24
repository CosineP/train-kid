import React from 'react';
import QDP from './QDP.tsx';
import { msRoundedToMin, memo, minsRange, timeOnly } from '../../model/util';
import { describe } from '../../model/analysis/index.ts';
import { Itinerary } from '@opentripplanner/types';
import { SolvedTrip } from '../../model/index.ts';

export type ArrivalsData = { samples: Date[], errors: number, name: string }
interface PlotsProps {
  trips: ArrivalsData[]; // Array of time values
  startAt: Date; // Start the plot further to the left. This is usually "now"
}

// For some reason this is CRAZY slow.
// Rather than accepting a date, I accept a number to memoize more work.
const formatTime12Hour = memo((time: number): string =>
  timeOnly(new Date(time)));

export function bucketTimesByMinute(startTime: Date, endTime: Date, times: Date[]): [string, number][] {
  // Prepare buckets
  const buckets = new Map<number, number>();
  
  for (const time of minsRange(startTime, endTime)) {
    buckets.set(time.getTime(), 0);
  }

  // Populate the buckets
  for (const time of times) {
    const min = msRoundedToMin(time);
    if (buckets.has(min)) {
      buckets.set(min, buckets.get(min)! + 1);
    }
  }

  // Format the keys
  return Array.from(buckets.entries()).map(([k, v]) =>
    [formatTime12Hour(k), v]);
}

export const bucketsFor = (trips: SolvedTrip[], startAt: Date) => {
  // Prepare data by bucketing times by minute
  const allSamples = trips.flatMap((t: ArrivalsData) => t.samples);
  // Bro... IDK why I need to add the minute, but NaN is happening :(
  const endTime = new Date(Math.max(...allSamples.map(t => t.getTime()))
    + 60 * 1000);
  const buckets = trips.map((trip) =>
    bucketTimesByMinute(startAt, endTime, trip.samples));
  const height = Math.max(
    ...buckets.flatMap(buckets => buckets.map(([_, count]) => count)));
  return { height, buckets }
};

