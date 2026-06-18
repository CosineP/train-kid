import { timeOnly } from '../../model/util';
import {
  bucketTime,
  buildTutorialOrder,
  defaultQdpSeed,
} from './qdp-dots';

export type QdpPlotData = {
  firstMinute: Date;
  buckets: number[];
  scale: number;
  leaveBy: Date | null;
};

const STEP_DOT_COUNTS = [50, 1, 2, 3, 15, 50] as const;

export type TutorialStep = {
  dotCount: number;
  text: string;
  orderedKeys: string[];
};

function slotKeyBucket(key: string): number {
  return Number(key.split('-')[0]);
}

function timeAt(firstMinute: Date, bucketIndex: number): string {
  return timeOnly(bucketTime(firstMinute, bucketIndex));
}

function buildSteps(
  firstMinute: Date,
  order: string[],
  total: number,
): TutorialStep[] {
  const b1 = slotKeyBucket(order[0]);
  const b2 = slotKeyBucket(order[1]);
  const b3 = slotKeyBucket(order[2]);
  const t1 = timeAt(firstMinute, b1);
  const t2 = timeAt(firstMinute, b2);
  const t3 = timeAt(firstMinute, b3);
  const secondPlacement = b2 !== b1
    ? `further ${b2 < b1 ? 'left' : 'right'} over the part representing ${t2}`
    : `stacked above the first over the part representing ${t2}`;

  const texts = [
    'Train Kid imagined taking your trip 50 times, taking into account real MBTA delays and errors, before she told you when she thought you\'d arrive. Let me teach you how to understand this plot she made...',
    `Here's the first trip Train Kid imagined. She arrived at ${t1}. The pink dot is over the part of the chart representing ${t1}.`,
    `Here's the second trip Train Kid imagined. But this time she arrived at ${t2}. So now there's a second pink dot ${secondPlacement}.`,
    `Here's the third trip Train Kid imagined. It ALSO arrived at ${t3}, so it stacks on top of the old one.`,
    'Each dot represents the time Train Kid arrived in one trip that she imagined. So if there are more dots, that arrival time is more likely.',
    "Look at where there a lot of dots, and where the earliest and latest dots are, to get a good idea of how your trip will go!"
  ];

  return STEP_DOT_COUNTS.map((dotCount, i) => {
    const count = Math.min(dotCount, total);
    return {
      dotCount: count,
      text: texts[i],
      orderedKeys: order.slice(0, count),
    };
  });
}

export function tutorialStepsFor(plot: QdpPlotData): TutorialStep[] {
  const total = plot.buckets.reduce((a, b) => a + b, 0);
  const seed = defaultQdpSeed(plot.buckets);
  const order = buildTutorialOrder(plot.buckets, seed);
  return buildSteps(plot.firstMinute, order, total);
}

export const TUTORIAL_STEP_COUNT = STEP_DOT_COUNTS.length;
