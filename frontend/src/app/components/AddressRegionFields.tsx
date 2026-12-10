import { useTranslation } from 'react-i18next';
import { INDIAN_STATES } from '@/app/api/types';
import { FieldInput, FieldSelect } from '@/app/components/FormField';
import { HOME_COUNTRY, type CountryOption } from '@/app/lib/countries';

interface Field {
  value: string;
  error?: string;
  onBlur: () => void;
}

/**
 * Country, state and postal code of an address. In India: the state list and
 * a 6-digit pincode. Abroad: a free-text region and postal code (both
 * optional). The country picker is locked to India while the shop doesn't
 * deliver abroad.
 * Renders as grid cells: put it inside the address form's two-column grid.
 */
export default function AddressRegionFields({
  idPrefix,
  countries,
  country,
  onCountryChange,
  state,
  onStateChange,
  pincode,
  onPincodeChange,
}: {
  idPrefix: string;
  countries: CountryOption[];
  country: string;
  onCountryChange: (country: string) => void;
  state: Field;
  onStateChange: (value: string) => void;
  pincode: Field;
  onPincodeChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const home = country === HOME_COUNTRY;

  return (
    <>
      <div className="sm:col-span-2 md:col-span-2">
        <FieldSelect
          id={`${idPrefix}-country`}
          autoComplete="country"
          label={t('order.country')}
          // Only India while the shop doesn't deliver abroad: shown, but locked.
          hint={countries.length > 1 ? undefined : t('order.countryIndiaOnly')}
          disabled={countries.length <= 1}
          value={country}
          onChange={onCountryChange}
        >
          {countries.map((option) => (
            <option key={option.code} value={option.code}>
              {option.name}
            </option>
          ))}
        </FieldSelect>
      </div>
      {home ? (
        <FieldSelect
          id={`${idPrefix}-state`}
          autoComplete="address-level1"
          label={t('order.state')}
          value={state.value}
          onChange={onStateChange}
          error={state.error}
        >
          <option value="">{t('order.statePlaceholder')}</option>
          {INDIAN_STATES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </FieldSelect>
      ) : (
        <FieldInput
          id={`${idPrefix}-region`}
          autoComplete="address-level1"
          label={t('order.region')}
          value={state.value}
          onChange={onStateChange}
          onBlur={state.onBlur}
          error={state.error}
        />
      )}
      <FieldInput
        id={`${idPrefix}-pincode`}
        autoComplete="postal-code"
        inputMode={home ? 'numeric' : 'text'}
        maxLength={home ? 6 : 12}
        label={home ? t('order.pincode') : t('order.postalCode')}
        hint={home ? t('order.pincodeHint') : t('order.postalCodeHint')}
        value={pincode.value}
        onChange={onPincodeChange}
        onBlur={pincode.onBlur}
        error={pincode.error}
      />
    </>
  );
}
