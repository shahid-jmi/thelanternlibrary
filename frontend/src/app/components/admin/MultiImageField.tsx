import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, ImagePlus, Loader2, X } from 'lucide-react';
import { MAX_ITEM_IMAGES, type ImageUpload, type ItemImage } from '@/app/api/types';
import { cn } from '@/app/lib/cn';
import { prepareImageForUpload, UnsupportedImageError } from '@/app/lib/prepareImageUpload';

/** One tile in the field: a photo already saved, or one picked in this form. */
export type ImageSlot =
  | { kind: 'existing'; id: string; image: ItemImage }
  | { kind: 'new'; id: string; file: File; previewUrl: string };

export const slotsFromImages = (images: ItemImage[] = []): ImageSlot[] =>
  images.map((image) => ({ kind: 'existing', id: image._id, image }));

/** Turns the tiles into what the API expects: new files plus the final order. */
export function toImageUpload(slots: ImageSlot[]): ImageUpload {
  const files: File[] = [];
  const order = slots.map((slot) => {
    if (slot.kind === 'existing') return `existing:${slot.image._id}`;
    files.push(slot.file);
    return `new:${files.length - 1}`;
  });
  return { files, order };
}

let nextId = 0;

/**
 * Up to MAX_ITEM_IMAGES photos for a book or product. The first tile is the
 * cover; arrows (or drag and drop) reorder, × removes. Picked photos are
 * converted and shrunk in the browser first (HEIC included), as before.
 */
