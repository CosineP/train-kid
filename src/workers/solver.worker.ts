import { arrivalTimes, arrivalProbs } from '../../model/solver';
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

type SolverRequest = ArrivalTimesRequest | ArrivalProbsRequest;

type ArrivalTimesResponse = {
  type: 'arrivalTimes';
  id: string;
  result: { samples: string[]; errors: number; name: string }; // dates as ISO strings
};

type ArrivalProbsResponse = {
  type: 'arrivalProbs';
  id: string;
  result: [string, number][]; // dates as ISO strings
};

type SolverResponse = ArrivalTimesResponse | ArrivalProbsResponse | { type: 'error'; id: string; error: string };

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

