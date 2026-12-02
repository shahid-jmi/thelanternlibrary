import GalleryPhoto, { type GalleryPhotoAttrs, type GalleryPhotoLean } from './gallery.model.js';

export const findAllPhotos = async (): Promise<GalleryPhotoLean[]> =>
  GalleryPhoto.find().sort({ createdAt: -1 }).lean<GalleryPhotoLean[]>().exec();

export const countPhotos = async (): Promise<number> => GalleryPhoto.countDocuments().exec();

export const findById = async (id: string): Promise<GalleryPhotoLean | null> =>
  GalleryPhoto.findById(id).lean<GalleryPhotoLean>().exec();

export const createPhoto = async (payload: GalleryPhotoAttrs): Promise<GalleryPhotoLean> => {
  const created = await GalleryPhoto.create(payload);
  return created.toObject() as unknown as GalleryPhotoLean;
};

export const updatePhotoById = async (
  id: string,
  payload: Partial<GalleryPhotoAttrs>,
  unset: (keyof GalleryPhotoAttrs)[] = []
): Promise<GalleryPhotoLean | null> =>
  GalleryPhoto.findByIdAndUpdate(
    id,
    {
      $set: payload,
      ...(unset.length ? { $unset: Object.fromEntries(unset.map((key) => [key, 1])) } : {}),
    },
    { new: true, runValidators: true }
  )
    .lean<GalleryPhotoLean>()
    .exec();

export const deletePhotoById = async (id: string): Promise<GalleryPhotoLean | null> =>
  GalleryPhoto.findByIdAndDelete(id).lean<GalleryPhotoLean>().exec();
