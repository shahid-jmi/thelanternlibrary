import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import TimePicker from '@/app/components/TimePicker';

function Harness({ initial = '', onChange }: { initial?: string; onChange: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <I18nextProvider i18n={i18n}>
      <TimePicker
        id="at"
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
      />
    </I18nextProvider>
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

describe('TimePicker', () => {
  it('starts in the evening when only an hour is picked', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: i18n.t('datePicker.time') }));
    await user.click(screen.getByRole('button', { name: '7' }));
    expect(onChange).toHaveBeenLastCalledWith('19:00');
  });

  it('changes minutes and am/pm, keeping the rest', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial="18:00" onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: /6:00/ }));
    await user.click(screen.getByRole('button', { name: ':30' }));
    expect(onChange).toHaveBeenLastCalledWith('18:30');
    await user.click(screen.getByRole('button', { name: /^am$/i }));
    expect(onChange).toHaveBeenLastCalledWith('06:30');
    await user.click(screen.getByRole('button', { name: i18n.t('datePicker.done') }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('treats 12 as noon or midnight', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial="09:15" onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: /9:15/ }));
    await user.click(screen.getByRole('button', { name: '12' }));
    expect(onChange).toHaveBeenLastCalledWith('00:15');
  });
});
