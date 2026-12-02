import type { Types } from 'mongoose';
import ConflictError from '../../common/errors/ConflictError.js';
import NotFoundError from '../../common/errors/NotFoundError.js';
import type { TranslationLanguage } from '../../common/constants/languages.js';
import type { LocalizedText } from '../../common/models/localizedText.js';
import * as gatheringRepository from './gathering.repository.js';
import type { GatheringAttrs } from './gathering.model.js';
import {
  seatsLeftOf,
  toAdminGatheringDto,
  toAdminRegistrationDto,
  toPublicGatheringDto,
  type AdminGatheringDto,
  type AdminRegistrationDto,
  type PublicGatheringDto,
} from './gathering.mapper.js';
import type { RegisterInput, UpsertGatheringInput } from './gathering.validators.js';

const EMPTY_TOTALS = { registrationCount: 0, seatsTaken: 0 };
const DUPLICATE_PHONE_MESSAGE = 'This phone number is already registered for this gathering';

const clean = (text: { en: string; ur?: string }): LocalizedText =>
  text.ur ? { en: text.en, ur: text.ur } : { en: text.en };

const seatsTakenFor = async (id: Types.ObjectId): Promise<number> =>
  ((await gatheringRepository.seatTotalsFor([id])).get(id.toString()) ?? EMPTY_TOTALS).seatsTaken;

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;

// ── Public ──

export const getLiveGathering = async (
  lang: TranslationLanguage = 'en'
): Promise<PublicGatheringDto | null> => {
  const gathering = await gatheringRepository.findLive();
  if (!gathering) return null;
  return toPublicGatheringDto(gathering, await seatsTakenFor(gathering._id), lang);
};

export const register = async (
  gatheringId: string,
  input: RegisterInput
): Promise<{ seats: number }> => {
  const gathering = await gatheringRepository.findById(gatheringId);
  if (!gathering || !gathering.isLive) {
    throw new NotFoundError('This gathering is not open for registration');
  }
  if (gathering.startsAt <= new Date()) {
    throw new ConflictError('Registration for this gathering has closed');
  }

  const fullMessage = (left: number) =>
    left === 0 ? 'Sorry, this gathering is full' : `Only ${left} seat(s) left`;

  if (gathering.capacity) {
    const left = seatsLeftOf(gathering.capacity, await seatsTakenFor(gathering._id)) ?? 0;
    if (input.seats > left) throw new ConflictError(fullMessage(left));
  }

  // Checked here as well as by the unique index: on a fresh database the
  // index is built in the background and may not exist yet.
  const phoneKey = input.phone.replace(/\D/g, '');
  if (await gatheringRepository.registrationExists(gathering._id, phoneKey)) {
    throw new ConflictError(DUPLICATE_PHONE_MESSAGE);
  }

  let created;
  try {
    created = await gatheringRepository.createRegistration({
      gathering: gathering._id,
      name: input.name,
      phone: input.phone,
      phoneKey,
      seats: input.seats,
      ...(input.email ? { email: input.email } : {}),
      ...(input.note ? { note: input.note } : {}),
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new ConflictError(DUPLICATE_PHONE_MESSAGE);
    }
    throw error;
  }

  // Two people booking the last seats at the same moment can both pass the
  // check above; re-count after saving and back this one out if it overfilled.
  if (gathering.capacity) {
    const taken = await seatsTakenFor(gathering._id);
    if (taken > gathering.capacity) {
      await gatheringRepository.deleteRegistration(gatheringId, created._id.toString());
      const left = seatsLeftOf(gathering.capacity, taken - created.seats) ?? 0;
      throw new ConflictError(fullMessage(left));
    }
  }

  return { seats: created.seats };
};

// ── Admin ──

export const listAdminGatherings = async (): Promise<AdminGatheringDto[]> => {
  const gatherings = await gatheringRepository.findAll();
  const totals = await gatheringRepository.seatTotalsFor(gatherings.map((item) => item._id));
  return gatherings.map((item) =>
    toAdminGatheringDto(item, totals.get(item._id.toString()) ?? EMPTY_TOTALS)
  );
};

const toAdminWithTotals = async (
  gathering: NonNullable<Awaited<ReturnType<typeof gatheringRepository.findById>>>
): Promise<AdminGatheringDto> => {
  const totals = await gatheringRepository.seatTotalsFor([gathering._id]);
  return toAdminGatheringDto(gathering, totals.get(gathering._id.toString()) ?? EMPTY_TOTALS);
};

export const createGathering = async (input: UpsertGatheringInput): Promise<AdminGatheringDto> => {
  const created = await gatheringRepository.create({
    title: clean(input.title),
    venue: clean(input.venue),
    startsAt: input.startsAt,
    isLive: input.isLive,
    ...(input.description ? { description: clean(input.description) } : {}),
    ...(input.capacity ? { capacity: input.capacity } : {}),
  });
  if (created.isLive) await gatheringRepository.unsetLiveExcept(created._id);
  return toAdminWithTotals(created);
};

export const updateGathering = async (
  id: string,
  input: UpsertGatheringInput
): Promise<AdminGatheringDto> => {
  const update: Partial<GatheringAttrs> = {
    title: clean(input.title),
    venue: clean(input.venue),
    startsAt: input.startsAt,
    isLive: input.isLive,
  };
  const unset: (keyof GatheringAttrs)[] = [];
  if (input.description) update.description = clean(input.description);
  else unset.push('description');
  if (input.capacity) update.capacity = input.capacity;
  else unset.push('capacity');

  const updated = await gatheringRepository.updateById(id, update, unset);
  if (!updated) throw new NotFoundError('Gathering not found');
  if (updated.isLive) await gatheringRepository.unsetLiveExcept(updated._id);
  return toAdminWithTotals(updated);
};

export const setLive = async (id: string, isLive: boolean): Promise<AdminGatheringDto> => {
  const updated = await gatheringRepository.updateById(id, { isLive });
  if (!updated) throw new NotFoundError('Gathering not found');
  if (isLive) await gatheringRepository.unsetLiveExcept(updated._id);
  return toAdminWithTotals(updated);
};

export const deleteGathering = async (id: string): Promise<void> => {
  const deleted = await gatheringRepository.deleteById(id);
  if (!deleted) throw new NotFoundError('Gathering not found');
  await gatheringRepository.deleteRegistrationsFor(id);
};

export const listRegistrations = async (id: string): Promise<AdminRegistrationDto[]> => {
  const gathering = await gatheringRepository.findById(id);
  if (!gathering) throw new NotFoundError('Gathering not found');
  const registrations = await gatheringRepository.findRegistrations(id);
  return registrations.map(toAdminRegistrationDto);
};

export const deleteRegistration = async (id: string, registrationId: string): Promise<void> => {
  const deleted = await gatheringRepository.deleteRegistration(id, registrationId);
  if (!deleted) throw new NotFoundError('Registration not found');
};
