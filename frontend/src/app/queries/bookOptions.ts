import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createBookOption,
  deleteBookOption,
  getAdminBookOptions,
  getBookOptions,
  updateBookOption,
} from '@/app/api/bookOptions';
import type { BookOptionPayload, NewBookOptionPayload, PublicBookOption } from '@/app/api/types';
import { CONTENT_STALE_TIME } from '@/app/queries/staleTimes';

export const bookOptionKeys = {
  all: ['bookOptions'] as const,
  public: (lang: string) => ['bookOptions', 'public', lang] as const,
  admin: ['bookOptions', 'admin'] as const,
};

/** The genre and language lists, named in `lang`, hidden ones included. */
export function useBookOptions(lang: string) {
  return useQuery({
    queryKey: bookOptionKeys.public(lang),
    queryFn: () => getBookOptions(lang),
    staleTime: CONTENT_STALE_TIME,
  });
}

/** "sufi-poetry" → "Sufi poetry": shown until the lists load, or for a slug not in them. */
export const slugLabel = (slug: string): string => {
  const words = slug.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const nameIn = (list: PublicBookOption[] | undefined, slug: string) =>
  list?.find((option) => option.slug === slug)?.name || slugLabel(slug);

/**
 * What to call a book's genre and language ("poetry" → "Poetry" / "شاعری"),
 * from the lists the admin manages, plus the ones to offer in filters.
 */
export function useBookOptionNames(lang: string) {
  const { data } = useBookOptions(lang);
  return {
    genreName: (slug: string) => nameIn(data?.genres, slug),
    languageName: (slug: string) => nameIn(data?.languages, slug),
    /** On show (not hidden), in display order; empty until loaded. */
    genres: data?.genres.filter((option) => option.isActive) ?? [],
    languages: data?.languages.filter((option) => option.isActive) ?? [],
    loaded: Boolean(data),
  };
}

export function useAdminBookOptions() {
  return useQuery({
    queryKey: bookOptionKeys.admin,
    queryFn: getAdminBookOptions,
  });
}

type SaveBookOptionInput =
  { id: string; payload: BookOptionPayload } | { id?: undefined; payload: NewBookOptionPayload };

export function useSaveBookOption() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: {
      toast: (v: { id?: string }) => (v.id ? 'toast.bookOptionUpdated' : 'toast.bookOptionAdded'),
    },
    mutationFn: (input: SaveBookOptionInput) =>
      input.id !== undefined
        ? updateBookOption(input.id, input.payload)
        : createBookOption(input.payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bookOptionKeys.all }),
  });
}

export function useDeleteBookOption() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { toast: 'toast.bookOptionDeleted' },
    mutationFn: deleteBookOption,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bookOptionKeys.all }),
  });
}
