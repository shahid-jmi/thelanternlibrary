import { z } from 'zod';
import { isDialableProfilePhone } from '../../common/validation/phone.js';
import { INDIAN_STATES } from '../orders/order.constants.js';
import { INTERNATIONAL_COUNTRIES, SHIPPING_ZONES, ZONE_LABELS } from '../orders/countries.js';

const rupees = (label: string) =>
  z.coerce
    .number({ message: `${label} must be a number` })
    .int(`${label} must be a whole number of rupees`)
    .min(0, `${label} cannot be negative`);

const region = (label: string) =>
  z.object({
    rates: z.object({
      light: rupees(`${label} light rate`),
      standard: rupees(`${label} standard rate`),
      heavy: rupees(`${label} heavy rate`),
    }),
    itemsIncluded: z.coerce
      .number({ message: `${label} items included must be a number` })
      .int(`${label} items included must be a whole number`)
      .min(1, `${label} items included must be at least 1`),
    extraItemCharge: rupees(`${label} extra item charge`),
    estimate: z.string().trim().max(80, `${label} estimate is too long`),
  });

const expressOption = (label: string) =>
  z.object({
    enabled: z.boolean(),
    surcharge: rupees(`${label} express charge`),
    estimate: z.string().trim().max(80, `${label} express estimate is too long`),
  });

const zoneInput = (zone: string) =>
  region(zone).extend({
    enabled: z.boolean(),
    freeDeliveryThreshold: z.union([z.null(), rupees(`${zone} free delivery threshold`)]),
  });

const optionalEmail = z
  .union([z.literal(''), z.null(), z.string().trim().email('Enter a valid email address')])
  .transform((value) => (value ? value : null));

export const updateSettingsBodySchema = z.object({
  store: z.object({
    name: z.string().trim().min(1, 'Store name is required').max(120, 'Store name is too long'),
    address: z.string().trim().max(300, 'Store address is too long'),
    phone: z
      .string()
      .trim()
      .max(30, 'Store phone is too long')
      .refine(isDialableProfilePhone, 'Enter a valid phone number for the country code chosen'),
    email: optionalEmail,
  }),
  notificationEmail: optionalEmail,
  delivery: z.object({
    localStates: z.array(z.enum(INDIAN_STATES, { message: 'Select valid states' })),
    local: region('Local'),
    domestic: region('Rest of India'),
    freeDeliveryThreshold: z.union([z.null(), rupees('Free delivery threshold')]),
    processingTime: z.string().trim().max(80, 'Processing time is too long'),
    // Optional so an older admin build saving settings doesn't wipe it.
    express: z
      .object({ local: expressOption('Local'), domestic: expressOption('Rest of India') })
      .optional(),
  }),
  inventory: z.object({
    defaultLowStockThreshold: z.coerce
      .number({ message: 'Low-stock level must be a number' })
      .int('Low-stock level must be a whole number')
      .min(0, 'Low-stock level cannot be negative'),
  }),
  // Optional so an older admin build saving settings doesn't wipe them.
  cod: z
    .object({
      enabled: z.boolean(),
      fee: rupees('COD fee'),
      maxOrderTotal: z.union([z.null(), rupees('COD order limit')]),
      localOnly: z.boolean(),
    })
    .optional(),
  cartReminders: z
    .object({
      enabled: z.boolean(),
      delayHours: z.coerce
        .number({ message: 'Reminder delay must be a number' })
        .int('Reminder delay must be whole hours')
        .min(1, 'Reminder delay must be at least 1 hour')
        .max(24 * 14, 'Reminder delay can be at most 14 days'),
    })
    .optional(),
  reviews: z.object({ requireApproval: z.boolean() }).optional(),
  giftWrap: z.object({ enabled: z.boolean(), fee: rupees('Gift wrap fee') }).optional(),
  returns: z
    .object({
      enabled: z.boolean(),
      changeOfMind: z.boolean(),
      windowDays: z.coerce
        .number({ message: 'Return window must be a number' })
        .int('Return window must be whole days')
        .min(1, 'Return window must be at least 1 day')
        .max(60, 'Return window can be at most 60 days'),
    })
    .optional(),
  international: z
    .object({
      enabled: z.boolean(),
      zones: z.object(
        Object.fromEntries(
          SHIPPING_ZONES.map((key) => [key, zoneInput(ZONE_LABELS[key])])
        ) as Record<(typeof SHIPPING_ZONES)[number], ReturnType<typeof zoneInput>>
      ),
      blockedCountries: z.array(
        z.enum(INTERNATIONAL_COUNTRIES as [string, ...string[]], {
          message: 'Select valid countries',
        })
      ),
    })
    .optional(),
  giftCards: z
    .object({
      sellOnline: z.boolean(),
      minAmount: rupees('Smallest gift card').min(100, 'Gift cards start at ₹100'),
      maxAmount: rupees('Largest gift card').max(50000, 'Gift cards can be at most ₹50,000'),
    })
    .refine((value) => value.maxAmount >= value.minAmount, {
      message: 'The largest gift card must be at least the smallest',
      path: ['maxAmount'],
    })
    .optional(),
  newsletter: z.object({ enabled: z.boolean() }).optional(),
  // Away until (a date), or null/'' for back as usual. Left out: unchanged.
  awayUntil: z
    .union([z.null(), z.literal(''), z.coerce.date({ message: 'Enter a valid date' })])
    .transform((value) => (value ? value : null))
    .optional(),
  legal: z
    .object({
      businessName: z.string().trim().max(160, 'Business name is too long'),
      grievanceOfficer: z.string().trim().max(120, 'Name is too long'),
    })
    .optional(),
});

export type UpdateSettingsInput = z.infer<typeof updateSettingsBodySchema>;
