import Testimonial, { type TestimonialAttrs, type TestimonialLean } from './testimonial.model.js';

export const findPublished = async (limit: number): Promise<TestimonialLean[]> =>
  Testimonial.find({ isPublished: true })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean<TestimonialLean[]>()
    .exec();

export const findAll = async (): Promise<TestimonialLean[]> =>
  Testimonial.find().sort({ createdAt: -1 }).lean<TestimonialLean[]>().exec();

export const create = async (payload: TestimonialAttrs): Promise<TestimonialLean> => {
  const created = await Testimonial.create(payload);
  return created.toObject() as unknown as TestimonialLean;
};

export const updateById = async (
  id: string,
  payload: Partial<TestimonialAttrs>,
  unset: (keyof TestimonialAttrs)[] = []
): Promise<TestimonialLean | null> =>
  Testimonial.findByIdAndUpdate(
    id,
    {
      $set: payload,
      ...(unset.length ? { $unset: Object.fromEntries(unset.map((key) => [key, 1])) } : {}),
    },
    { new: true, runValidators: true }
  )
    .lean<TestimonialLean>()
    .exec();

export const deleteById = async (id: string): Promise<TestimonialLean | null> =>
  Testimonial.findByIdAndDelete(id).lean<TestimonialLean>().exec();
