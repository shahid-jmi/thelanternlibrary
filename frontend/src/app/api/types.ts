export const TRANSLATION_LANGUAGES = ['en', 'ur'] as const;
export type TranslationLanguage = (typeof TRANSLATION_LANGUAGES)[number];

/**
 * A genre or language slug ("poetry", "urdu"). The lists are managed in the
 * admin (Genres & languages) and loaded from the API: see queries/bookOptions.
 */
export type BookGenre = string;
export type BookLanguage = string;

export const BOOK_OPTION_KINDS = ['genre', 'language'] as const;
export type BookOptionKind = (typeof BOOK_OPTION_KINDS)[number];

export interface PublicBookOption {
  slug: string;
  /** In the requested language. */
  name: string;
  /** false = hidden: still named on books that have it, left out of filters. */
  isActive: boolean;
}

export interface PublicBookOptions {
  genres: PublicBookOption[];
  languages: PublicBookOption[];
}

export interface AdminBookOption {
  _id: string;
  kind: BookOptionKind;
  slug: string;
  name: LocalizedText;
  isActive: boolean;
  /** Lower first. */
  sortOrder: number;
  /** Books that have it; only ones no book has can be deleted. */
  bookCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminBookOptions {
  genres: AdminBookOption[];
  languages: AdminBookOption[];
}

export interface BookOptionPayload {
  name: LocalizedText;
  isActive: boolean;
  /** Left out: after the others (new) or unchanged (edit). */
  sortOrder?: number;
}

/** Adding one also sets what it is and its fixed web address. */
export interface NewBookOptionPayload extends BookOptionPayload {
  kind: BookOptionKind;
  slug: string;
}

export interface CoverImage {
  url: string;
  key: string | null;
  /** The 480px copy (categories and gallery photos); see lib/coverImage. */
  thumbUrl?: string;
}

// Books and products hold up to this many photos (mirrors MAX_ITEM_IMAGES
// in backend/src/common/models/itemImage.ts). The first is the cover.
export const MAX_ITEM_IMAGES = 5;

/**
 * A book/product photo, stored in three sizes: `url` is the large copy
 * (1200px), `mediumUrl` the medium one (800px, what most phones pick for the
 * detail-page photo), `thumbUrl` the small one (480px, cards, thumbnails,
 * cart). `mediumUrl` is the large copy for photos that don't have one yet.
 */
export interface ItemImage {
  _id: string;
  url: string;
  mediumUrl?: string;
  thumbUrl: string;
}

/** The first image (or the placeholder), in every size. */
export interface ItemCover extends CoverImage {
  mediumUrl?: string;
  thumbUrl: string;
}

/** What the admin form sends: new files plus the final order. */
export interface ImageUpload {
  files: File[];
  /** "existing:<image _id>" or "new:<index into files>". */
  order: string[];
}

/** Storefront orderings (mirrors CATALOG_SORTS on the backend). */
export const CATALOG_SORTS = ['newest', 'price_asc', 'price_desc', 'title'] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];

