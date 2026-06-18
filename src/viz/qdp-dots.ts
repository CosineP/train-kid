import { CELL_SIZE, MARGIN } from './TimeAxis';

export const DOT_REVEAL_DURATION_MS = 500;

export type QdpQuantSlot = {
  key: string;
  bucketIndex: number;
  /** Stable index within this bucket (0 = bottom when fully shown). */
  slotInBucket: number;
};

/** key → stack row from the bottom (0 = lowest dot in the column). */
export type VisibleDots = Map<string, number>;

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

const MINUTE_MS = 60000;

export function bucketTime(firstMinute: Date, bucketIndex: number): Date {
  return new Date(firstMinute.getTime() + bucketIndex * MINUTE_MS);
}

/** Bottom-up stacks from an explicit reveal sequence (used by the tutorial). */
export function visibleFromOrderedKeys(
  slots: QdpQuantSlot[],
  orderedKeys: string[],
): VisibleDots {
  const slotByKey = new Map(slots.map(s => [s.key, s]));
  const revealedPerBucket = new Map<number, number>();
  const visible: VisibleDots = new Map();

  for (const key of orderedKeys) {
    const slot = slotByKey.get(key);
    if (!slot) continue;
    const displayStackIndex = revealedPerBucket.get(slot.bucketIndex) ?? 0;
    revealedPerBucket.set(slot.bucketIndex, displayStackIndex + 1);
    visible.set(key, displayStackIndex);
  }

  return visible;
}

function keyBucket(key: string): number {
  return Number(key.split('-')[0]);
}

function swapKeys(order: string[], i: number, j: number): void {
  [order[i], order[j]] = [order[j], order[i]];
}

/** Random dot order with the first three slots adjusted for the tutorial narrative. */
export function buildTutorialOrder(buckets: number[], seed: string | number): string[] {
  const allKeys = buildQuantSlots(buckets).map(s => s.key);
  const order = seededShuffle(allKeys, seed);

  const b1 = keyBucket(order[0]);

  const i2 = order.findIndex((k, i) =>
    i >= 1 && keyBucket(k) !== b1 && buckets[keyBucket(k)] >= 2,
  );
  if (i2 === -1) throw new Error('tutorial: no valid second dot');
  swapKeys(order, 1, i2);

  const b2 = keyBucket(order[1]);
  const i3 = order.findIndex((k, i) => i >= 2 && keyBucket(k) === b2);
  if (i3 === -1) throw new Error('tutorial: no valid third dot');
  swapKeys(order, 2, i3);

  return order;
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
