import { describe, expect, it } from 'vitest';
import type { PublicSettings } from '@/app/api/types';
import { buildPolicies, policyFacts } from './policyContent';

const settings: PublicSettings = {
  storeName: 'The Lantern Library',
  freeDeliveryThreshold: 1500,
  processingTime: 'Ships within 1–2 business days',
  localStates: ['Jammu and Kashmir', 'Ladakh'],
  estimates: { local: '2–4 business days', domestic: '5–8 business days' },
  contact: {
    businessName: 'Lantern Books',
    address: 'Rajbagh, Srinagar',
    phone: '+91 98765 43210',
    email: 'shop@example.com',
    grievanceOfficer: 'Mehak Shafi',
  },
  cod: { enabled: true, fee: 40, maxOrderTotal: 3000, localOnly: true },
  returnWindowDays: 7,
  onlinePayments: false,
};
const fallback = { email: 'hello@example.com', phone: '', location: 'Srinagar, Kashmir' };
const text = (policy: ReturnType<typeof buildPolicies>[keyof ReturnType<typeof buildPolicies>]) =>
  [
    policy.intro,
    ...policy.sections.flatMap((s) => [s.heading, ...(s.paragraphs ?? []), ...(s.bullets ?? [])]),
  ].join('\n');

describe('policy pages', () => {
  it('quote the store settings', () => {
    const policies = buildPolicies(policyFacts(settings, fallback));
    expect(text(policies.shipping)).toContain(
      'Jammu and Kashmir and Ladakh: usually 2–4 business days'
    );
    expect(text(policies.shipping)).toContain('Delivery is free on orders of ₹1,500 or more.');
    expect(text(policies.shipping)).toContain(
      'Cash on delivery is available for deliveries in Jammu and Kashmir and Ladakh on orders up to ₹3,000, for a fee of ₹40.'
    );
    expect(text(policies.refunds)).toContain('within 7 days of delivery');
    expect(text(policies.privacy)).toContain('Our grievance officer is Mehak Shafi');
    expect(text(policies.terms)).toContain('run by Lantern Books, Rajbagh, Srinagar');
  });

  it('leave out what is switched off, and fall back before settings load', () => {
    const off = buildPolicies(
      policyFacts(
        { ...settings, freeDeliveryThreshold: null, cod: { ...settings.cod, enabled: false } },
        fallback
      )
    );
    expect(text(off.shipping)).not.toContain('Cash on delivery is available');
    expect(text(off.shipping)).not.toContain('Delivery is free');

    const loading = buildPolicies(policyFacts(undefined, fallback));
    expect(text(loading.privacy)).toContain('hello@example.com');
    expect(text(loading.privacy)).not.toContain('grievance officer is');
  });
});
