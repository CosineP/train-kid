import { CELL_SIZE, MARGIN } from './TimeAxis';

export const DOT_REVEAL_DURATION_MS = 500;

export type QdpQuantSlot = {
  key: string;
  bucketIndex: number;
  /** Stable index within this bucket (0 = bottom when fully shown). */
  slotInBucket: number;
};

export function buildQuantSlots(buckets: number[]): QdpQuantSlot[] {
  return buckets.flatMap((count, bucketIndex) =>
    Array.from({ length: count }, (_, slotInBucket) => ({
      key: `${bucketIndex}-${slotInBucket}`,
      bucketIndex,
      slotInBucket,
    }))
  );
}

/** First N quant slots in stable bucket order — prefixes are shared across counts. */
export function subsetQuantSlots(slots: QdpQuantSlot[], count?: number): QdpQuantSlot[] {
  if (count === undefined || count >= slots.length) return slots;
  return slots.slice(0, count);
}

export function slotPosition(
  bucketIndex: number,
  displayStackIndex: number,
  scale: number,
): { cx: number; cy: number } {
  return {
    cx: bucketIndex * CELL_SIZE + CELL_SIZE / 2 + MARGIN.left,
    cy: (scale - 1 - displayStackIndex) * CELL_SIZE + CELL_SIZE / 2 + MARGIN.top,
  };
}

export function defaultQdpSeed(buckets: number[]): string {
  return buckets.join(',');
}

function hashSeed(seed: string | number): number {
  const s = String(seed);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle<T>(items: T[], seed: string | number): T[] {
  const rng = mulberry32(hashSeed(seed));
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
