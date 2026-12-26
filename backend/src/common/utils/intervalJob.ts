import logger from './logger.js';
import { reportError } from '../alerts/reportError.js';

// Runs `task` now and then every `intervalMs` inside the API process. A slow
// run never overlaps the next one, a failure is logged and retried next time,
// and the timer never keeps the process alive. Returns a function that stops it.
export const startIntervalJob = (
  name: string,
  task: () => Promise<number>,
  intervalMs: number
): (() => void) => {
  let running = false;

  const tick = async (): Promise<void> => {
    if (running) return;
    running = true;
    try {
      const count = await task();
      if (count > 0) logger.info({ count }, name);
    } catch (error) {
      reportError(error, `${name} failed`, 'job');
    } finally {
      running = false;
    }
  };

  void tick();
  const timer = setInterval(() => void tick(), intervalMs);
  timer.unref();
  return () => clearInterval(timer);
};