export default function MultiImageField({
  label,
  slots,
  onChange,
  onPreparingChange,
}: {
  label: string;
  slots: ImageSlot[];
  onChange: (slots: ImageSlot[]) => void;
  /** Lets the form block saving while photos are still being converted. */
  onPreparingChange?: (preparing: boolean) => void;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preparingCount, setPreparingCount] = useState(0);
  const [error, setError] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // Latest slots for async callbacks and unmount cleanup.
  const slotsRef = useRef(slots);
  slotsRef.current = slots;

  useEffect(() => {
    onPreparingChange?.(preparingCount > 0);
  }, [preparingCount, onPreparingChange]);

  // Free preview memory when the form goes away.
  useEffect(
    () => () => {
      for (const slot of slotsRef.current) {
        if (slot.kind === 'new') URL.revokeObjectURL(slot.previewUrl);
      }
    },
    []
  );

  const isEmpty = slots.length + preparingCount === 0;
  const room = MAX_ITEM_IMAGES - slots.length - preparingCount;

  const addFiles = async (picked: File[]) => {
    setError('');
    const accepted = picked.slice(0, Math.max(room, 0));
    if (picked.length > accepted.length) {
      setError(t('admin.images.tooMany', { max: MAX_ITEM_IMAGES }));
    }
    if (accepted.length === 0) return;

    setPreparingCount((count) => count + accepted.length);
    for (const file of accepted) {
      try {
        const prepared = await prepareImageForUpload(file);
        const slot: ImageSlot = {
          kind: 'new',
          id: `new-${nextId++}`,
          file: prepared,
          previewUrl: URL.createObjectURL(prepared),
        };
        onChange([...slotsRef.current, slot]);
      } catch (err) {
        setError(
          t(
            err instanceof UnsupportedImageError
              ? 'admin.form.imageUnsupported'
              : 'admin.form.imageProcessFailed'
          )
        );
      } finally {
        setPreparingCount((count) => count - 1);
      }
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= slots.length || from === to) return;
    const next = [...slots];
    const [slot] = next.splice(from, 1);
    next.splice(to, 0, slot!);
    onChange(next);
  };

  const remove = (index: number) => {
    const slot = slots[index];
    if (slot?.kind === 'new') URL.revokeObjectURL(slot.previewUrl);
    onChange(slots.filter((_, i) => i !== index));
  };

  return (
    <div
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes('Files')) event.preventDefault();
      }}
      onDrop={(event) => {
        // Photo files from the computer; dragging a tile only reorders.
        if (dragIndex !== null || event.dataTransfer.files.length === 0) return;
        event.preventDefault();
        void addFiles(Array.from(event.dataTransfer.files));
      }}
    >
      <p className="mb-1 text-sm">{label}</p>
      <p className="mb-3 text-xs opacity-70">{t('admin.images.hint', { max: MAX_ITEM_IMAGES })}</p>

      {/* Phones: three even columns with thumb-sized controls (no drag on
          touch, so the arrows do the reordering). Larger screens: fixed tiles. */}
      <ul className="grid grid-cols-3 gap-3 sm:flex sm:flex-wrap">
        {slots.map((slot, index) => {
          const src = slot.kind === 'existing' ? slot.image.thumbUrl : slot.previewUrl;
          return (
            <li
              key={slot.id}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null) move(dragIndex, index);
                setDragIndex(null);
              }}
              onDragEnd={() => setDragIndex(null)}
              className={`group relative w-full cursor-grab active:cursor-grabbing sm:w-24 ${
                dragIndex === index ? 'opacity-40' : ''
              }`}
            >
              <img
                src={src}
                alt=""
                className={`aspect-[3/4] w-full rounded-sm border object-cover sm:w-24 ${
                  index === 0 ? 'border-ember ring-1 ring-ember' : 'border-border'
                }`}
              />
              {index === 0 && (
                <span className="absolute start-1 top-1 rounded-sm bg-ember px-1.5 py-0.5 text-[9px] uppercase tracking-[0.14em] text-ember-foreground">
                  {t('admin.images.cover')}
                </span>
              )}
              <button
                type="button"
                onClick={() => remove(index)}
                aria-label={t('admin.images.remove', { number: index + 1 })}
                className="absolute -end-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card shadow-sm transition hover:border-destructive hover:text-destructive sm:h-6 sm:w-6"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <div className="mt-1 flex justify-between">
                <button
                  type="button"
                  onClick={() => move(index, index - 1)}
                  disabled={index === 0}
                  aria-label={t('admin.images.moveEarlier', { number: index + 1 })}
                  className="flex h-9 w-9 items-center justify-center rounded-sm border border-border transition hover:bg-secondary disabled:opacity-30 sm:h-7 sm:w-7"
                >
                  <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() => move(index, index + 1)}
                  disabled={index === slots.length - 1}
                  aria-label={t('admin.images.moveLater', { number: index + 1 })}
                  className="flex h-9 w-9 items-center justify-center rounded-sm border border-border transition hover:bg-secondary disabled:opacity-30 sm:h-7 sm:w-7"
                >
                  <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                </button>
              </div>
            </li>
          );
        })}

        {Array.from({ length: preparingCount }, (_, index) => (
          <li
            key={`preparing-${index}`}
            className="flex aspect-[3/4] w-full items-center justify-center rounded-sm border border-border bg-input-background sm:w-24"
          >
            <Loader2 className="h-5 w-5 animate-spin opacity-60" />
          </li>
        ))}

        {room > 0 && (
          <li className={isEmpty ? 'col-span-3 w-full' : undefined}>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className={cn(
                'photo-drop flex w-full flex-col items-center justify-center rounded-lg border border-dashed transition',
                isEmpty ? 'min-h-40 gap-2.5 text-sm' : 'aspect-[3/4] gap-1.5 text-xs sm:w-24'
              )}
            >
              <ImagePlus
                strokeWidth={isEmpty ? 1.25 : 2}
                className={cn('text-[var(--tone,var(--ember))]', isEmpty ? 'h-9 w-9' : 'h-5 w-5')}
              />
              {isEmpty ? t('admin.images.drop') : t('admin.images.add')}
              <span className="opacity-70">
                {slots.length + preparingCount}/{MAX_ITEM_IMAGES}
              </span>
            </button>
          </li>
        )}
      </ul>

      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
        onChange={(event) => {
          const picked = Array.from(event.target.files ?? []);
          // Clear so picking the same photo again still fires.
          event.target.value = '';
          void addFiles(picked);
        }}
        className="hidden"
      />
    </div>
  );
}
