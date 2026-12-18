import { afterEach, describe, expect, it, vi } from 'vitest';
import logger from '../common/utils/logger.js';
import {
  drainBackgroundTasks,
  pendingBackgroundTaskCount,
  reserveBackgroundTask,
  runInBackground,
} from '../common/utils/backgroundTasks.js';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(async () => {
  await drainBackgroundTasks();
  vi.restoreAllMocks();
});

describe('background tasks', () => {
  it('drains only once every task has finished', async () => {
    const done: string[] = [];
    runInBackground(
      sleep(30).then(() => done.push('slow')),
      'slow failed'
    );
    runInBackground(() => sleep(5).then(() => done.push('fast')), 'fast failed');
    expect(pendingBackgroundTaskCount()).toBe(2);

    await drainBackgroundTasks();

    expect(done.sort()).toEqual(['fast', 'slow']);
    expect(pendingBackgroundTaskCount()).toBe(0);
  });

  it('also waits for tasks started by other tasks', async () => {
    const done: string[] = [];
    runInBackground(async () => {
      await sleep(5);
      runInBackground(
        sleep(20).then(() => done.push('child')),
        'child failed'
      );
    }, 'parent failed');

    await drainBackgroundTasks();
    expect(done).toEqual(['child']);
  });

  it('logs a failure with its context and keeps draining', async () => {
    const error = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    runInBackground(Promise.reject(new Error('smtp down')), 'Failed to send email');
    runInBackground(() => {
      throw new Error('thrown synchronously');
    }, 'Failed to start task');

    await drainBackgroundTasks();

    expect(error).toHaveBeenCalledWith(
      expect.objectContaining({ err: expect.objectContaining({ message: 'smtp down' }) }),
      'Failed to send email'
    );
    expect(error).toHaveBeenCalledWith(expect.anything(), 'Failed to start task');
  });

  it('stops waiting for a task past its time limit, and logs it', async () => {
    const error = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    runInBackground(new Promise(() => undefined), 'Stuck task', 25);

    const started = Date.now();
    await drainBackgroundTasks();

    expect(Date.now() - started).toBeLessThan(1_000);
    expect(error).toHaveBeenCalledWith({ timeoutMs: 25 }, 'Stuck task (timed out)');
  });

  it('holds a reserved task open until its work is handed over and done', async () => {
    const done: string[] = [];
    const settle = reserveBackgroundTask('Failed to record activity');
    expect(pendingBackgroundTaskCount()).toBe(1);

    let drained = false;
    const draining = drainBackgroundTasks().then(() => {
      drained = true;
    });
    await sleep(20);
    expect(drained).toBe(false);

    settle(() => sleep(10).then(() => done.push('logged')));
    settle(() => Promise.resolve(done.push('twice'))); // ignored: once only
    await draining;

    expect(done).toEqual(['logged']);
  });

  it('releases a reserved task with no work', async () => {
    const settle = reserveBackgroundTask('nothing');
    settle();
    await drainBackgroundTasks();
    expect(pendingBackgroundTaskCount()).toBe(0);
  });
});
