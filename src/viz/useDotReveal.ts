import { useEffect, useState } from 'react';
import { QdpQuantSlot, seededShuffle } from './qdp-dots';

/** key → stack row from the bottom (0 = lowest dot in the column). */
export type VisibleDots = Map<string, number>;

function allVisible(slots: QdpQuantSlot[]): VisibleDots {
  return new Map(slots.map(s => [s.key, s.slotInBucket]));
}

export function useDotReveal(
  slots: QdpQuantSlot[],
  animate: boolean,
  seed: string | number,
  durationMs: number,
): VisibleDots {
  const allKeys = slots.map(s => s.key).join('\0');

  const [visible, setVisible] = useState<VisibleDots>(() =>
    animate ? new Map() : allVisible(slots),
  );

  useEffect(() => {
    if (!animate) {
      setVisible(allVisible(slots));
      return;
    }

    setVisible(new Map());
    if (slots.length === 0) return;

    const ordered = seededShuffle(slots, seed);
    const stepMs = durationMs / ordered.length;
    const revealedPerBucket = new Map<number, number>();
    const timeouts = ordered.map((slot, i) =>
      setTimeout(() => {
        const displayStackIndex = revealedPerBucket.get(slot.bucketIndex) ?? 0;
        revealedPerBucket.set(slot.bucketIndex, displayStackIndex + 1);
        setVisible(prev => new Map(prev).set(slot.key, displayStackIndex));
      }, i * stepMs),
    );

    return () => timeouts.forEach(clearTimeout);
  }, [animate, seed, durationMs, allKeys]);

  return visible;
}
