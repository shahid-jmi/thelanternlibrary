import {
  BookOpen,
  Boxes,
  CalendarHeart,
  ChartColumn,
  ClipboardList,
  Gift,
  History,
  Images,
  ListTree,
  Mail,
  MessageSquareQuote,
  Package,
  Settings,
  Star,
  Tags,
  TicketPercent,
  UserRound,
  type LucideIcon,
} from 'lucide-react';

// The admin's sections: shared by the sidebar/rail (AdminLayout) and the
// dashboard page that shows them as tabs.

export const DASHBOARD_TABS = [
  'books',
  'products',
  'categories',
  'bookOptions',
  'orders',
  'stock',
  'customers',
  'coupons',
  'giftCards',
  'newsletter',
  'reports',
  'activity',
  'reviews',
  'gallery',
  'testimonials',
  'gatherings',
  'settings',
] as const;
export type DashboardTab = (typeof DASHBOARD_TABS)[number];

export const isDashboardTab = (value: string | null): value is DashboardTab =>
  DASHBOARD_TABS.includes(value as DashboardTab);

export const TAB_ICONS: Record<DashboardTab, LucideIcon> = {
  books: BookOpen,
  products: Package,
  categories: Tags,
  bookOptions: ListTree,
  orders: ClipboardList,
  stock: Boxes,
  customers: UserRound,
  coupons: TicketPercent,
  giftCards: Gift,
  newsletter: Mail,
  reports: ChartColumn,
  activity: History,
  reviews: Star,
  gallery: Images,
  testimonials: MessageSquareQuote,
  gatherings: CalendarHeart,
  settings: Settings,
};

// Each sidebar group has a brand colour for its icons and the page header,
// so the sections are told apart at a glance.
export const GROUP_TONES = {
  sales: { text: 'text-ember', tile: 'bg-ember/10 text-ember', dot: 'bg-ember' },
  catalog: { text: 'text-lake', tile: 'bg-lake/12 text-lake', dot: 'bg-lake' },
  content: { text: 'text-accent', tile: 'bg-gold/15 text-accent', dot: 'bg-gold' },
  store: {
    text: 'text-[var(--icon-color)]',
    tile: 'bg-primary/10 text-primary',
    dot: 'bg-primary',
  },
} as const;
export type GroupTone = (typeof GROUP_TONES)[keyof typeof GROUP_TONES];

// Within each group, the sections staff open most come first: daily work
// (orders, stock, reviews) above setup that changes rarely (categories,
// newsletter export, the change log).
export const NAV_GROUPS: { labelKey: string; tone: GroupTone; tabs: DashboardTab[] }[] = [
  {
    labelKey: 'admin.nav.group.sales',
    tone: GROUP_TONES.sales,
    tabs: ['orders', 'customers', 'giftCards', 'coupons', 'reports', 'newsletter'],
  },
  {
    labelKey: 'admin.nav.group.catalog',
    tone: GROUP_TONES.catalog,
    tabs: ['books', 'products', 'stock', 'categories', 'bookOptions'],
  },
  {
    labelKey: 'admin.nav.group.content',
    tone: GROUP_TONES.content,
    tabs: ['reviews', 'gatherings', 'testimonials', 'gallery'],
  },
  { labelKey: 'admin.nav.group.store', tone: GROUP_TONES.store, tabs: ['settings', 'activity'] },
];

export const toneOf = (id: DashboardTab) =>
  NAV_GROUPS.find((group) => group.tabs.includes(id))?.tone ?? GROUP_TONES.store;

export const dashboardTabUrl = (id: DashboardTab) => `/admin/dashboard?tab=${id}`;

/**
 * Which sidebar entry a URL belongs to: a dashboard tab, the add/edit page
 * of a section (/admin/books/new → books), or an account page.
 */
export type AdminNavTarget = DashboardTab | 'admins' | 'password' | null;

const SECTION_PATHS: [prefix: string, tab: DashboardTab][] = [
  ['/admin/books', 'books'],
  ['/admin/products', 'products'],
  ['/admin/categories', 'categories'],
  ['/admin/gallery', 'gallery'],
  ['/admin/testimonials', 'testimonials'],
  ['/admin/gatherings', 'gatherings'],
  ['/admin/coupons', 'coupons'],
];

export function adminNavTarget(pathname: string, tabParam: string | null): AdminNavTarget {
  if (pathname === '/admin/dashboard') return isDashboardTab(tabParam) ? tabParam : 'books';
  if (pathname.startsWith('/admin/admins')) return 'admins';
  if (pathname === '/admin/change-password') return 'password';
  return SECTION_PATHS.find(([prefix]) => pathname.startsWith(`${prefix}/`))?.[1] ?? null;
}
