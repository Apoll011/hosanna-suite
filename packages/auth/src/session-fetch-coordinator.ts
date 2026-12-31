// SPDX-License-Identifier: AGPL-3.0-only

export interface SessionFetchCoordinator {
  request: (task: (runId: number) => Promise<void>) => Promise<void>;
  invalidate: () => number;
  isCurrent: (runId: number) => boolean;
  generation: () => number;
}

export function createSessionFetchCoordinator(): SessionFetchCoordinator {
  let generation = 0;
  let inFlight: Promise<void> | null = null;
  let pendingTask: ((runId: number) => Promise<void>) | null = null;

  const request = (task: (runId: number) => Promise<void>): Promise<void> => {
    generation += 1;
    if (inFlight) {
      pendingTask = task;
      return inFlight;
    }

    let promise!: Promise<void>;
    promise = (async () => {
      let currentTask: ((runId: number) => Promise<void>) | null = task;
      while (currentTask) {
        const runId = generation;
        await currentTask(runId);
        currentTask = pendingTask;
        pendingTask = null;
      }
    })().finally(() => {
      pendingTask = null;
      if (inFlight === promise) inFlight = null;
    });
    inFlight = promise;
    return promise;
  };

  return {
    request,
    invalidate: () => {
      generation += 1;
      return generation;
    },
    isCurrent: (runId: number) => runId === generation,
    generation: () => generation,
  };
}
