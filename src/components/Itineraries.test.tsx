import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const predictiveCalls = vi.hoisted(() => [] as any[]);

vi.mock('../planning/planning', () => ({
  isWalkOnlyItinerary: (itinerary: any) =>
    itinerary.legs.length > 0 && itinerary.legs.every((leg: any) => leg.mode === 'WALK'),
  walkingMinutes: (itinerary: any) =>
    Math.round(itinerary.legs.reduce((total: number, leg: any) => total + leg.duration, 0) / 60),
  predictivePlan: vi.fn((_from, _to, _at, then, done, error) => {
    const call = { then, done, error };
    predictiveCalls.push(call);
  }),
}));

vi.mock('../../model', () => ({
  prepareTripEvaluation: vi.fn(() => Promise.resolve({
    name: 'test',
    enriched: {},
    grounded: {},
  })),
  computeTripArrivalTimes: vi.fn(() => Promise.resolve({ name: 'test', trip: {}, dominated: false })),
}));

vi.mock('../../model/analysis', () => ({
  arrivalsWithDominators: vi.fn((trips: any[]) => trips),
  sortedByArrival: vi.fn((trips: any[]) => trips),
  departuresWithDominators: vi.fn((trips: any[]) => trips),
}));

vi.mock('../workers/solverWorker', () => ({
  arrivalProbs: vi.fn(() => Promise.resolve([])),
}));

vi.mock('./Expandable', () => ({ default: ({ children }: any) => <div>{children}</div> }));
vi.mock('./Itinerary', () => ({ default: () => <div>Itinerary</div> }));
vi.mock('../../model/util', () => ({
  fromMins: (v: number) => new Date(v),
  mins: () => 0,
}));

import Itineraries from './Itineraries';
import { prepareTripEvaluation } from '../../model';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe('Itineraries request races', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    predictiveCalls.length = 0;
    vi.mocked(prepareTripEvaluation).mockClear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true })));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  test('a stale remote plan completion does not clear or block the new plan', async () => {
    const oldFrom = { name: 'Old From', lat: 42.1, lon: -71.1 };
    const oldTo = { name: 'Old To', lat: 42.2, lon: -71.2 };
    const newFrom = { name: 'New From', lat: 42.3, lon: -71.3 };

    const render = (from: typeof oldFrom, to: typeof oldTo) => {
      root.render(
        <Itineraries
          from={from}
          to={to}
          baseAt={new Date(2025, 0, 1)}
          atOffset={0}
        />,
      );
    };

    await act(async () => render(oldFrom, oldTo));
    expect(predictiveCalls).toHaveLength(1);

    await act(async () => predictiveCalls[0].then([{ legs: [] }]));

    await act(async () => {
      render(newFrom, oldTo);
    });
    expect(predictiveCalls).toHaveLength(2);

    await act(async () => predictiveCalls[1].then([{ legs: [] }]));

    // The old request completing now must not affect the loading state of the new request.
    await act(async () => predictiveCalls[0].done());
    expect(container.textContent).toContain('⌛');

    // Completing the active request should end loading.
    await act(async () => predictiveCalls[1].done());
    expect(container.textContent).not.toContain('⌛');
  });

  test('shows no-route copy when OTP returns an empty plan', async () => {
    const from = { name: 'From', lat: 42.1, lon: -71.1 };
    const to = { name: 'To', lat: 42.2, lon: -71.2 };

    await act(async () => root.render(
      <Itineraries from={from} to={to} baseAt={new Date(2025, 0, 1)} atOffset={0} />,
    ));
    await act(async () => predictiveCalls[0].then([]));
    await act(async () => predictiveCalls[0].done());

    expect(container.textContent).toContain("You can't get there from here.");
  });

  test('shows walking directions and duration for a walking-only plan', async () => {
    const from = { name: 'From', lat: 42.1, lon: -71.1 };
    const to = { name: 'To', lat: 42.2, lon: -71.2 };

    await act(async () => root.render(
      <Itineraries from={from} to={to} baseAt={new Date(2025, 0, 1)} atOffset={0} />,
    ));
    await act(async () => predictiveCalls[0].then([{
      legs: [{ mode: 'WALK', duration: 15 * 60 }],
    }]));
    await act(async () => predictiveCalls[0].done());

    expect(container.textContent).toContain('Just friggin walk there, bud (15 mins).');
  });

  test('filters walking-only itineraries from a mixed plan', async () => {
    const from = { name: 'From', lat: 42.1, lon: -71.1 };
    const to = { name: 'To', lat: 42.2, lon: -71.2 };

    await act(async () => root.render(
      <Itineraries from={from} to={to} baseAt={new Date(2025, 0, 1)} atOffset={0} />,
    ));
    await act(async () => predictiveCalls[0].then([
      { legs: [{ mode: 'WALK', duration: 15 * 60 }] },
      { legs: [{ mode: 'BUS', duration: 300 }] },
    ]));

    expect(vi.mocked(prepareTripEvaluation)).toHaveBeenCalledTimes(1);
  });
});
