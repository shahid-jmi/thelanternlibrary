import {
  BookOpen,
  Coffee,
  Feather,
  Frame,
  Gift,
  Image,
  Mail,
  PenLine,
  ShoppingBag,
  Smartphone,
  Stamp,
  Sticker,
  Tag,
  type LucideIcon,
} from 'lucide-react';

// Categories are admin-managed and carry no icon of their own, so pick one
// from keywords in the slug (language-independent, unlike the name). Order
// matters: the first match wins. Anything unrecognised gets a plain tag.
const RULES: [RegExp, LucideIcon][] = [
  [/phone|mobile|case|cover/, Smartphone],
  [/postcard|card/, Mail],
  [/stamp/, Stamp],
  [/letter|typewrit|handwrit/, PenLine],
  [/sticker/, Sticker],
  [/tote|bag/, ShoppingBag],
  [/coaster|mug|cup/, Coffee],
  [/poem|poetry|verse/, Feather],
  [/frame|glass/, Frame],
  [/wall|hanging|canvas|print|poster|art/, Image],
  [/book|novel|read/, BookOpen],
  [/gift|hamper|bundle/, Gift],
];

export function categoryIcon(slug: string): LucideIcon {
  const key = slug.toLowerCase();
  return RULES.find(([pattern]) => pattern.test(key))?.[1] ?? Tag;
}
