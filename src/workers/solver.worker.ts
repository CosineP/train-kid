import { arrivalTimes, arrivalProbs, leaveBy } from '../../model/solver';
import type { Exp } from '../../model/solvers/common';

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

self.onmessage = async (e: MessageEvent<SolverRequest>) => {
  const request = e.data;
  
  try {
    if (request.type === 'arrivalTimes') {
      const start = new Date(request.start);
      const result = arrivalTimes(request.exp, start);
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
      const result = arrivalProbs(request.exp, now, arrival);
      const response: ArrivalProbsResponse = {
        type: 'arrivalProbs',
        id: request.id,
        result: result.map(([date, prob]) => [date.toISOString(), prob]),
      };
      self.postMessage(response);
    } else if (request.type === 'leaveBy') {
      const now = new Date(request.now);
      const result = leaveBy(request.exp, now, request.n);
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

