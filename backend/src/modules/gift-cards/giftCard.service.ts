import { randomInt } from 'node:crypto';
import type { Types } from 'mongoose';
import env from '../../config/env.js';
import logger from '../../common/utils/logger.js';
import NotFoundError from '../../common/errors/NotFoundError.js';
import { sendMail } from '../../common/services/mail.service.js';
import { getSettings } from '../settings/settings.service.js';
import GiftCard, { type GiftCardLean, type GiftCardSale } from './giftCard.model.js';

export interface AdminGiftCardDto {
  _id: Types.ObjectId;
  code: string;
  initialValue: number;
  balance: number;
  recipientName: string;
  recipientEmail: string | null;
  senderName: string;
  message: string;
  expiresAt: Date;
  isActive: boolean;
  issuedByEmail: string | null;
  // Bought on the site: who bought it, and the payment.
  sale: GiftCardSale | null;
  redemptions: GiftCardLean['redemptions'];
  createdAt: Date;
}

const toAdminDto = (card: GiftCardLean): AdminGiftCardDto => ({
  _id: card._id,
  code: card.code,
  initialValue: card.initialValue,
  balance: card.balance,
  recipientName: card.recipientName,
  recipientEmail: card.recipientEmail,
  senderName: card.senderName,
  message: card.message,
  expiresAt: card.expiresAt,
  isActive: card.isActive,
  issuedByEmail: card.issuedByEmail,
  sale: card.sale ?? null,
  redemptions: card.redemptions,
  createdAt: card.createdAt,
});

// Unambiguous letters and digits (no 0/O, 1/I/L), in readable groups:
// "GIFT-7KQ4-M9XR".
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const group = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
export const generateCode = () => `GIFT-${group()}-${group()}`;

// Codes are typed by hand: ignore case, spaces and dashes when matching.
// "gift 7kq4 m9xr" → "GIFT-7KQ4-M9XR".
export const normalizeCode = (input: string): string => {
  const compact = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (compact.startsWith('GIFT') && compact.length === 12) {
    return `GIFT-${compact.slice(4, 8)}-${compact.slice(8)}`;
  }
  return input.trim().toUpperCase();
};

const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;
const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ── Checkout ────────────────────────────────────────────────────────────────

export type GiftCardCheck =
  { ok: true; card: GiftCardLean; amount: number } | { ok: false; error: string };

/** How much of `due` this card would cover now (all of it, or its balance). */
export const checkGiftCard = async (
  code: string,
  due: number,
  now = new Date()
): Promise<GiftCardCheck> => {
  const card = await GiftCard.findOne({ code: normalizeCode(code) })
    .lean<GiftCardLean>()
    .exec();
  if (!card || !card.isActive) return { ok: false, error: "That gift card code isn't valid" };
  if (card.expiresAt <= now) return { ok: false, error: 'That gift card has expired' };
  if (card.balance <= 0) return { ok: false, error: 'That gift card has no balance left' };
  return { ok: true, card, amount: Math.min(card.balance, Math.max(due, 0)) };
};

// Takes `amount` off the balance in one guarded update, so two orders can't
// spend the same rupees. False if the balance changed in the meantime.
export const spendGiftCard = async (
  cardId: Types.ObjectId,
  amount: number,
  order: { _id: Types.ObjectId; orderNumber: string }
): Promise<boolean> => {
  if (amount <= 0) return true;
  const updated = await GiftCard.findOneAndUpdate(
    { _id: cardId, balance: { $gte: amount }, isActive: true },
    {
      $inc: { balance: -amount },
      $push: {
        redemptions: { order: order._id, orderNumber: order.orderNumber, amount, at: new Date() },
      },
    }
  ).exec();
  return updated !== null;
};

// Gives an order's gift card money back (cancelled or expired order).
export const refundGiftCard = async (
  code: string,
  amount: number,
  order: { _id: Types.ObjectId; orderNumber: string }
): Promise<void> => {
  if (amount <= 0) return;
  await GiftCard.updateOne(
    { code },
    {
      $inc: { balance: amount },
      $push: {
        redemptions: {
          order: order._id,
          orderNumber: order.orderNumber,
          amount: -amount,
          at: new Date(),
        },
      },
    }
  ).exec();
};

// ── Admin ───────────────────────────────────────────────────────────────────

export interface IssueGiftCardInput {
  value: number;
  recipientName: string;
  recipientEmail: string | null;
  senderName: string;
  message: string;
  expiresAt: Date | null;
  sendEmail: boolean;
}

const sendGiftCardEmail = async (card: GiftCardLean): Promise<void> => {
  if (!card.recipientEmail) return;
  const { store } = await getSettings();
  const from = card.senderName ? ` from ${card.senderName}` : '';
  const lines = [
    card.recipientName ? `Hi ${card.recipientName},` : 'Hello,',
    '',
    `You've been given a ${rupees(card.initialValue)} ${store.name} gift card${from}.`,
    ...(card.message ? ['', `“${card.message}”`] : []),
    '',
    `Your code: ${card.code}`,
    `Use it at checkout on ${env.frontendUrl} before ${card.expiresAt.toDateString()}. Any balance left stays on the card for next time.`,
    '',
    `Happy reading, ${store.name}`,
  ];
  await sendMail({
    to: card.recipientEmail,
    subject: `A ${rupees(card.initialValue)} gift card for you${from}`,
    text: lines.join('\n'),
    html: lines.map((line) => (line ? `<p>${escapeHtml(line)}</p>` : '')).join(''),
  });
};

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

export const issueGiftCard = async (
  input: IssueGiftCardInput,
  // The admin who issued it; null for a card bought on the site.
  issuedByEmail: string | null,
  sale: GiftCardSale | null = null
): Promise<AdminGiftCardDto> => {
  // A clash in 31^8 codes is unlikely, but retry rather than fail.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const created = await GiftCard.create({
        code: generateCode(),
        initialValue: input.value,
        balance: input.value,
        recipientName: input.recipientName,
        recipientEmail: input.recipientEmail,
        senderName: input.senderName,
        message: input.message,
        expiresAt: input.expiresAt ?? new Date(Date.now() + ONE_YEAR_MS),
        issuedByEmail,
        sale,
      });
      const card = created.toObject() as unknown as GiftCardLean;
      if (input.sendEmail) {
        sendGiftCardEmail(card).catch((error: unknown) =>
          logger.error({ err: error }, 'Failed to send gift card email')
        );
      }
      return toAdminDto(card);
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
  throw new Error('Could not generate a unique gift card code');
};

export const listGiftCards = async (): Promise<AdminGiftCardDto[]> =>
  (await GiftCard.find().sort({ createdAt: -1 }).lean<GiftCardLean[]>().exec()).map(toAdminDto);

export const setGiftCardActive = async (
  id: string,
  isActive: boolean
): Promise<AdminGiftCardDto> => {
  const card = await GiftCard.findByIdAndUpdate(id, { $set: { isActive } }, { new: true })
    .lean<GiftCardLean>()
    .exec();
  if (!card) throw new NotFoundError('Gift card not found');
  return toAdminDto(card);
};

export const resendGiftCardEmail = async (id: string): Promise<void> => {
  const card = await GiftCard.findById(id).lean<GiftCardLean>().exec();
  if (!card) throw new NotFoundError('Gift card not found');
  await sendGiftCardEmail(card);
};
