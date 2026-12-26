import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import AnnouncementBar from '@/app/components/AnnouncementBar';
import type { PublicSettings } from '@/app/api/types';

const query = vi.hoisted(() => ({
  current: { data: undefined, isPending: true } as {
    data: Partial<PublicSettings> | undefined;
    isPending: boolean;
  },
}));
vi.mock('@/app/queries/orders', () => ({ usePublicSettings: () => query.current }));

const SETTINGS = {
  freeDeliveryThreshold: null,
  international: { enabled: false },
  onlinePayments: false,
  cod: { enabled: false, localOnly: false },
  localStates: [],
  returns: { enabled: false, changeOfMind: false, windowDays: 7 },
} as unknown as PublicSettings;

function strip() {
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <AnnouncementBar />
      </MemoryRouter>
    </I18nextProvider>
  );
  return screen.getByTestId('announcement-strip');
}

// The strip sits above the nav on every shop page: it has to be one fixed
// height from the first paint, whether or not there's anything to announce,
// or everything below it jumps when the settings arrive.
describe('AnnouncementBar', () => {
  beforeEach(() => {
    query.current = { data: undefined, isPending: true };
  });

  it('holds its full height, empty, while the settings load', () => {
    const el = strip();
    expect(el.className).toContain('h-9');
    expect(el.textContent).toBe('');
  });

  it('shows a message at the same height once the settings arrive', () => {
    query.current = { data: SETTINGS, isPending: false };
    const el = strip();
    expect(el.className).toContain('h-9');
    expect(el.textContent).not.toBe('');
  });

  it('keeps the strip, with a message that is always true, if the settings fail', () => {
    query.current = { data: undefined, isPending: false };
    const el = strip();
    expect(el.className).toContain('h-9');
    expect(el).toHaveTextContent(i18n.t('banner.india'));
  });
});
