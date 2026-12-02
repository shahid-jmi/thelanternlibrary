import type { Types } from 'mongoose';
import type { LocalizedText } from '../../common/models/localizedText.js';
import type { TranslationLanguage } from '../../common/constants/languages.js';
import { getLocalizedField } from '../../common/utils/localize.js';
import type { GatheringLean } from './gathering.model.js';
import type { RegistrationLean } from './registration.model.js';

export interface PublicGatheringDto {
  _id: Types.ObjectId;
  title: string;
  description: string | null;
  venue: string;
  startsAt: Date;
  capacity: number | null;
  // null when there is no seat limit.
  seatsLeft: number | null;
  registrationOpen: boolean;
}

export interface AdminGatheringDto {
  _id: Types.ObjectId;
  title: LocalizedText;
  description: LocalizedText | null;
  venue: LocalizedText;
  startsAt: Date;
  capacity: number | null;
  isLive: boolean;
  registrationCount: number;
  seatsTaken: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminRegistrationDto {
  _id: Types.ObjectId;
  name: string;
  phone: string;
  email: string | null;
  seats: number;
  note: string | null;
  createdAt: Date;
}

export interface SeatTotals {
  registrationCount: number;
  seatsTaken: number;
}

export const seatsLeftOf = (capacity: number | undefined, seatsTaken: number): number | null =>
  capacity ? Math.max(capacity - seatsTaken, 0) : null;

export const isRegistrationOpen = (
  gathering: GatheringLean,
  seatsTaken: number,
  now = new Date()
): boolean => {
  if (!gathering.isLive || gathering.startsAt <= now) return false;
  const left = seatsLeftOf(gathering.capacity, seatsTaken);
  return left === null || left > 0;
};

export const toPublicGatheringDto = (
  gathering: GatheringLean,
  seatsTaken: number,
  lang: TranslationLanguage = 'en'
): PublicGatheringDto => ({
  _id: gathering._id,
  title: getLocalizedField(gathering.title, lang),
  description: gathering.description ? getLocalizedField(gathering.description, lang) : null,
  venue: getLocalizedField(gathering.venue, lang),
  startsAt: gathering.startsAt,
  capacity: gathering.capacity ?? null,
  seatsLeft: seatsLeftOf(gathering.capacity, seatsTaken),
  registrationOpen: isRegistrationOpen(gathering, seatsTaken),
});

export const toAdminGatheringDto = (
  gathering: GatheringLean,
  totals: SeatTotals
): AdminGatheringDto => ({
  _id: gathering._id,
  title: gathering.title,
  description: gathering.description ?? null,
  venue: gathering.venue,
  startsAt: gathering.startsAt,
  capacity: gathering.capacity ?? null,
  isLive: gathering.isLive,
  registrationCount: totals.registrationCount,
  seatsTaken: totals.seatsTaken,
  createdAt: gathering.createdAt,
  updatedAt: gathering.updatedAt,
});

export const toAdminRegistrationDto = (registration: RegistrationLean): AdminRegistrationDto => ({
  _id: registration._id,
  name: registration.name,
  phone: registration.phone,
  email: registration.email ?? null,
  seats: registration.seats,
  note: registration.note ?? null,
  createdAt: registration.createdAt,
});
