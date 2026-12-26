import type { Types } from 'mongoose';
import Admin, { type AdminAttrs, type AdminDocument, type AdminLean } from './admin.model.js';
import type { AdminRole } from '../admins/admin.constants.js';

export interface CreateAdminRecord {
  email: string;
  passwordHash: string;
  role: AdminRole;
  createdBy: string | null;
  mustChangePassword?: boolean;
  passwordChangedAt?: Date;
}

export const findByEmail = async (email: string): Promise<AdminDocument | null> =>
  Admin.findOne({ email: email.toLowerCase() }).exec();

export const findById = async (id: string): Promise<AdminDocument | null> =>
  Admin.findById(id).exec();

export const findByIdLean = async (id: string): Promise<AdminLean | null> =>
  Admin.findById(id).lean<AdminLean>().exec();

// Matches the token and clears it in a single atomic update, so two
// concurrent requests carrying the same link can't both redeem it. Bumping
// tokenVersion logs out any sessions held before the reset — the admin
// forgot their password, so an existing session may not be theirs.
// Deactivated admins can't redeem a link issued before deactivation.
export const redeemResetToken = async (
  tokenHash: string,
  passwordHash: string
): Promise<AdminLean | null> =>
  Admin.findOneAndUpdate(
    {
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
      isActive: true,
    },
    {
      passwordHash,
      mustChangePassword: false,
      passwordChangedAt: new Date(),
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
      $inc: { tokenVersion: 1 },
    },
    { new: true, runValidators: true }
  )
    .lean<AdminLean>()
    .exec();

// A sign-in upgrading an old hash. Written only while the stored hash is still
// the one just checked, so a password change made meanwhile isn't undone; and
// nothing else moves (passwordChangedAt, tokenVersion): it's the same password.
export const replacePasswordHash = async (
  id: Types.ObjectId,
  verifiedHash: string,
  newHash: string
): Promise<boolean> => {
  const result = await Admin.updateOne(
    { _id: id, passwordHash: verifiedHash },
    { $set: { passwordHash: newHash } }
  ).exec();
  return result.modifiedCount === 1;
};

export const findAll = async (): Promise<AdminLean[]> =>
  Admin.find().sort({ createdAt: -1 }).lean<AdminLean[]>().exec();

export const createAdmin = async (payload: CreateAdminRecord): Promise<AdminLean> => {
  const created = await Admin.create(payload as unknown as Partial<AdminAttrs>);
  return created.toObject() as unknown as AdminLean;
};

export const deleteById = async (id: string): Promise<AdminLean | null> =>
  Admin.findByIdAndDelete(id).lean<AdminLean>().exec();

export const deactivateById = async (id: string): Promise<AdminLean | null> =>
  Admin.findByIdAndUpdate(
    id,
    { isActive: false, $inc: { tokenVersion: 1 } },
    { new: true, runValidators: true }
  )
    .lean<AdminLean>()
    .exec();

export const reactivateById = async (id: string): Promise<AdminLean | null> =>
  Admin.findByIdAndUpdate(id, { isActive: true }, { new: true, runValidators: true })
    .lean<AdminLean>()
    .exec();

export const updateRoleById = async (id: string, role: AdminRole): Promise<AdminLean | null> =>
  Admin.findByIdAndUpdate(id, { role }, { new: true, runValidators: true })
    .lean<AdminLean>()
    .exec();

// Used for the super-admin "force password reset" flow. Bumping tokenVersion
// invalidates any sessions the admin already holds, mirroring deactivateById
// — a forced reset is a signal the current credentials may be compromised.
export const forcePasswordResetById = async (
  id: string,
  passwordHash: string
): Promise<AdminLean | null> =>
  Admin.findByIdAndUpdate(
    id,
    {
      passwordHash,
      mustChangePassword: true,
      passwordChangedAt: new Date(),
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
      $inc: { tokenVersion: 1 },
    },
    { new: true, runValidators: true }
  )
    .lean<AdminLean>()
    .exec();
