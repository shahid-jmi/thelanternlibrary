// Gift card codes are money: anyone who reads one can spend it. Only super
// admins see them whole; everyone else sees the last four characters, which
// is enough to tell cards apart ("GIFT-****-M9XR").
const GIFT_CARD_CODE = /\bGIFT-[A-Z0-9]{4}-([A-Z0-9]{4})\b/gi;

export const maskGiftCardCodesInText = (text: string): string =>
  text.replace(GIFT_CARD_CODE, (_match, last: string) => `GIFT-****-${last}`);
