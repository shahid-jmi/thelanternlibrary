// Personalization: a product can ask the customer for a message (the words of
// a letter, a name to engrave…) on its page before it goes in the cart. Each
// personalized item is its own cart and order line, always one copy.

export const DEFAULT_PERSONALIZATION_MAX_LENGTH = 500;
export const MIN_PERSONALIZATION_MAX_LENGTH = 10;
export const MAX_PERSONALIZATION_MAX_LENGTH = 5000;
// What the admin calls the box, e.g. "Your letter" or "Name to engrave".
export const PERSONALIZATION_LABEL_MAX = 80;

// What a product asks for, as the cart and orders need it.
export interface PersonalizationSpec {
  // English label (orders and emails are in English); null = "Your message".
  label: string | null;
  maxLength: number;
}

export interface ProductPersonalizationFields {
  personalizationEnabled?: boolean;
  personalizationLabel?: { en: string; ur?: string } | null;
  personalizationMaxLength?: number | null;
}

export const personalizationSpecOf = (
  product: ProductPersonalizationFields
): PersonalizationSpec | null =>
  product.personalizationEnabled
    ? {
        label: product.personalizationLabel?.en || null,
        maxLength: product.personalizationMaxLength ?? DEFAULT_PERSONALIZATION_MAX_LENGTH,
      }
    : null;

// Characters as a person counts them (an emoji or an Urdu letter is one), so
// the storefront's counter and this check agree.
export const messageLength = (message: string): number => [...message.trim()].length;
