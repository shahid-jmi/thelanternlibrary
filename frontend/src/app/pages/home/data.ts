import { Armchair, Coffee, Lamp, Library } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

// "What We Offer" used to be this static array — it's now driven by live
// admin-managed categories (see OfferSection.tsx / useCategories).

// Labels are i18n keys — translated where they render.
export const MOSAIC: { numeral: string; labelKey: string; icon: LucideIcon; image: string }[] = [
  {
    numeral: 'i',
    labelKey: 'feeling.mosaic.lamplight',
    icon: Lamp,
    image:
      'https://images.pexels.com/photos/32824756/pexels-photo-32824756/free-photo-of-elegant-ornate-lantern-with-warm-glow-indoors.jpeg?cs=tinysrgb&w=800',
  },
  {
    numeral: 'ii',
    labelKey: 'feeling.mosaic.readingCorners',
    icon: Armchair,
    image:
      'https://images.pexels.com/photos/30710413/pexels-photo-30710413/free-photo-of-cozy-reading-nook-with-armchair-and-bookshelf.jpeg?cs=tinysrgb&w=800',
  },
  {
    numeral: 'iii',
    labelKey: 'feeling.mosaic.shelves',
    icon: Library,
    image:
      'https://images.pexels.com/photos/35615925/pexels-photo-35615925/free-photo-of-quiet-library-aisle-with-bookshelves.jpeg?cs=tinysrgb&w=800',
  },
  {
    numeral: 'iv',
    labelKey: 'feeling.mosaic.kahwa',
    icon: Coffee,
    image:
      'https://images.pexels.com/photos/34012546/pexels-photo-34012546/free-photo-of-cozy-still-life-with-tea-and-books.jpeg?cs=tinysrgb&w=800',
  },
];

// Quote, name and city live in the locale files under testimonials.<id>.*
// `tilt` gives each postcard a slightly different resting angle.
export const TESTIMONIALS = [
  { id: 'mehak', numeral: 'i', tilt: 'md:-rotate-[1.25deg]' },
  { id: 'arjun', numeral: 'ii', tilt: 'md:rotate-[0.75deg] md:translate-y-3' },
  { id: 'zoya', numeral: 'iii', tilt: 'md:-rotate-[0.5deg]' },
];

// Fallback tiles for the Instagram section, shown when the live feed
// (GET /instagram) is unavailable or returns nothing — e.g. before
// INSTAGRAM_ACCESS_TOKEN is set on the backend. Captions are i18n keys.
export const INSTAGRAM_POSTS = [
  {
    id: 1,
    captionKey: 'instagram.fallback.1',
    likes: 128,
    image:
      'https://images.pexels.com/photos/16390238/pexels-photo-16390238/free-photo-of-a-book-store-with-books-and-lamps-on-the-shelves.jpeg?cs=tinysrgb&w=600',
  },
  {
    id: 2,
    captionKey: 'instagram.fallback.2',
    likes: 94,
    image:
      'https://images.pexels.com/photos/35082910/pexels-photo-35082910/free-photo-of-browsing-books-at-a-cozy-bookstore.jpeg?cs=tinysrgb&w=600',
  },
  {
    id: 3,
    captionKey: 'instagram.fallback.3',
    likes: 156,
    image:
      'https://images.pexels.com/photos/37947892/pexels-photo-37947892/free-photo-of-vintage-postcards-tied-with-green-ribbon.jpeg?cs=tinysrgb&w=600',
  },
  {
    id: 4,
    captionKey: 'instagram.fallback.4',
    likes: 87,
    image:
      'https://images.pexels.com/photos/20228246/pexels-photo-20228246/free-photo-of-cup-with-tea-next-to-a-stack-of-books.jpeg?cs=tinysrgb&w=600',
  },
];

export const STEP_COLORS: Record<string, string> = {
  blue: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
  green: 'bg-green-500/15 text-green-600 dark:text-green-400',
  amber: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
};
