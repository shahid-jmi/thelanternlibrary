import { Types } from 'mongoose';
import Gathering, { type GatheringAttrs, type GatheringLean } from './gathering.model.js';
import GatheringRegistration, {
  type RegistrationAttrs,
  type RegistrationLean,
} from './registration.model.js';
import type { SeatTotals } from './gathering.mapper.js';

export const findAll = async (): Promise<GatheringLean[]> =>
  Gathering.find().sort({ startsAt: -1 }).lean<GatheringLean[]>().exec();

export const findLive = async (): Promise<GatheringLean | null> =>
  Gathering.findOne({ isLive: true }).lean<GatheringLean>().exec();

export const findById = async (id: string): Promise<GatheringLean | null> =>
  Gathering.findById(id).lean<GatheringLean>().exec();

export const create = async (payload: GatheringAttrs): Promise<GatheringLean> => {
  const created = await Gathering.create(payload);
  return created.toObject() as unknown as GatheringLean;
};

export const updateById = async (
  id: string,
  payload: Partial<GatheringAttrs>,
  unset: (keyof GatheringAttrs)[] = []
): Promise<GatheringLean | null> =>
  Gathering.findByIdAndUpdate(
    id,
    {
      $set: payload,
      ...(unset.length ? { $unset: Object.fromEntries(unset.map((key) => [key, 1])) } : {}),
    },
    { new: true, runValidators: true }
  )
    .lean<GatheringLean>()
    .exec();

/** Takes every other gathering offline, so only one is ever live. */
export const unsetLiveExcept = async (id: Types.ObjectId | string): Promise<void> => {
  await Gathering.updateMany({ _id: { $ne: id }, isLive: true }, { $set: { isLive: false } });
};

export const deleteById = async (id: string): Promise<GatheringLean | null> =>
  Gathering.findByIdAndDelete(id).lean<GatheringLean>().exec();

export const seatTotalsFor = async (ids: Types.ObjectId[]): Promise<Map<string, SeatTotals>> => {
  const rows = await GatheringRegistration.aggregate<{
    _id: Types.ObjectId;
    registrationCount: number;
    seatsTaken: number;
  }>([
    { $match: { gathering: { $in: ids } } },
    {
      $group: {
        _id: '$gathering',
        registrationCount: { $sum: 1 },
        seatsTaken: { $sum: '$seats' },
      },
    },
  ]);
  return new Map(
    rows.map((row) => [
      row._id.toString(),
      { registrationCount: row.registrationCount, seatsTaken: row.seatsTaken },
    ])
  );
};

export const findRegistrations = async (gatheringId: string): Promise<RegistrationLean[]> =>
  GatheringRegistration.find({ gathering: new Types.ObjectId(gatheringId) })
    .sort({ createdAt: -1 })
    .lean<RegistrationLean[]>()
    .exec();

export const registrationExists = async (
  gatheringId: Types.ObjectId,
  phoneKey: string
): Promise<boolean> =>
  Boolean(await GatheringRegistration.exists({ gathering: gatheringId, phoneKey }));

export const createRegistration = async (payload: RegistrationAttrs): Promise<RegistrationLean> => {
  const created = await GatheringRegistration.create(payload);
  return created.toObject() as unknown as RegistrationLean;
};

export const deleteRegistration = async (
  gatheringId: string,
  registrationId: string
): Promise<RegistrationLean | null> =>
  GatheringRegistration.findOneAndDelete({
    _id: registrationId,
    gathering: new Types.ObjectId(gatheringId),
  })
    .lean<RegistrationLean>()
    .exec();

export const deleteRegistrationsFor = async (gatheringId: string): Promise<void> => {
  await GatheringRegistration.deleteMany({ gathering: new Types.ObjectId(gatheringId) });
};
