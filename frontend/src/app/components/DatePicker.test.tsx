import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import DatePicker from '@/app/components/DatePicker';

function Harness({ initial = '', onChange }: { initial?: string; onChange?: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <I18nextProvider i18n={i18n}>
      <DatePicker
        id="when"
        value={value}
        min="2026-12-05"
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
      />
    </I18nextProvider>
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

describe('DatePicker', () => {
  it('shows the chosen day in words and opens on the month of that day', async () => {
    const user = userEvent.setup();
    render(<Harness initial="2026-12-24" />);
    const trigger = screen.getByRole('button', { name: /Thu, 24 Dec/ });
    await user.click(trigger);
    expect(screen.getByRole('dialog', { name: 'December 2026' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Thursday,? 24 December/ })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('picks a clicked day and closes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial="2026-12-24" onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: /24 Dec/ }));
    await user.click(screen.getByRole('button', { name: /^Thursday,? 31 December/ }));
    expect(onChange).toHaveBeenLastCalledWith('2026-12-31');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('moves by keyboard across months and picks with Enter', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial="2026-12-31" onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: /31 Dec/ }));
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('dialog', { name: 'January 2027' })).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('2027-01-01');
  });

  it('keeps days before the minimum out of reach', async () => {
    const user = userEvent.setup();
    render(<Harness initial="2026-12-24" />);
    await user.click(screen.getByRole('button', { name: /24 Dec/ }));
    expect(screen.getByRole('button', { name: /^Friday,? 4 December/ })).toBeDisabled();
  });

  it('clears with the × and closes on Escape', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial="2026-12-24" onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: i18n.t('common.clearDate') }));
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(screen.getByRole('button', { name: i18n.t('datePicker.choose') })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: i18n.t('datePicker.choose') }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('DatePicker on a phone', () => {
  it('opens in a slide-up sheet with large days, and picks from there', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes('max-width'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    try {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Harness initial="2026-12-24" onChange={onChange} />);
      await user.click(screen.getByRole('button', { name: /24 Dec/ }));
      const sheet = screen.getByRole('dialog', { name: i18n.t('datePicker.choose') });
      expect(sheet).toHaveAttribute('aria-modal', 'true');
      const day = screen.getByRole('button', { name: /^Thursday,? 31 December/ });
      expect(day.className).toContain('h-11');
      await user.click(day);
      expect(onChange).toHaveBeenLastCalledWith('2026-12-31');
    } finally {
      window.matchMedia = original;
    }
  });
});
