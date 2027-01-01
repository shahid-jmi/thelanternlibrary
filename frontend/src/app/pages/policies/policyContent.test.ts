import { describe, expect, it } from 'vitest';
import type { PublicSettings } from '@/app/api/types';
import i18n from '@/i18n';
import { buildRefundRows } from './RefundFactsCard';
import { settings } from './testSettings';
import {
  DATA_DELETION_ANCHOR,
  POLICY_TEXT_UPDATED,
  buildPolicies,
  policiesUpdated,
  policyFacts,
} from './policyContent';

const fallback = { email: 'hello@example.com', phone: '', location: 'Srinagar, Kashmir' };
const text = (policy: ReturnType<typeof buildPolicies>[keyof ReturnType<typeof buildPolicies>]) =>
  [
    policy.intro,
    ...policy.sections.flatMap((s) => [s.heading, ...(s.paragraphs ?? []), ...(s.bullets ?? [])]),
  ].join('\n');

describe('policy pages', () => {
  it('mention the newsletter only while it is switched on', () => {
    const on = text(buildPolicies(policyFacts(settings, fallback)).privacy);
    expect(on).toContain('Our newsletter (new arrivals, gatherings and offers)');
    expect(on).toContain('the mailing service that sends our newsletter');

    const off = text(
      buildPolicies(policyFacts({ ...settings, newsletter: { enabled: false } }, fallback)).privacy
    );
    expect(off).not.toMatch(/newsletter/i);
    expect(off).toContain('email delivery, our payment partner');
    // Before the settings load (or from an older server): off.
    expect(text(buildPolicies(policyFacts(undefined, fallback)).privacy)).not.toMatch(
      /newsletter/i
    );
  });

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
    // Gift cards: their rules in the terms, and refunds go back on the card.
    expect(text(policies.terms)).toContain('cannot be returned, refunded or exchanged for cash');
    expect(text(policies.refunds)).toContain('that amount goes back on the gift card');
    // Gathering sign-ups are personal data too.
    expect(text(policies.privacy)).toContain('If you sign up for a Chai Khana gathering');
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

  it('give Facebook sign-in a linkable data deletion section', () => {
    const { privacy } = buildPolicies(policyFacts(settings, fallback));
    const section = privacy.sections.find((s) => s.id === DATA_DELETION_ANCHOR);
    expect(section).toBeDefined();
    const body = [...(section!.paragraphs ?? []), ...(section!.bullets ?? [])].join('\n');
    expect(body).toContain('Apps and websites, find The Lantern Library and remove it');
    expect(body).toContain('email shop@example.com');
    expect(body).toContain('Within 30 days');
  });

  it('describe returns the way the shop has set them', () => {
    const refunds = (returns: PublicSettings['returns']) =>
      text(buildPolicies(policyFacts({ ...settings, returns }, fallback)).refunds);

    const all = refunds({ enabled: true, changeOfMind: true, windowDays: 10 });
    expect(all).toContain('within 10 days of delivery');
    expect(all).toContain('Changed your mind');

    const problemsOnly = refunds({ enabled: true, changeOfMind: false, windowDays: 10 });
    expect(problemsOnly).toContain('within 10 days of delivery');
    expect(problemsOnly).not.toContain('Changed your mind');
    expect(problemsOnly).toContain('We do not take returns of items you no longer want');

    // How to send it back, with the postage tip only when the customer pays it.
    expect(all).toContain('Sending a return');
    expect(all).toContain('use a tracked service');
    expect(problemsOnly).toContain('Sending a return');
    expect(problemsOnly).not.toContain('use a tracked service');

    // Guests have an order page too: the link in their confirmation.
    expect(all).toContain('link in your order confirmation');
    expect(all).not.toContain('order page in your account');

    const off = refunds({ enabled: false, changeOfMind: true, windowDays: 10 });
    expect(off).not.toContain('within 10 days');
    expect(off).not.toContain('Changed your mind');
    expect(off).toContain('message us with photos');
  });

  it('mentions express delivery only where it is offered', () => {
    const shipping = (express: PublicSettings['express']) =>
      text(buildPolicies(policyFacts({ ...settings, express }, fallback)).shipping);

    expect(shipping(settings.express)).not.toContain('Express delivery');

    const localOnly = shipping({
      ...settings.express,
      local: { ...settings.express.local, enabled: true },
    });
    expect(localOnly).toContain('Express delivery');
    expect(localOnly).toContain('1–2 business days after dispatch, for ₹60 more');
    expect(localOnly).not.toContain('₹120 more');
  });

  it('describes delivery abroad only when the shop offers it', () => {
    const shipping = (international: PublicSettings['international']) =>
      text(buildPolicies(policyFacts({ ...settings, international }, fallback)).shipping);

    const indiaOnly = shipping(settings.international);
    expect(indiaOnly).toContain('For delivery outside India, please message us');
    expect(indiaOnly).not.toContain('Orders from outside India');

    const abroad = shipping({ ...settings.international, enabled: true, countries: ['AE', 'GB'] });
    expect(abroad).toContain('checkout lists the countries we deliver to');
    expect(abroad).toContain('Gulf and Middle East: usually 7–12 business days');
    expect(abroad).toContain('Gulf and Middle East: free on orders of ₹4,500 or more');
    expect(abroad).toContain(
      'Europe and UK: charged by parcel size from ₹1,400, shown at checkout.'
    );
    expect(abroad).not.toContain('USA and Canada');
    expect(abroad).toContain('Import duties, taxes and customs fees');
  });

  it('cover address changes, delivery, lost parcels and who to ask', () => {
    const shipping = buildPolicies(policyFacts(settings, fallback)).shipping;
    const headings = shipping.sections.map((section) => section.heading);
    expect(headings).toEqual(
      expect.arrayContaining([
        'Changing your address',
        'When an order counts as delivered',
        'Lost or delayed parcels',
        'Damaged parcels',
        'Questions',
      ])
    );
    // Questions closes the page, like the refund policy.
    expect(headings[headings.length - 1]).toBe('Questions');
    const body = text(shipping);
    expect(body).toContain('7 business days after the end of its delivery estimate');
    expect(body).toContain('15 business days for orders abroad');
    expect(body).toContain('photograph it before opening it');
    expect(body).toContain(
      'For anything about delivery, email shop@example.com, or call or WhatsApp +91 98765 43210.'
    );
  });

  it('date themselves by the later of the wording and the settings they quote', () => {
    expect(POLICY_TEXT_UPDATED).toBe('2027-01-01');
    expect(policiesUpdated(undefined)).toBe('1 January 2027');
    expect(policiesUpdated(null)).toBe('1 January 2027');
    // A settings change before the wording's date doesn't move it back.
    expect(policiesUpdated('2026-12-01T10:00:00.000Z')).toBe('1 January 2027');
    // A later one moves it forward, by India's calendar (21:00 UTC is the next day there).
    expect(policiesUpdated('2027-01-05T21:00:00.000Z')).toBe('6 January 2027');
    expect(policiesUpdated('not a date')).toBe('1 January 2027');
  });

  it('give complaint routes and the time limits for answering them', () => {
    const { terms, privacy } = buildPolicies(policyFacts(settings, fallback));
    expect(text(terms)).toContain('our grievance officer, Mehak Shafi');
    expect(text(terms)).toContain('within 48 hours and resolve it within one month');
    expect(text(privacy)).toContain('within 48 hours and resolve it within one month');

    // No officer named yet: still the times, no empty name.
    const unnamed = buildPolicies(
      policyFacts({ ...settings, contact: { ...settings.contact, grievanceOfficer: '' } }, fallback)
    );
    expect(text(unnamed.terms)).not.toContain('grievance officer,');
    expect(text(unnamed.terms)).toContain('within 48 hours');
  });

  it('sum up the refund policy in a card that follows the settings', async () => {
    const t = await i18n.changeLanguage('en');
    const card = (overrides: Partial<PublicSettings>) =>
      Object.fromEntries(
        buildRefundRows({ ...settings, ...overrides }, t).map((row) => [row.key, row.values])
      );

    const all = card({ onlinePayments: true });
    expect(all.cancel).toEqual(['Until we start packing']);
    expect(all.returns).toEqual(['Within 7 days of delivery']);
    expect(all.damage).toEqual(['Tell us within 48 hours, with photos']);
    expect(all.refund).toEqual(['Within 7 business days']);
    expect(all.refundedTo).toEqual([
      'The card, UPI or bank you paid with',
      'Cash on delivery: by UPI or bank transfer',
    ]);

    const giftCardsOnly = card({
      onlinePayments: false,
      cod: { ...settings.cod, enabled: false },
      giftCards: { ...settings.giftCards, sellOnline: true },
      returns: { enabled: false, changeOfMind: false, windowDays: 7 },
    });
    expect(giftCardsOnly.returns).toEqual(['Damaged or wrong items only']);
    expect(giftCardsOnly.refundedTo).toEqual(['Gift card part: back on the card']);

    const nothingPaid = card({ onlinePayments: false, cod: { ...settings.cod, enabled: false } });
    expect(nothingPaid.refundedTo).toBeUndefined();
  });
});
