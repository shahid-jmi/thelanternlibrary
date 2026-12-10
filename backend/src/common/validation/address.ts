import { z } from 'zod';
import {
  COUNTRY_CODES,
  HOME_COUNTRY,
  POSTAL_CODE_PATTERN,
} from '../../modules/orders/countries.js';
import { INDIAN_STATES, PINCODE_PATTERN } from '../../modules/orders/order.constants.js';

// Country, state and postal code for a delivery address. In India the state
// is one of INDIAN_STATES and the pincode six digits; abroad both are typed
// freely (and may be blank: not every country has them).
export const countryInput = z
  .enum(COUNTRY_CODES as [string, ...string[]], { message: 'Select a valid country' })
  .default(HOME_COUNTRY);

export const addressRegionFields = {
  country: countryInput,
  state: z.string().trim().max(120, 'State / region is too long').default(''),
  pincode: z.string().trim().max(12, 'Postal code is too long').default(''),
};

const INDIAN_STATE_SET: ReadonlySet<string> = new Set(INDIAN_STATES);

export const checkAddressRegion = (
  address: { country: string; state: string; pincode: string },
  ctx: z.RefinementCtx,
  { requireComplete = true }: { requireComplete?: boolean } = {}
) => {
  if (address.country === HOME_COUNTRY) {
    if ((requireComplete || address.state) && !INDIAN_STATE_SET.has(address.state)) {
      ctx.addIssue({ code: 'custom', path: ['state'], message: 'Select a valid state' });
    }
    if (requireComplete && !PINCODE_PATTERN.test(address.pincode)) {
      ctx.addIssue({
        code: 'custom',
        path: ['pincode'],
        message: 'Pincode must be a 6-digit number',
      });
    }
  } else if (address.pincode && !POSTAL_CODE_PATTERN.test(address.pincode)) {
    ctx.addIssue({
      code: 'custom',
      path: ['pincode'],
      message: 'Postal code can only have letters, numbers, spaces and dashes',
    });
  }
};