export interface PublicBook {
  _id: string;
  /** Readable page address, e.g. "the-alchemist" (/book/the-alchemist). */
  slug: string;
  title: string;
  description: string;
  author: string;
  price: number;
  genre: BookGenre;
  language: BookLanguage;
  coverImage: ItemCover;
  images: ItemImage[];
  isAvailable: boolean;
  isFeatured: boolean;
  stockStatus: StockStatus;
  /** Copies left — only set when stock is low. */
  stockRemaining: number | null;
  /** Crossed-out "was" price while on sale; null = not on sale. */
  compareAtPrice: number | null;
  /** Average of published reviews (0 with none) and how many there are. */
  ratingAverage: number;
  ratingCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface LocalizedText {
  en: string;
  ur?: string;
}

export interface AdminBook extends Omit<PublicBook, 'title' | 'description'> {
  title: LocalizedText;
  description: LocalizedText;
  stock: number | null;
  lowStockThreshold: number | null;
  shippingClass: ShippingClass | null;
}

export interface BookPayload {
  title: LocalizedText;
  description: LocalizedText;
  author: string;
  price: number;
  /** Blank (null) = not on sale. */
  compareAtPrice: number | null;
  genre: BookGenre;
  language: BookLanguage;
  isAvailable: boolean;
  isFeatured: boolean;
  stock: number | null;
  lowStockThreshold: number | null;
  shippingClass: ShippingClass | null;
  /** Web address ("the-alchemist"); blank keeps the current one or makes one from the title. */
  slug: string;
}

export interface BookFilters {
  lang?: string;
  search?: string;
  genre?: string;
  language?: string;
  available?: string;
  /** 'true': only books on sale and not sold out (the catalog's "In stock only"). */
  inStock?: string;
  featured?: string;
  sort?: CatalogSort;
  page?: number;
  pageSize?: number;
}

export interface PublicBookPage {
  books: PublicBook[];
  /** Matching books across all pages. */
  total: number;
  page: number;
  pageSize: number;
}

/**
 * A product with personalization on: the customer writes a message for it
 * (a letter, a name to engrave…). `label` is what the box is called (null =
 * "Your message"); `maxLength` is the most characters it takes.
 */
export interface PersonalizationSpec {
  label: string | null;
  maxLength: number;
}

export interface PublicCategory {
  _id: string;
  name: string;
  slug: string;
  tagline: string | null;
  description: string | null;
  coverImage: CoverImage;
}

export interface AdminCategory {
  _id: string;
  name: LocalizedText;
  slug: string;
  tagline: LocalizedText | null;
  description: LocalizedText | null;
  coverImage: CoverImage;
  isActive: boolean;
  shippingClass: ShippingClass;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryPayload {
  name: LocalizedText;
  slug: string;
  tagline: LocalizedText;
  description?: LocalizedText;
  isActive: boolean;
  shippingClass: ShippingClass;
}

export interface PublicProduct {
  _id: string;
  /** Readable page address, e.g. "the-alchemist" (/book/the-alchemist). */
  slug: string;
  name: string;
  description: string;
  price: number;
  category: {
    _id: string;
    name: string;
    slug: string;
  };
  coverImage: ItemCover;
  images: ItemImage[];
  isAvailable: boolean;
  isFeatured: boolean;
  stockStatus: StockStatus;
  /** Copies left — only set when stock is low. */
  stockRemaining: number | null;
  /** Crossed-out "was" price while on sale; null = not on sale. */
  compareAtPrice: number | null;
  /** Average of published reviews (0 with none) and how many there are. */
  ratingAverage: number;
  ratingCount: number;
  /** Set when the customer writes a message for this product; null otherwise. */
  personalization: PersonalizationSpec | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminProduct extends Omit<PublicProduct, 'name' | 'description' | 'category'> {
  name: LocalizedText;
  description: LocalizedText;
  category: {
    _id: string;
    name: LocalizedText;
    tagline: LocalizedText | null;
    slug: string;
    isActive: boolean;
  };
  stock: number | null;
  lowStockThreshold: number | null;
  shippingClass: ShippingClass | null;
  personalizationEnabled: boolean;
  personalizationLabel: LocalizedText | null;
  /** null = the default limit. */
  personalizationMaxLength: number | null;
}

export interface ProductPayload {
  name: LocalizedText;
  description: LocalizedText;
  category: string;
  price: number;
  /** Blank (null) = not on sale. */
  compareAtPrice: number | null;
  isAvailable: boolean;
  isFeatured: boolean;
  stock: number | null;
  lowStockThreshold: number | null;
  shippingClass: ShippingClass | null;
  personalizationEnabled: boolean;
  /** Blank English = the default "Your message". */
  personalizationLabel: LocalizedText;
  /** null = the default limit. */
  personalizationMaxLength: number | null;
  /** Web address ("the-alchemist"); blank keeps the current one or makes one from the title. */
  slug: string;
}

export interface ProductFilters {
  lang?: string;
  sort?: CatalogSort;
  category?: string;
  available?: string;
  /** 'true': only products on sale and not sold out (the "In stock only" switch). */
  inStock?: string;
  featured?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface PublicProductPage {
  products: PublicProduct[];
  /** Matching products across all pages. */
  total: number;
  page: number;
  pageSize: number;
}

export const ITEM_TYPES = ['book', 'product'] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const SHIPPING_CLASSES = ['light', 'standard', 'heavy'] as const;
export type ShippingClass = (typeof SHIPPING_CLASSES)[number];

// "untracked" = the shop isn't counting stock for this item; always orderable.
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'untracked';

export const ORDER_STATUSES = [
  // Online orders: stock is held while the customer pays; "expired" if they never did.
  'awaiting_payment',
  'expired',
  'placed',
  'packed',
  'shipped',
  'delivered',
  'returned',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** Ways the admin can record a payment by hand. */
export const PAYMENT_METHODS = ['upi', 'bank_transfer', 'cash', 'card', 'other'] as const;
/** Any recorded method, including ones the system sets itself. */
export type PaymentMethod = (typeof PAYMENT_METHODS)[number] | 'gift_card' | 'online';

export const ORDER_VIEWS = [
  'to_ship',
  'attention',
  'unpaid',
  'shipped',
  'delivered',
  'returned',
  'cancelled',
  'awaiting_payment',
  'expired',
  'all',
] as const;
export type OrderView = (typeof ORDER_VIEWS)[number];

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
] as const;

export interface OrderLineInput {
  itemType: ItemType;
  itemId: string;
  quantity: number;
  /** Personalized lines only: the cart's id for the line, and the message. */
  lineId?: string;
  personalization?: string;
}

export interface CreateOrderPayload {
  items: OrderLineInput[];
  customerName: string;
  customerPhone: string;
  customerAltPhone?: string;
  customerEmail: string;
  addressLine: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  /** ISO code (India = 'IN'). Abroad, state and pincode are free text. */
  country?: string;
  note?: string;
  couponCode?: string;
  paymentPlan?: PaymentPlan;
  deliverySpeed?: DeliverySpeed;
  /** Ticked "email me about new arrivals and gatherings". */
  newsletter?: boolean;
  giftWrap?: boolean;
  giftNote?: string;
  giftCardCode?: string;
}

export interface OrderItem {
  itemType: ItemType;
  itemId: string;
  title: string;
  subtitle: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  coverImageUrl: string | null;
  shippingClass: ShippingClass;
  stockDeducted: boolean;
  /** The message written for this line, and what the product called it. */
  personalization: OrderPersonalization | null;
}

export interface OrderPersonalization {
  /** e.g. "Your letter"; null = "Your message". */
  label: string | null;
  message: string;
}

export interface PublicOrder {
  _id: string;
  orderNumber: string;
  items: Array<
    Pick<OrderItem, 'itemType' | 'title' | 'subtitle' | 'unitPrice' | 'quantity' | 'lineTotal'> & {
      hasPersonalization: boolean;
    }
  >;
  subtotal: number;
  /** Coupon savings; total = subtotal − discount + delivery. */
  discount: number;
  couponCode: string | null;
  deliveryCharge: number;
  paymentPlan: PaymentPlan;
  /** Cash-on-delivery fee, part of the total (0 for prepaid). */
  codFee: number;
  /** Gift wrapping asked for, and its fee (part of the total). */
  giftWrap: boolean;
  giftWrapFee: number;
  /** The customer's message for the parcel. */
  giftNote: string | null;
  /** A gift card that paid part of the total, and how much. */
  giftCardCode: string | null;
  giftCardAmount: number;
  total: number;
  deliverySpeed: DeliverySpeed;
  deliveryEstimate: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
  /** Guests only, right after ordering: the private link to this order. */
  accessToken?: string;
  /** Set when the customer pays on the site next. */
  payment?: PaymentSession | null;
}

export interface StatusEvent {
  status: OrderStatus;
  at: string;
  byEmail: string | null;
  note: string | null;
}

export interface InternalNote {
  text: string;
  byEmail: string | null;
  at: string;
}

export interface AdminOrder {
  _id: string;
  orderNumber: string;
  channel: 'whatsapp' | 'online';
  items: OrderItem[];
  itemCount: number;
  subtotal: number;
  /** Coupon savings; total = subtotal − discount + delivery. */
  discount: number;
  couponCode: string | null;
  deliveryCharge: number;
  paymentPlan: PaymentPlan;
  /** Cash-on-delivery fee, part of the total (0 for prepaid). */
  codFee: number;
  /** Gift wrapping asked for, and its fee (part of the total). */
  giftWrap: boolean;
  giftWrapFee: number;
  /** The customer's message for the parcel. */
  giftNote: string | null;
  /** A gift card that paid part of the total, and how much. */
  giftCardCode: string | null;
  giftCardAmount: number;
  total: number;
  deliveryRegion: 'local' | 'domestic' | 'international';
  deliveryZone: ShippingZone | null;
  deliverySpeed: DeliverySpeed;
  deliveryEstimate: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  customerAltPhone: string | null;
  customerEmail: string | null;
  addressLine: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  /** ISO code (India = 'IN'). Abroad, state and pincode are free text. */
  country: string;
  note: string | null;
  status: OrderStatus;
  statusHistory: StatusEvent[];
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  paidAt: string | null;
  gateway: {
    provider: 'razorpay';
    orderId: string | null;
    paymentId: string | null;
    amount: number;
  } | null;
  // Online orders awaiting payment: when the held stock is released.
  expiresAt: string | null;
  stockPending: boolean;
  shipment: {
    courier: string | null;
    trackingNumber: string | null;
    trackingUrl: string | null;
    shippedAt: string | null;
    deliveredAt: string | null;
  };
  internalNotes: InternalNote[];
  needsAttention: boolean;
  attentionReason: string | null;
  returnRequest: (ReturnRequest & { resolvedByEmail: string | null }) | null;
  receiptNumber: string | null;
  receiptGeneratedAt: string | null;
  isLegacy: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOrderPage {
  orders: AdminOrder[];
  total: number;
  page: number;
  pageSize: number;
}

export interface OrderFilters {
  view?: OrderView;
  search?: string;
  sort?: 'newest' | 'oldest';
  page?: number;
  pageSize?: number;
}

export interface OrderStatusUpdate {
  status: OrderStatus;
  courier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  note?: string;
}

export interface PaymentUpdate {
  paymentStatus: PaymentStatus;
  method?: PaymentMethod;
  note?: string;
  /** Online payments: how much Razorpay sends back (whole rupees). Default: all. */
  refundAmount?: number;
}

export interface AdminDashboard {
  orders: { toShip: number; needsAttention: number; unpaid: number; placedToday: number };
  revenue: { today: number; thisMonth: number };
  stock: { lowStock: number; outOfStock: number };
  /** Reviews held for approval. Optional until every backend sends it. */
  reviews?: { toApprove: number };
}

export const ADMIN_ROLES = ['admin', 'super_admin'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export interface AdminAccount {
  _id: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  createdBy: string | null;
  lastLoginAt: string | null;
  mustChangePassword: boolean;
  passwordChangedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAdminPayload {
  email: string;
  password: string;
  role: AdminRole;
}

export type InstagramMediaType = 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';

export interface InstagramPost {
  id: string;
  caption: string | null;
  mediaType: InstagramMediaType;
  imageUrl: string;
  permalink: string;
  likeCount: number | null;
  timestamp: string;
}

export interface InventoryItem {
  itemType: ItemType;
  _id: string;
  title: string;
  subtitle: string;
  price: number;
  coverImageUrl: string | null;
  isAvailable: boolean;
  stock: number | null;
  lowStockThreshold: number | null;
  effectiveLowStockThreshold: number;
  stockStatus: StockStatus;
}

export const INVENTORY_FILTERS = ['attention', 'low', 'out', 'untracked', 'all'] as const;
export type InventoryFilter = (typeof INVENTORY_FILTERS)[number];

export const MANUAL_STOCK_REASONS = ['restock', 'shop_sale', 'damaged', 'correction'] as const;
export type ManualStockReason = (typeof MANUAL_STOCK_REASONS)[number];

export type StockAdjustment =
  | { mode: 'add' | 'remove' | 'set'; quantity: number; reason?: ManualStockReason; note?: string }
  | { mode: 'untrack'; note?: string };

export type StockReason =
  | ManualStockReason
  | 'tracking_started'
  | 'tracking_stopped'
  | 'order_paid'
  | 'order_placed'
  | 'order_expired'
  | 'order_cancelled'
  | 'payment_reverted';

export interface StockMovement {
  _id: string;
  delta: number;
  stockAfter: number | null;
  reason: StockReason;
  note: string | null;
  orderId: string | null;
  orderNumber: string | null;
  byEmail: string | null;
  createdAt: string;
}

export interface OrderQuoteLine {
  itemType: ItemType;
  itemId: string;
  title: string;
  subtitle: string;
  coverImageUrl: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  shippingClass: ShippingClass;
  available: number | null;
  /** The cart's id for a personalized line; null for ordinary lines. */
  lineId: string | null;
  problem: string | null;
}

export interface OrderQuote {
  lines: OrderQuoteLine[];
  subtotal: number;
  /** Coupon savings (0 without a valid code). */
  discount: number;
  coupon: { code: string; description: string } | null;
  /** Why the code entered can't be used, if it can't. */
  couponError: string | null;
  deliveryCharge: number | null;
  freeDelivery: boolean;
  deliveryRegion: 'local' | 'domestic' | 'international' | null;
  /** Charged speed: standard unless express was asked for and is offered. */
  deliverySpeed: DeliverySpeed;
  deliveryZone: ShippingZone | null;
  /** Why the country chosen can't be delivered to, if it can't. */
  deliveryError: string | null;
  deliveryEstimate: string | null;
  standardEstimate: string | null;
  /** Express for this state, on top of standard; null = not offered (or no state yet). */
  express: { surcharge: number; estimate: string } | null;
  freeDeliveryRemaining: number | null;
  /** Whether cash on delivery can be picked; reason is null when COD is off (hide it). */
  cod: { available: boolean; fee: number; reason: string | null };
  paymentPlan: PaymentPlan;
  /** Included in total when COD is picked and allowed. */
  codFee: number;
  giftWrap: { available: boolean; fee: number };
  /** Included in total when gift wrap is picked and offered. */
  giftWrapFee: number;
  /** A gift card applied to this quote, what it holds and what it covers. */
  giftCard: { code: string; balance: number; applied: number } | null;
  giftCardError: string | null;
  giftCardAmount: number;
  total: number | null;
  canOrder: boolean;
}

export type PaymentPlan = 'prepaid' | 'cod';

export type DeliverySpeed = 'standard' | 'express';

/** Mirrors SHIPPING_ZONES in backend orders/countries.ts. */
export const SHIPPING_ZONES = [
  'neighbours',
  'middle_east',
  'europe',
  'north_america',
  'rest_of_world',
] as const;
export type ShippingZone = (typeof SHIPPING_ZONES)[number];

export interface ZoneSettings extends DeliveryRegionSettings {
  enabled: boolean;
  /** Free delivery to this zone from this subtotal (₹). null = never. */
  freeDeliveryThreshold: number | null;
}

export interface InternationalSettings {
  enabled: boolean;
  zones: Record<ShippingZone, ZoneSettings>;
  /** ISO codes not delivered to even when their zone is on. */
  blockedCountries: string[];
}

export interface PublicInternationalSettings {
  enabled: boolean;
  /** Countries checkout offers besides India (ISO codes). */
  countries: string[];
  zones: Record<
    ShippingZone,
    {
      enabled: boolean;
      estimate: string;
      freeDeliveryThreshold: number | null;
      /** The cheapest delivery charge to the zone (₹). Missing from older servers. */
      startingRate?: number;
    }
  >;
}

/** One rupee in each currency prices can be shown in (display only; checkout charges INR). */
export interface ExchangeRates {
  base: 'INR';
  /** When the provider last updated them (ISO); null when there are none. */
  updatedAt: string | null;
  /** Currency code → value of ₹1, in the order the picker offers them. */
  rates: Record<string, number>;
}

/** Express delivery for one region: added on top of the standard charge. */
export interface ExpressOption {
  enabled: boolean;
  surcharge: number;
  estimate: string;
}

export interface ExpressSettings {
  local: ExpressOption;
  domestic: ExpressOption;
}

/** Mirrors GIFT_NOTE_MAX_LENGTH in backend order.validators.ts. */
export const GIFT_NOTE_MAX_LENGTH = 300;

export const RETURN_REASONS = [
  'damaged',
  'wrong_item',
  'not_as_described',
  'changed_mind',
  'other',
] as const;
export type ReturnReason = (typeof RETURN_REASONS)[number];

export interface ReturnRequest {
  reason: ReturnReason;
  details: string;
  requestedAt: string;
  status: 'requested' | 'approved' | 'declined';
  resolvedAt: string | null;
  /** Shown to the customer with the decision. */
  resolutionNote: string | null;
}

export interface PublicSettings {
  storeName: string;
  freeDeliveryThreshold: number | null;
  processingTime: string;
  localStates: string[];
  estimates: { local: string; domestic: string };
  express: ExpressSettings;
  international: PublicInternationalSettings;
  /** For the contact and policy pages. */
  contact: {
    businessName: string;
    address: string;
    phone: string;
    email: string | null;
    grievanceOfficer: string;
  };
  cod: { enabled: boolean; fee: number; maxOrderTotal: number | null; localOnly: boolean };
  returns: ReturnSettings;
  returnWindowDays: number;
  /** Checkout takes payment on the site (Razorpay). False while the keys are unset: paying first is then unavailable. */
  onlinePayments: boolean;
  /** sellOnline is only true when the shop sells them and online payment is set up. */
  giftCards: GiftCardSaleSettings;
  /** Newsletter sign-ups are offered. Missing from older servers (treated as off). */
  newsletter?: { enabled: boolean };
  /** The first-visit offer's terms (no code); null or missing while there's none on. */
  welcomeOffer?: WelcomeOfferTerms | null;
  /** When a setting the policy pages quote last changed (ISO). Missing from older servers. */
  policiesChangedAt?: string | null;
  /** The shop is away until then (ISO), only while still ahead. Missing from older servers. */
  awayUntil?: string | null;
}

export interface CustomerAddress {
  _id: string;
  label: string;
  name: string;
  phone: string;
  altPhone: string;
  addressLine: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  /** ISO code (India = 'IN'). Abroad, state and pincode are free text. */
  country: string;
  isDefault: boolean;
}

export type CustomerAddressInput = Omit<CustomerAddress, '_id'>;

/** A line of the signed-in customer's saved cart (personalized lines keep their message). */
export interface SavedCartItem extends OrderLineInput {
  title: string;
  subtitle: string;
  price: number;
  coverImageUrl: string | null;
}

export interface SavedCart {
  items: SavedCartItem[];
}

export interface WishlistItemRef {
  itemType: ItemType;
  itemId: string;
}

export interface SavedWishlistItem extends WishlistItemRef {
  title: string;
  subtitle: string;
  price: number;
  coverImageUrl: string | null;
  isAvailable: boolean;
  stockStatus: StockStatus;
  needsPersonalization?: boolean;
  addedAt: string;
}

export interface SavedWishlist {
  items: SavedWishlistItem[];
}

export interface Customer {
  _id: string;
  email: string;
  name: string;
  phone: string;
  emailVerified: boolean;
  /** False for accounts created with Google that never set a password. */
  hasPassword: boolean;
  googleLinked: boolean;
  facebookLinked: boolean;
  /** "You left something in your cart" emails on. */
  cartReminders: boolean;
  addresses: CustomerAddress[];
  createdAt: string;
}

/**
 * The account's email isn't confirmed yet: a 6-digit code has been emailed,
 * and typing it in (verifyEmailCode) signs in. No session until then.
 */
export interface EmailCodeRequired {
  status: 'verify_email';
  email: string;
}

export interface CustomerSession {
  token: string;
  customer: Customer;
}

export interface CustomerOrder {
  _id: string;
  orderNumber: string;
  items: Array<
    Pick<
      OrderItem,
      | 'itemType'
      | 'itemId'
      | 'title'
      | 'subtitle'
      | 'unitPrice'
      | 'quantity'
      | 'lineTotal'
      | 'coverImageUrl'
      | 'personalization'
    >
  >;
  subtotal: number;
  /** Coupon savings; total = subtotal − discount + delivery. */
  discount: number;
  couponCode: string | null;
  deliveryCharge: number;
  paymentPlan: PaymentPlan;
  /** Cash-on-delivery fee, part of the total (0 for prepaid). */
  codFee: number;
  /** Gift wrapping asked for, and its fee (part of the total). */
  giftWrap: boolean;
  giftWrapFee: number;
  /** The customer's message for the parcel. */
  giftNote: string | null;
  /** A gift card that paid part of the total, and how much. */
  giftCardCode: string | null;
  giftCardAmount: number;
  total: number;
  deliverySpeed: DeliverySpeed;
  deliveryEstimate: string;
  customerName: string;
  customerPhone: string;
  addressLine: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  /** ISO code (India = 'IN'). Abroad, state and pincode are free text. */
  country: string;
  status: OrderStatus;
  timeline: Array<{ status: OrderStatus; at: string }>;
  paymentStatus: PaymentStatus;
  // Online orders awaiting payment: when the held stock is released.
  expiresAt: string | null;
  shipment: AdminOrder['shipment'];
  receiptAvailable: boolean;
  returnRequest: ReturnRequest | null;
  /** What the customer can do with the order right now. */
  canCancel: boolean;
  canRequestReturn: boolean;
  /** An online order still waiting on payment that can be paid now. */
  canPayOnline: boolean;
  createdAt: string;
}

export interface CustomerOrderPage {
  orders: CustomerOrder[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminCustomerSummary extends Customer {
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
  lastLoginAt: string | null;
}

export interface AdminCustomerPage {
  customers: AdminCustomerSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface StoreSettings {
  store: { name: string; address: string; phone: string; email: string | null };
  notificationEmail: string | null;
  delivery: {
    localStates: string[];
    local: DeliveryRegionSettings;
    domestic: DeliveryRegionSettings;
    freeDeliveryThreshold: number | null;
    processingTime: string;
    express: ExpressSettings;
  };
  inventory: { defaultLowStockThreshold: number };
  cod: {
    enabled: boolean;
    fee: number;
    maxOrderTotal: number | null;
    localOnly: boolean;
  };
  cartReminders: { enabled: boolean; delayHours: number };
  reviews: { requireApproval: boolean };
  legal: { businessName: string; grievanceOfficer: string };
  giftWrap: { enabled: boolean; fee: number };
  returns: ReturnSettings;
  international: InternationalSettings;
  giftCards: GiftCardSaleSettings;
  /** Off: no sign-ups in the shop, and it isn't mentioned. Unsubscribe links always work. */
  newsletter: { enabled: boolean };
  /** Away (holiday, travel) until then, ISO; null = replying as usual. */
  awayUntil?: string | null;
}

/** Which returns customers can request from their order page. */
export interface ReturnSettings {
  enabled: boolean;
  /** Also accept unwanted items; off = only damaged, wrong or not as described. */
  changeOfMind: boolean;
  windowDays: number;
}

export interface DeliveryRegionSettings {
  rates: Record<ShippingClass, number>;
  itemsIncluded: number;
  extraItemCharge: number;
  estimate: string;
}

/** Which page a social sign-in button was pressed on. */
export type SignInIntent = 'signin' | 'signup';

/**
 * Result of Google/Facebook sign-in. "no_account" means it was pressed on the
 * sign-in page and no account exists yet — nothing was created; the customer
 * is asked to confirm first.
 */
export type SocialSignInResult =
  | ({ status: 'signed_in'; isNewAccount: boolean } & CustomerSession)
  | EmailCodeRequired
  | { status: 'no_account'; email: string | null; name: string; pendingToken?: string }
  | { status: 'needs_email'; pendingToken: string; name: string };

// Mirrors GALLERY_MAX_PHOTOS on the backend (gallery.constants.ts).
export const GALLERY_MAX_PHOTOS = 12;

export interface PublicGalleryPhoto {
  _id: string;
  caption: string;
  eventYear: number | null;
  image: CoverImage;
}

export interface AdminGalleryPhoto {
  _id: string;
  caption: LocalizedText;
  eventYear: number | null;
  image: CoverImage;
  createdAt: string;
  updatedAt: string;
}

export interface GalleryPhotoPayload {
  caption: LocalizedText;
  eventYear: number | null;
}

// Mirrors TESTIMONIAL_QUOTE_MAX_LENGTH on the backend (testimonial.constants.ts).
export const TESTIMONIAL_QUOTE_MAX_LENGTH = 400;
// The homepage hides its reader-notes section until at least this many are published.
export const TESTIMONIALS_MIN_TO_SHOW = 3;

export interface PublicTestimonial {
  _id: string;
  quote: string;
  name: string;
  city: string | null;
}

export interface AdminTestimonial {
  _id: string;
  quote: LocalizedText;
  name: LocalizedText;
  city: LocalizedText | null;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TestimonialPayload {
  quote: LocalizedText;
  name: LocalizedText;
  /** Omit to show no city. */
  city?: LocalizedText;
  isPublished: boolean;
}

// ── Chai Khana gatherings ──

// Mirrors GATHERING_MAX_SEATS_PER_REGISTRATION on the backend.
export const GATHERING_MAX_SEATS_PER_REGISTRATION = 4;

export interface PublicGathering {
  _id: string;
  title: string;
  description: string | null;
  venue: string;
  startsAt: string;
  capacity: number | null;
  /** null when there is no seat limit. */
  seatsLeft: number | null;
  registrationOpen: boolean;
}

export interface AdminGathering {
  _id: string;
  title: LocalizedText;
  description: LocalizedText | null;
  venue: LocalizedText;
  startsAt: string;
  capacity: number | null;
  isLive: boolean;
  registrationCount: number;
  seatsTaken: number;
  createdAt: string;
  updatedAt: string;
}

export interface GatheringPayload {
  title: LocalizedText;
  venue: LocalizedText;
  description?: LocalizedText;
  startsAt: string;
  capacity: number;
  isLive: boolean;
}

export interface GatheringRegistrationPayload {
  name: string;
  phone: string;
  email?: string;
  seats: number;
  note?: string;
}

export interface AdminGatheringRegistration {
  _id: string;
  name: string;
  phone: string;
  email: string | null;
  seats: number;
  note: string | null;
  createdAt: string;
}

// ── Coupons ──

export const DISCOUNT_TYPES = ['percent', 'fixed'] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export interface CouponPayload {
  code: string;
  description: string;
  discountType: DiscountType;
  /** Percent (1–100) or whole rupees off. */
  value: number;
  /** Cap on a percent discount; null = none. */
  maxDiscount: number | null;
  minSubtotal: number | null;
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number | null;
  oncePerCustomer: boolean;
  /** Only for someone with no earlier order (by account, phone or email). */
  firstOrderOnly: boolean;
  /** Only for a signed-in customer; guests are asked to sign in. */
  signedInOnly: boolean;
  /**
   * Announced on the site (popup, checkout card, account line). Of these, the
   * newest usable one is shown; off for private codes.
   */
  showInPopup: boolean;
  isActive: boolean;
}

/** The offer the shop announces: the newest usable coupon shown in the popup (see lib/welcomeOffer). */
export interface WelcomeOfferTerms {
  /** Tells offers apart: the browser remembers which it has shown. */
  id: string;
  /** The headline, written by the admin. */
  description: string;
  discountType: DiscountType;
  value: number;
  /** Percent offers: at most this many rupees off. null = no cap. */
  maxDiscount: number | null;
  /** Smallest order it works on. null = any. */
  minSubtotal: number | null;
  /** ISO; null = no end date. */
  endsAt: string | null;
  firstOrderOnly: boolean;
  signedInOnly: boolean;
  /** The code, for offers anyone can use; null for signed-in-only ones. */
  code: string | null;
}

/** For a signed-in customer: whether their next order can have it, and the code. */
export interface CustomerWelcomeOffer {
  eligible: boolean;
  offer: (WelcomeOfferTerms & { code: string }) | null;
}

export interface AdminCoupon extends CouponPayload {
  _id: string;
  usedCount: number;
  createdAt: string;
  updatedAt: string;
}

// ── Reviews ──

export const REVIEW_BODY_MAX_LENGTH = 1000;

export interface PublicReview {
  _id: string;
  displayName: string;
  rating: number;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface ItemReviewPage {
  reviews: PublicReview[];
  total: number;
  page: number;
  pageSize: number;
  average: number;
  /** How many 1★ … 5★ reviews (index 0 = 1 star). */
  distribution: [number, number, number, number, number];
}

export interface MyReviewStatus {
  canReview: boolean;
  review: (PublicReview & { isHidden: boolean; isApproved: boolean }) | null;
}

export interface ReviewPayload {
  itemType: ItemType;
  itemId: string;
  rating: number;
  body: string;
}

export interface AdminReview extends PublicReview {
  itemType: ItemType;
  itemId: string;
  itemTitle: string;
  customerId: string;
  isHidden: boolean;
  /** False while waiting for approval (when the store requires it). */
  isApproved: boolean;
}

export interface AdminReviewPage {
  reviews: AdminReview[];
  total: number;
  page: number;
  pageSize: number;
}

export type AdminReviewStatus = 'all' | 'pending' | 'visible' | 'hidden';

// ── Gift cards ──

export interface AdminGiftCard {
  _id: string;
  code: string;
  initialValue: number;
  balance: number;
  recipientName: string;
  recipientEmail: string | null;
  senderName: string;
  message: string;
  expiresAt: string;
  isActive: boolean;
  issuedByEmail: string | null;
  /** Bought on the site: who bought it, and the Razorpay payment. */
  sale: { reference: string; buyerName: string; buyerEmail: string; paymentId: string } | null;
  redemptions: Array<{ order: string; orderNumber: string; amount: number; at: string }>;
  createdAt: string;
}

/** Gift cards bought on the site. */
export interface GiftCardSaleSettings {
  sellOnline: boolean;
  minAmount: number;
  maxAmount: number;
}

export interface GiftCardPurchasePayload {
  amount: number;
  buyerName: string;
  buyerEmail: string;
  recipientName: string;
  recipientEmail: string;
  /** Who the card's email goes to. */
  deliverTo: 'recipient' | 'buyer';
  message: string;
}

export interface StartedGiftCardPurchase {
  _id: string;
  reference: string;
  amount: number;
  payment: PaymentSession;
}

export interface CompletedGiftCardPurchase {
  reference: string;
  amount: number;
  recipientName: string;
  emailedTo: string;
  /** null if issuing failed (the shop sends it by hand). */
  code: string | null;
  expiresAt: string | null;
}

export interface IssueGiftCardPayload {
  value: number;
  recipientName: string;
  recipientEmail: string;
  senderName: string;
  message: string;
  sendEmail: boolean;
}

// ── Online payment (Razorpay) ──

export interface PaymentSession {
  provider: 'razorpay';
  keyId: string;
  razorpayOrderId: string;
  /** Paise. */
  amount: number;
  currency: 'INR';
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
  expiresAt: string | null;
}

export interface PaymentProof {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

/** One page of an admin list (books, products, coupons, gift cards, stock). */
export interface AdminPage<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** What every paged admin list accepts: the page, and a search over all records. */
export interface AdminListParams {
  page: number;
  search?: string;
}
