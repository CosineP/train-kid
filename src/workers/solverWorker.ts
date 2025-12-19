import type { Exp } from '../../model/trips/syntax';
import * as directSolver from '../../model/solver';

type ArrivalTimesResult = { samples: Date[]; errors: number; name: string; leaveBy: Date | null };
type ArrivalProbsResult = [Date, number][];
type LeaveByResult = Date | null;

class SolverWorker {
  private worker: Worker;
  private pendingRequests = new Map<string, {
    resolve: (value: any) => void;
    reject: (error: Error) => void;
  }>();
  private requestIdCounter = 0;

  constructor() {
    // Vite handles worker imports
    this.worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e) => {
      const response = e.data;
      const pending = this.pendingRequests.get(response.id);
      if (!pending) {
        console.warn('Received response for unknown request:', response.id);
        return;
      }
      this.pendingRequests.delete(response.id);

      if (response.type === 'error') {
        pending.reject(new Error(response.error));
      } else if (response.type === 'arrivalTimes') {
        const result: ArrivalTimesResult = {
          samples: response.result.samples.map((s: string) => new Date(s)),
          errors: response.result.errors,
          name: response.result.name,
          leaveBy: response.result.leaveBy ? new Date(response.result.leaveBy) : null,
        };
        pending.resolve(result);
      } else if (response.type === 'arrivalProbs') {
        const result: ArrivalProbsResult = response.result.map((item: [string, number]) => {
          const [date, prob] = item;
          return [new Date(date), prob] as [Date, number];
        });
        pending.resolve(result);
      } else if (response.type === 'leaveBy') {
        const result: LeaveByResult = response.result ? new Date(response.result) : null;
        pending.resolve(result);
      }
    };

    this.worker.onerror = (error) => {
      console.error('Worker error:', error);
      // Reject all pending requests
      for (const [id, pending] of this.pendingRequests.entries()) {
        pending.reject(new Error(`Worker error: ${error.message || 'Unknown error'}`));
      }
      this.pendingRequests.clear();
    };
  }

  private generateId(): string {
    return `req_${this.requestIdCounter++}_${Date.now()}`;
  }

  async arrivalTimes(exp: Exp, start: Date): Promise<ArrivalTimesResult> {
    const id = this.generateId();
    return new Promise((resolve, reject) => {
      this.pendingRequests.set(id, { resolve, reject });
      this.worker.postMessage({
        type: 'arrivalTimes',
        id,
        exp,
        start: start.toISOString(),
      });
    });
  }

  async arrivalProbs(exp: Exp, now: Date, arrival: Date): Promise<ArrivalProbsResult> {
    const id = this.generateId();
    return new Promise((resolve, reject) => {
      this.pendingRequests.set(id, { resolve, reject });
      this.worker.postMessage({
        type: 'arrivalProbs',
        id,
        exp,
        now: now.toISOString(),
        arrival: arrival.toISOString(),
      });
    });
  }

  async leaveBy(exp: Exp, now: Date, n: number = 0): Promise<LeaveByResult> {
    const id = this.generateId();
    return new Promise((resolve, reject) => {
      this.pendingRequests.set(id, { resolve, reject });
      this.worker.postMessage({
        type: 'leaveBy',
        id,
        exp,
        now: now.toISOString(),
        n,
      });
    });
  }

  terminate() {
    this.worker.terminate();
    // Reject all pending requests
    for (const [id, pending] of this.pendingRequests.entries()) {
      pending.reject(new Error('Worker terminated'));
    }
    this.pendingRequests.clear();
  }
}

// Singleton instance
let workerInstance: SolverWorker | null = null;

export function getSolverWorker(): SolverWorker {
  if (!workerInstance) {
    workerInstance = new SolverWorker();
  }
  return workerInstance;
}

export async function arrivalTimes(exp: Exp, start: Date): Promise<ArrivalTimesResult> {
  if (typeof Worker === 'undefined') {
    // Tests / node: call stub directly (will throw/debugger as requested)
    const result = await directSolver.arrivalTimes(exp, start);
    return result as ArrivalTimesResult;
  }
  return getSolverWorker().arrivalTimes(exp, start);
}

export async function arrivalProbs(exp: Exp, now: Date, arrival: Date): Promise<ArrivalProbsResult> {
  if (typeof Worker === 'undefined') {
    const result = await directSolver.arrivalProbs(exp, now, arrival);
    return result as ArrivalProbsResult;
  }
  return getSolverWorker().arrivalProbs(exp, now, arrival);
}

export async function leaveBy(exp: Exp, now: Date, n: number = 0): Promise<LeaveByResult> {
  if (typeof Worker === 'undefined') {
    return await directSolver.leaveBy(exp, now, n);
  }
  return getSolverWorker().leaveBy(exp, now, n);
}
