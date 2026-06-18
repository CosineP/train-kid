import { msRoundedToMin } from '../../model/util';
import { SolvedTrip } from '../../model/index.ts';

export type ArrivalsData = { samples: Date[], errors: number, name: string }
export type MinuteBuckets = { firstMinute: Date, buckets: number[] };

const MINUTE_MS = 60000;

/** Index of the bucket with the most samples (first wins on ties). */
export function peakBucketIndex(buckets: number[]): number {
  let max = 0;
  let maxIdx = 0;
  for (let i = 0; i < buckets.length; i++) {
    if (buckets[i] > max) {
      max = buckets[i];
      maxIdx = i;
    }
  }
  return maxIdx;
}

export function bucketTimesByMinute(startTime: Date, endTime: Date, times: Date[]): MinuteBuckets {
  // Work in milliseconds to avoid Date allocations while counting.
  const startMs = msRoundedToMin(startTime);
  const endMs = msRoundedToMin(endTime);
  const spanMs = endMs - startMs;

  if (!Number.isFinite(spanMs) || spanMs < 0) return { firstMinute: new Date(startMs), buckets: [] };

  const bucketCount = Math.floor(spanMs / MINUTE_MS) + 1;
  const counts = new Array<number>(bucketCount);
  for (let i = 0; i < bucketCount; i++) counts[i] = 0;

  for (let i = 0; i < times.length; i++) {
    const offset = msRoundedToMin(times[i]) - startMs;
    if (offset >= 0 && offset <= spanMs) {
      const bucketIdx = Math.floor(offset / MINUTE_MS);
      counts[bucketIdx] += 1;
    }
  }

  return { firstMinute: new Date(startMs), buckets: counts };
}

export const bucketsFor = (trips: SolvedTrip[], startAt: Date) => {
  // Prepare data by bucketing times by minute
  let maxSampleMs = -Infinity;
  for (let i = 0; i < trips.length; i++) {
    const samples = trips[i].samples;
    for (let j = 0; j < samples.length; j++) {
      const t = samples[j].getTime();
      if (t > maxSampleMs) maxSampleMs = t;
    }
  }

  if (!Number.isFinite(maxSampleMs)) {
    const firstMinute = new Date(msRoundedToMin(startAt));
    return { height: 0, buckets: trips.map(() => ({ firstMinute, buckets: [] as number[] })) };
  }

  const endTime = new Date(maxSampleMs + MINUTE_MS); // ensure last sample minute is included
  const buckets = new Array<MinuteBuckets>(trips.length);
  let height = 0;

  for (let i = 0; i < trips.length; i++) {
    const b = bucketTimesByMinute(startAt, endTime, trips[i].samples);
    buckets[i] = b;
    for (let j = 0; j < b.buckets.length; j++) {
      const count = b.buckets[j];
      if (count > height) height = count;
    }
  }

  return { height, buckets }
};
