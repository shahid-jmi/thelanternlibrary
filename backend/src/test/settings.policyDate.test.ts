import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import StoreSettings from '../modules/settings/settings.model.js';
import {
  getPublicSettings,
  getSettings,
  updateSettings,
} from '../modules/settings/settings.service.js';
import type { UpdateSettingsInput } from '../modules/settings/settings.validators.js';
import { startTestDatabase, stopTestDatabase } from './db.js';

// The policy pages' "Last updated" date follows changes customers can see,
// not every save of the settings form.

const save = async (change: (s: UpdateSettingsInput) => UpdateSettingsInput) =>
  updateSettings(change((await getSettings()) as unknown as UpdateSettingsInput));

describe('policiesChangedAt', () => {
  beforeAll(startTestDatabase);
  afterAll(stopTestDatabase);
  beforeEach(() => StoreSettings.deleteMany({}));

  it('is null until something the policies quote changes', async () => {
    expect((await getPublicSettings()).policiesChangedAt).toBeNull();
    await save((s) => s);
    expect((await getPublicSettings()).policiesChangedAt).toBeNull();
  });

  it('moves when the return window changes, not when an internal setting does', async () => {
    await save((s) => ({ ...s, returns: { ...s.returns, windowDays: 3 } }));
    const first = (await getPublicSettings()).policiesChangedAt;
    expect(first).not.toBeNull();

    await save((s) => ({ ...s, inventory: { defaultLowStockThreshold: 9 } }));
    expect((await getPublicSettings()).policiesChangedAt).toBe(first);
  });

  it('shows an away date only while it is ahead, without dating the policies', async () => {
    const soon = new Date(Date.now() + 3 * 86_400_000);
    await save((s) => ({ ...s, awayUntil: soon }));
    const away = await getPublicSettings();
    expect(away.awayUntil).toBe(soon.toISOString());
    expect(away.policiesChangedAt).toBeNull();

    await save((s) => ({ ...s, awayUntil: new Date(Date.now() - 1000) }));
    expect((await getPublicSettings()).awayUntil).toBeNull();

    // Left out of a save (an older admin build): kept as it was.
    await save((s) => ({ ...s, awayUntil: soon }));
    await save(({ awayUntil: _ignored, ...s }) => s);
    expect((await getPublicSettings()).awayUntil).toBe(soon.toISOString());
  });
});
