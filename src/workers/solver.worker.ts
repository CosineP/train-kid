import { arrivalTimes, arrivalProbs, leaveBy } from '../../model/solver';
import { PMF } from '../../model/pmf';
import type { Exp, Pred, Step } from '../../model/trips/syntax';

type ArrivalTimesRequest = {
  type: 'arrivalTimes';
  id: string;
  exp: Exp;
  start: string; // ISO string
};

type ArrivalProbsRequest = {
  type: 'arrivalProbs';
  id: string;
  exp: Exp;
  now: string; // ISO string
  arrival: string; // ISO string
};

type LeaveByRequest = {
  type: 'leaveBy';
  id: string;
  exp: Exp;
  now: string; // ISO string
  n: number;
};

type SolverRequest = ArrivalTimesRequest | ArrivalProbsRequest | LeaveByRequest;

type ArrivalTimesResponse = {
  type: 'arrivalTimes';
  id: string;
  result: { samples: string[]; errors: number; name: string; leaveBy: string | null }; // dates as ISO strings
};

type ArrivalProbsResponse = {
  type: 'arrivalProbs';
  id: string;
  result: [string, number][]; // dates as ISO strings
};

type LeaveByResponse = {
  type: 'leaveBy';
  id: string;
  result: string | null; // date as ISO string or null
};

type SolverResponse = ArrivalTimesResponse | ArrivalProbsResponse | LeaveByResponse | { type: 'error'; id: string; error: string };

const revivePMF = (pmf: PMF | undefined): PMF | undefined => {
  if (!pmf) return pmf;
  return pmf instanceof PMF
    ? pmf
    // Structured cloning strips the prototype; rebuild it.
    : new PMF(new Int32Array(pmf.support), new Float32Array(pmf.ps));
};

const revivePred = (pred: Pred): Pred => ({
  ...pred,
  D: revivePMF(pred.D),
  A: revivePMF(pred.A),
});

const reviveStep = (step: Step): Step => {
  if (step.kind === 'walk') return step;
  return {
    ...step,
    preds: step.preds?.map(revivePred),
    extendPMF: revivePMF(step.extendPMF),
    marginalPMF: revivePMF(step.marginalPMF),
  };
};

const reviveExp = (exp: Exp): Exp => {
  switch (exp.kind) {
    case 'seq':
      return { kind: 'seq', steps: exp.steps.map(reviveStep) };
  }
};

self.onmessage = async (e: MessageEvent<SolverRequest>) => {
  const request = e.data;
  
  try {
    if (request.type === 'arrivalTimes') {
      const start = new Date(request.start);
      const result = arrivalTimes(reviveExp(request.exp), start);
      const response: ArrivalTimesResponse = {
        type: 'arrivalTimes',
        id: request.id,
        result: {
          samples: result.samples.map(d => d.toISOString()),
          errors: result.errors,
          name: result.name,
          leaveBy: result.leaveBy ? result.leaveBy.toISOString() : null,
        },
      };
      self.postMessage(response);
    } else if (request.type === 'arrivalProbs') {
      const now = new Date(request.now);
      const arrival = new Date(request.arrival);
      const result = arrivalProbs(reviveExp(request.exp), now, arrival);
      const response: ArrivalProbsResponse = {
        type: 'arrivalProbs',
        id: request.id,
        result: result.map(([date, prob]) => [date.toISOString(), prob]),
      };
      self.postMessage(response);
    } else if (request.type === 'leaveBy') {
      const now = new Date(request.now);
      const result = leaveBy(reviveExp(request.exp), now, request.n);
      const response: LeaveByResponse = {
        type: 'leaveBy',
        id: request.id,
        result: result ? result.toISOString() : null,
      };
      self.postMessage(response);
    }
  } catch (error) {
    const response: SolverResponse = {
      type: 'error',
      id: request.id,
      error: error instanceof Error ? error.message : String(error),
    };
    self.postMessage(response);
  }
};
