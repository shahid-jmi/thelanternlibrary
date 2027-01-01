// Turns an admin request into a readable activity entry. Pure, so it can be
// tested without a server.

export interface DescribeInput {
  method: string;
  // Path after /admin/, e.g. "books/65f…/availability".
  path: string;
  body: Record<string, unknown>;
  // What the item looked like before the change, when it was loaded.
  before: { label?: string; price?: number } | null;
}

export interface Described {
  entityType: string;
  entityId: string | null;
  entityLabel: string;
  action: string;
  detail: string;
}

const ENTITY: Record<string, string> = {
  books: 'book',
  products: 'product',
  categories: 'category',
  'book-options': 'genre or language',
  coupons: 'coupon',
  orders: 'order',
  inventory: 'stock',
  settings: 'settings',
  admins: 'admin',
  reviews: 'review',
  newsletter: 'subscriber',
  gallery: 'gallery photo',
  testimonials: 'testimonial',
  gatherings: 'gathering',
  'gift-cards': 'gift card',
  customers: 'customer account',
};

const rupees = (value: unknown) =>
  typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')
    ? `₹${Number(value).toLocaleString('en-IN')}`
    : null;

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const englishOf = (value: unknown): string => {
  if (typeof value === 'string') {
    try {
      // Multipart forms send localized fields as JSON strings.
      return englishOf(JSON.parse(value));
    } catch {
      return value;
    }
  }
  return value && typeof value === 'object' ? text((value as { en?: unknown }).en) : '';
};
const yesNo = (value: unknown) => value === true || value === 'true';

const VERB: Record<string, string> = {
  POST: 'Added',
  PUT: 'Edited',
  DELETE: 'Deleted',
  PATCH: 'Changed',
};

export const describeActivity = ({ method, path, body, before }: DescribeInput): Described => {
  const [resource = '', id = null, sub = null] = path.split('/').filter(Boolean);
  const entityType = ENTITY[resource] ?? resource;
  const nameFromBody =
    englishOf(body.title) || englishOf(body.name) || text(body.code) || text(body.email);
  let entityId: string | null = id;
  let entityLabel = nameFromBody || before?.label || '';
  let action = `${VERB[method] ?? method} ${entityType}`;
  const details: string[] = [];

  // Price changes on books and products, with the old price when known.
  if ((resource === 'books' || resource === 'products') && body.price !== undefined) {
    const next = rupees(body.price);
    if (before?.price !== undefined && Number(body.price) !== before.price) {
      details.push(`Price ${rupees(before.price)} → ${next}`);
    } else if (method === 'POST' && next) {
      details.push(`Price ${next}`);
    }
  }

  if (sub === 'availability') {
    action = `${yesNo(body.isAvailable) ? 'Made available' : 'Made unavailable'}: ${entityType}`;
  } else if (sub === 'featured') {
    action = `${yesNo(body.isFeatured) ? 'Featured' : 'Unfeatured'}: ${entityType}`;
  } else if (resource === 'orders') {
    entityLabel = before?.label ?? '';
    if (sub === 'status') action = `Order marked ${text(body.status)}`;
    else if (sub === 'payment') action = `Payment marked ${text(body.paymentStatus)}`;
    else if (sub === 'delivery-charge') {
      action = 'Delivery charge changed';
      details.push(`Now ${rupees(body.deliveryCharge)}`);
    } else if (sub === 'notes') action = 'Order note added';
    else if (sub === 'resolve') action = 'Order attention resolved';
    else if (sub === 'return') action = `Return ${text(body.decision)}`;
  } else if (resource === 'inventory') {
    // inventory/<itemType>/<id>/adjustments
    entityId = sub;
    entityLabel = before?.label ?? '';
    action = 'Stock adjusted';
    const mode = text(body.mode);
    if (mode === 'untrack') details.push('Stopped tracking stock');
    else if (mode) details.push(`${mode} ${String(body.quantity ?? '')}`.trim());
  } else if (resource === 'settings') {
    entityId = null;
    entityLabel = 'Store settings';
    action = 'Settings saved';
  } else if (resource === 'reviews' && method === 'PATCH') {
    action =
      body.isApproved !== undefined
        ? 'Review approved'
        : yesNo(body.isHidden)
          ? 'Review hidden'
          : 'Review shown';
  } else if (resource === 'admins' && sub) {
    action = `Admin ${sub.replace(/-/g, ' ')}`;
  } else if (resource === 'books' && id === 'import') {
    entityId = null;
    action = 'Imported books';
    entityLabel = '';
  }

  return {
    entityType: resource === 'books' && id === 'import' ? 'book import' : entityType,
    entityId,
    entityLabel,
    action,
    detail: details.join(' · '),
  };
};
