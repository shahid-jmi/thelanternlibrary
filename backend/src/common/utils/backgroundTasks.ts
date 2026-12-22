import env from '../../config/env.js';
import logger from './logger.js';

// Work that runs alongside a request but isn't part of its response: emails,
// alerts, the admin activity log. In a long-running server (local dev) these
// simply finish. On Lambda the container is frozen as soon as the handler
// returns, so lambda.ts calls drainBackgroundTasks() before returning.
//
// Every task is registered while the request is still being handled (before
// its response ends), gets its own time limit, and logs its own failure.

const pending = new Set<Promise<void>>();

// Longer than any request may take (API Gateway stops at 29-30s).
const RESERVATION_LIMIT_MS = 60_000;

const track = (settled: Promise<void>): void => {
  pending.add(settled);
  void settled.finally(() => pending.delete(settled));
};

// Resolves when `work` settles or its time limit passes, whichever is first.
// Never rejects.
const bounded = (work: Promise<unknown>, context: string, timeoutMs: number): Promise<void> =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      logger.error({ timeoutMs }, `${context} (timed out)`);
      resolve();
    }, timeoutMs);
    timer.unref();
    work.then(
      () => {
        clearTimeout(timer);
        resolve();
      },
      (error: unknown) => {
        clearTimeout(timer);
        logger.error({ err: error }, context);
        resolve();
      }
    );
  });

/** Runs `task` off the response path; `context` is the message logged if it fails. */
export const runInBackground = (
  task: Promise<unknown> | (() => Promise<unknown>),
  context: string,
  timeoutMs = env.backgroundTaskTimeoutMs
): void => {
  let work: Promise<unknown>;
  try {
    work = typeof task === 'function' ? task() : task;
  } catch (error) {
    work = Promise.reject(error);
  }
  track(bounded(work, context, timeoutMs));
};

/**
 * Registers a task now whose work is only known later (for example on the
 * response's 'finish' event). Call the returned function exactly once: with
 * the work, or with nothing to say there is none. The time limit starts when
 * the work is handed over.
 */
export const reserveBackgroundTask = (
  context: string,
  timeoutMs = env.backgroundTaskTimeoutMs
): ((work?: () => Promise<unknown>) => void) => {
  let release!: () => void;
  const reserved = new Promise<void>((resolve) => {
    release = resolve;
  });
  let done = false;
  let attached: Promise<void> = Promise.resolve();
  track(reserved.then(() => attached));

  // Safety net: a reservation nobody releases must not block draining forever.
  const abandoned = setTimeout(() => {
    if (done) return;
    logger.error(`${context} (never started)`);
    done = true;
    release();
  }, RESERVATION_LIMIT_MS);
  abandoned.unref();

  return (work) => {
    if (done) return;
    done = true;
    clearTimeout(abandoned);
    if (work) {
      let started: Promise<unknown>;
      try {
        started = work();
      } catch (error) {
        started = Promise.reject(error);
      }
      attached = bounded(started, context, timeoutMs);
    }
    release();
  };
};

export const pendingBackgroundTaskCount = (): number => pending.size;

/** Waits until no background task is left (each is bounded by its own limit). */
export const drainBackgroundTasks = async (): Promise<void> => {
  // Tasks can start more tasks, so keep going until the set stays empty.
  while (pending.size > 0) {
    await Promise.all([...pending]);
  }
};
