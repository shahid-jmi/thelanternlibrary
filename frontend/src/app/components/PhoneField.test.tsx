import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import PhoneField from '@/app/components/PhoneField';

const renderField = (props: Partial<Parameters<typeof PhoneField>[0]> = {}) => {
  const onChange = vi.fn();
  const view = render(
    <I18nextProvider i18n={i18n}>
      <PhoneField id="phone" label="Phone" value="" onChange={onChange} {...props} />
    </I18nextProvider>
  );
  return { onChange, ...view };
};

const picker = () => screen.getByLabelText('Country code') as HTMLSelectElement;

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

describe('PhoneField', () => {
  it('starts on India and sends the number with its code', async () => {
    const user = userEvent.setup();
    const { onChange } = renderField();
    expect(picker().value).toBe('IN');
    expect(screen.getByText('+91')).toBeTruthy();

    await user.type(screen.getByLabelText('Phone'), '9876543210');
    expect(onChange).toHaveBeenLastCalledWith('+91 98765 43210');
  });

  it('lists every country with its flag and code', () => {
    renderField();
    const uae = [...picker().options].find((option) => option.value === 'AE');
    expect(uae?.textContent).toBe('🇦🇪 United Arab Emirates (+971)');
    expect(picker().options.length).toBeGreaterThan(200);
  });

  it('changes the code when another country is picked', async () => {
    const user = userEvent.setup();
    const { onChange } = renderField();
    await user.type(screen.getByLabelText('Phone'), '501234567');
    fireEvent.change(picker(), { target: { value: 'AE' } });
    expect(onChange).toHaveBeenLastCalledWith('+971 50 123 4567');
  });

  it('picks the country from a whole number pasted in', () => {
    const { onChange } = renderField();
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+44 7400 123456' } });
    expect(picker().value).toBe('GB');
    expect(onChange).toHaveBeenLastCalledWith('+44 7400 123456');
  });

  it('shows a saved number in its parts, and reads one without a code as Indian', () => {
    renderField({ value: '+971 50 123 4567' });
    expect(picker().value).toBe('AE');
    expect((screen.getByLabelText('Phone') as HTMLInputElement).value).toBe('501234567');
  });

  it('starts a blank field on the form’s country, and follows it while blank', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <I18nextProvider i18n={i18n}>
        <PhoneField id="phone" label="Phone" value="" onChange={onChange} defaultCountry="GB" />
      </I18nextProvider>
    );
    expect(picker().value).toBe('GB');
    rerender(
      <I18nextProvider i18n={i18n}>
        <PhoneField id="phone" label="Phone" value="" onChange={onChange} defaultCountry="AE" />
      </I18nextProvider>
    );
    expect(picker().value).toBe('AE');
  });

  it('shows a number filled in from outside, such as a saved address', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <I18nextProvider i18n={i18n}>
        <PhoneField id="phone" label="Phone" value="" onChange={onChange} />
      </I18nextProvider>
    );
    rerender(
      <I18nextProvider i18n={i18n}>
        <PhoneField id="phone" label="Phone" value="9876543210" onChange={onChange} />
      </I18nextProvider>
    );
    expect(picker().value).toBe('IN');
    expect((screen.getByLabelText('Phone') as HTMLInputElement).value).toBe('9876543210');
  });
});
