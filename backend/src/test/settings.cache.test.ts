import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import StoreSettings from '../modules/settings/settings.model.js';
import {
  getPublicSettings,
  getSettings,
  setSettingsCacheMsForTests,
  updateSettings,
} from '../modules/settings/settings.service.js';
import type { UpdateSettingsInput } from '../modules/settings/settings.validators.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// Each container keeps the settings for a short while; a save clears its copy.

const save = async (change: (s: UpdateSettingsInput) => UpdateSettingsInput) =>
  updateSettings(change((await getSettings()) as unknown as UpdateSettingsInput));

const threshold = async () => (await getSettings()).inventory.defaultLowStockThreshold;

// Another container's save: straight to MongoDB, past this container's cache.
const saveElsewhere = (defaultLowStockThreshold: number) =>
  StoreSettings.updateOne({ key: 'store' }, { inventory: { defaultLowStockThreshold } }).exec();

describe('settings cache', () => {
  beforeAll(startTestDatabase);
  afterAll(stopTestDatabase);

  beforeEach(async () => {
    await StoreSettings.deleteMany({});
    setSettingsCacheMsForTests(30_000);
    await save((s) => ({ ...s, inventory: { defaultLowStockThreshold: 4 } }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setSettingsCacheMsForTests(0);
  });

  it('answers repeat reads without asking MongoDB again', async () => {
    const findOne = vi.spyOn(StoreSettings, 'findOne');
    await getSettings();
    await getPublicSettings();
    await getSettings();
    expect(findOne).toHaveBeenCalledTimes(1);
  });

  it("shows this container's save at once", async () => {
    expect(await threshold()).toBe(4);
    await save((s) => ({ ...s, inventory: { defaultLowStockThreshold: 7 } }));
    expect(await threshold()).toBe(7);
  });

  it("picks up another container's save once the cache runs out", async () => {
    expect(await threshold()).toBe(4);
    await saveElsewhere(9);
    expect(await threshold()).toBe(4);

    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 30_001);
    expect(await threshold()).toBe(9);
  });

  it('hands each caller its own copy', async () => {
    const first = await getSettings();
    first.inventory.defaultLowStockThreshold = 99;
    first.delivery.localStates.push('Nowhere');
    const second = await getSettings();
    expect(second.inventory.defaultLowStockThreshold).toBe(4);
    expect(second.delivery.localStates).not.toContain('Nowhere');
  });

  it('does not keep a failed read', async () => {
    setSettingsCacheMsForTests(30_000);
    // As a real query fails: the promise from exec() rejects.
    vi.spyOn(StoreSettings, 'findOne').mockImplementationOnce(
      () =>
        ({
          lean: () => ({ exec: () => Promise.reject(new Error('MongoDB unavailable')) }),
        }) as unknown as ReturnType<typeof StoreSettings.findOne>
    );
    await expect(getSettings()).rejects.toThrow('MongoDB unavailable');
    expect(await threshold()).toBe(4);
  });
});
