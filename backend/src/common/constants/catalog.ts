// Something a customer can put in a cart. Books and products live in separate
// collections, so every cart line, order line, and stock movement records
// which kind of item it points at alongside its id.
export const ITEM_TYPES = ['book', 'product'] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

// Rough parcel size, used instead of exact weights to price delivery. Books
// default to "standard"; products inherit their category's class unless the
// product overrides it.
export const SHIPPING_CLASSES = ['light', 'standard', 'heavy'] as const;
export type ShippingClass = (typeof SHIPPING_CLASSES)[number];
export const DEFAULT_SHIPPING_CLASS: ShippingClass = 'standard';

// What the storefront shows. "untracked" means the shop hasn't counted this
// item yet (stock is null) — it stays orderable with no quantity limit.
export const STOCK_STATUSES = ['in_stock', 'low_stock', 'out_of_stock', 'untracked'] as const;
export type StockStatus = (typeof STOCK_STATUSES)[number];

// Public list paging (books and products): a few rows of the grid by
// default, capped so one request can't pull the whole catalogue.
export const CATALOG_DEFAULT_PAGE_SIZE = 24;
export const CATALOG_MAX_PAGE_SIZE = 60;

// Storefront list orderings. Newest is the default everywhere.
export const CATALOG_SORTS = ['newest', 'price_asc', 'price_desc', 'title'] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];

// The Mongo sort for an ordering. `titleField` is the English title/name
// field; _id always breaks ties so paging is stable.
export const catalogSortSpec = (sort: CatalogSort, titleField: string): Record<string, 1 | -1> => {
  switch (sort) {
    case 'price_asc':
      return { price: 1, _id: -1 };
    case 'price_desc':
      return { price: -1, _id: -1 };
    case 'title':
      return { [titleField]: 1, _id: 1 };
    default:
      return { createdAt: -1, _id: -1 };
  }
};
