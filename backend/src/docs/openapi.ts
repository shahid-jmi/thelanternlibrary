import { ADMIN_ROLES } from '../modules/admins/admin.constants.js';
import {
  PUBLIC_BOOKS_DEFAULT_PAGE_SIZE,
  PUBLIC_BOOKS_MAX_PAGE_SIZE,
  TRANSLATION_LANGUAGES,
} from '../modules/books/book.constants.js';
import { BOOK_OPTION_KINDS } from '../modules/book-options/bookOption.constants.js';
import {
  DELIVERY_SPEEDS,
  ORDER_CHANNELS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_PLANS,
  PAYMENT_STATUSES,
  RETURN_REASONS,
} from '../modules/orders/order.model.js';
import { ORDER_VIEWS } from '../modules/orders/order.validators.js';
import {
  CATALOG_SORTS,
  ITEM_TYPES,
  SHIPPING_CLASSES,
  STOCK_STATUSES,
} from '../common/constants/catalog.js';
import { DISCOUNT_TYPES } from '../modules/coupons/coupon.model.js';
import { REVIEW_BODY_MAX_LENGTH } from '../modules/reviews/review.validators.js';
import { MANUAL_STOCK_REASONS, STOCK_REASONS } from '../modules/inventory/stockMovement.model.js';
import { INDIAN_STATES } from '../modules/orders/order.constants.js';
import {
  COUNTRY_CODES,
  INTERNATIONAL_COUNTRIES,
  SHIPPING_ZONES,
} from '../modules/orders/countries.js';
import {
  GALLERY_MAX_PHOTOS,
  GALLERY_MAX_YEAR,
  GALLERY_MIN_YEAR,
} from '../modules/gallery/gallery.constants.js';
import {
  TESTIMONIAL_CITY_MAX_LENGTH,
  TESTIMONIAL_NAME_MAX_LENGTH,
  TESTIMONIAL_QUOTE_MAX_LENGTH,
  TESTIMONIALS_PUBLIC_LIMIT,
} from '../modules/testimonials/testimonial.constants.js';
import {
  GATHERING_MAX_CAPACITY,
  GATHERING_MAX_SEATS_PER_REGISTRATION,
} from '../modules/gatherings/gathering.constants.js';

const errorResponse = (description: string) => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/Error' },
    },
  },
});

const bookIdParam = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string', pattern: '^[a-fA-F\\d]{24}$' },
  description: 'MongoDB ObjectId of the book',
};

const adminIdParam = {
  ...bookIdParam,
  description: 'MongoDB ObjectId of the admin',
};

const productIdParam = {
  ...bookIdParam,
  description: 'MongoDB ObjectId of the product',
};

// Public item pages accept the readable slug or (old links) the ObjectId.
const itemKeyParam = (kind: string) => ({
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string', pattern: '^[A-Za-z0-9-]{1,100}$' },
  description: `The ${kind}'s slug (e.g. "the-alchemist"), a slug it had before a rename, or its ObjectId`,
});

const categoryIdParam = {
  ...bookIdParam,
  description: 'MongoDB ObjectId of the category',
};

const bookOptionIdParam = {
  ...bookIdParam,
  description: 'MongoDB ObjectId of the genre or language',
};

// Genres and languages are admin-managed lists (GET /book-options).
const genreProp = {
  type: 'string',
  description: 'Genre slug, e.g. "poetry" — one of GET /book-options genres',
};
const languageProp = {
  type: 'string',
  description: 'Language slug, e.g. "urdu" — one of GET /book-options languages',
};

const categorySlugParam = {
  name: 'slug',
  in: 'path',
  required: true,
  schema: { type: 'string', pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' },
  description: 'Slug of the category',
};

const galleryPhotoIdParam = {
  ...bookIdParam,
  description: 'MongoDB ObjectId of the gallery photo',
};

const testimonialIdParam = {
  ...bookIdParam,
  description: 'MongoDB ObjectId of the testimonial',
};

const boundedLocalizedTextSchema = (max: number) => ({
  type: 'object',
  properties: {
    en: { type: 'string', minLength: 1, maxLength: max },
    ur: { type: 'string', maxLength: max },
  },
  required: ['en'],
});

const gatheringIdParam = {
  ...bookIdParam,
  description: 'MongoDB ObjectId of the gathering',
};

const orderIdParam = {
  ...bookIdParam,
  description: 'MongoDB ObjectId of the order',
};

const itemParams = [
  {
    name: 'itemType',
    in: 'path',
    required: true,
    schema: { type: 'string', enum: [...ITEM_TYPES] },
  },
  { ...bookIdParam, description: 'MongoDB ObjectId of the book or product' },
];

const bearer = [{ bearerAuth: [] }];

const jsonBody = (ref: string) => ({
  required: true,
  content: { 'application/json': { schema: { $ref: `#/components/schemas/${ref}` } } },
});

const jsonResponse = (description: string, ref: string) => ({
  description,
  content: { 'application/json': { schema: { $ref: `#/components/schemas/${ref}` } } },
});

const adminOrderAction = (summary: string, bodyRef: string | null, errors: string) => ({
  tags: ['Admin Orders'],
  summary,
  security: bearer,
  parameters: [orderIdParam],
  ...(bodyRef ? { requestBody: jsonBody(bodyRef) } : {}),
  responses: {
    200: jsonResponse('Updated order', 'AdminOrder'),
    400: errorResponse(errors),
    401: errorResponse('Missing or invalid token'),
    404: errorResponse('Order not found'),
    409: errorResponse('The order changed meanwhile, or there is not enough stock'),
  },
});

const stockStatusProps = {
  stockStatus: {
    type: 'string',
    enum: [...STOCK_STATUSES],
    description: '"untracked" = stock is not counted for this item; always orderable',
  },
  stockRemaining: {
    type: 'integer',
    nullable: true,
    description: 'Copies left, only when stock is low',
  },
};

const adminStockProps = {
  ...stockStatusProps,
  stock: { type: 'integer', nullable: true, description: 'null = not tracked' },
  lowStockThreshold: {
    type: 'integer',
    nullable: true,
    description: 'null = store default',
  },
  shippingClass: { type: 'string', enum: [...SHIPPING_CLASSES], nullable: true },
};

const stockFormProps = {
  stock: { type: 'string', description: 'Whole number, or empty to stop tracking stock' },
  lowStockThreshold: {
    type: 'string',
    description: 'Whole number, or empty for the store default',
  },
  shippingClass: { type: 'string', enum: ['', ...SHIPPING_CLASSES] },
};

const langQueryParam = {
  name: 'lang',
  in: 'query',
  required: false,
  schema: { type: 'string', enum: [...TRANSLATION_LANGUAGES], default: 'en' },
  description: 'Translation language for localized fields',
};

const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'The Lantern Library API',
    version: '1.0.0',
    description:
      'REST API for The Lantern Library (books and keepsakes). Public endpoints serve the storefront; admin endpoints require a bearer token obtained via the login endpoint.',
  },
  servers: [{ url: '/api/v1' }],
  tags: [
    { name: 'Books', description: 'Public storefront catalogue' },
    { name: 'Products', description: 'Public non-book catalogue (postcards, totes, etc.)' },
    { name: 'Categories', description: 'Public product categories for storefront navigation' },
    { name: 'Orders', description: 'Public order placement' },
    { name: 'Instagram', description: "Recent posts from the shop's Instagram account" },
    { name: 'Currency', description: 'Exchange rates for showing approximate prices abroad' },
    { name: 'Gallery', description: 'Event photos shown on the About page' },
    { name: 'Testimonials', description: 'Published reader notes shown on the homepage' },
    { name: 'Gatherings', description: 'The live Chai Khana gathering and guest registration' },
    { name: 'Auth', description: 'Admin authentication' },
    { name: 'Admin Books', description: 'Book management (admin token required)' },
    { name: 'Admin Products', description: 'Product management (admin token required)' },
    {
      name: 'Admin Genres & Languages',
      description:
        'The genre and language lists books pick from. Any admin can list; create/update/delete require a super admin token.',
    },
    {
      name: 'Admin Categories',
      description:
        'Category taxonomy. Any admin can list; create/update/delete require a super admin token.',
    },
    { name: 'Admins', description: 'Admin account management (super admin token required)' },
    {
      name: 'Admin Orders',
      description:
        'Order management, payments, status updates, and receipts (admin token required)',
    },
    {
      name: 'Admin Inventory',
      description: 'Stock levels and stock history (admin token required)',
    },
    { name: 'Admin Settings', description: 'Store, delivery, and inventory settings' },
    { name: 'Admin Dashboard', description: 'Summary numbers for the admin home page' },
    {
      name: 'Customer Account',
      description: 'Customer sign-up, sign-in, addresses and own orders (customer token)',
    },
    { name: 'Admin Customers', description: 'Read-only customer list for the shop' },
    { name: 'Admin Gallery', description: 'About-page event photos (admin token required)' },
    {
      name: 'Admin Gatherings',
      description: 'Chai Khana gatherings and their guest lists (admin token required)',
    },
    {
      name: 'Admin Testimonials',
      description: 'Reader notes for the homepage, published or draft (admin token required)',
    },
    { name: 'Stock Alerts', description: 'Email sign-ups for sold-out items' },
    { name: 'Reviews', description: 'Ratings and reviews from customers who received the item' },
    { name: 'Admin Coupons', description: 'Discount codes (admin token required)' },
    { name: 'Admin Reviews', description: 'Hide or delete reviews (admin token required)' },
    { name: 'Newsletter', description: 'Sign-up and unsubscribe for the shop newsletter' },
    {
      name: 'Admin Newsletter',
      description: 'Subscriber list and CSV export (admin token required)',
    },
    { name: 'Payments', description: 'Online payment through Razorpay (off until keys are set)' },
    {
      name: 'Guest Orders',
      description: "A guest's own order, opened with the private link token",
    },
    {
      name: 'Admin Reports',
      description: 'Sales report and CSV exports (admin token required)',
    },
    { name: 'Admin Activity', description: 'Who changed what, and when (admin token required)' },
    { name: 'Admin Gift Cards', description: 'Issue and manage gift cards (admin token required)' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          message: { type: 'string' },
          details: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                path: { type: 'string' },
                msg: { type: 'string' },
              },
            },
          },
        },
        required: ['message'],
      },
      LocalizedText: {
        type: 'object',
        properties: {
          en: { type: 'string' },
          ur: { type: 'string' },
        },
        required: ['en'],
      },
      CoverImage: {
        type: 'object',
        properties: {
          url: { type: 'string' },
          key: { type: 'string', nullable: true },
        },
        required: ['url'],
      },
      ItemCover: {
        type: 'object',
        description: 'First image of a book/product (or the placeholder when it has none)',
        properties: {
          url: { type: 'string', description: 'Large copy, 1200px wide' },
          mediumUrl: { type: 'string', description: 'Medium copy, 800px wide' },
          thumbUrl: { type: 'string', description: 'Small copy, 480px wide' },
          key: { type: 'string', nullable: true },
        },
        required: ['url', 'thumbUrl'],
      },
      ItemImage: {
        type: 'object',
        properties: {
          _id: { type: 'string', description: 'Use in imageOrder as "existing:<_id>"' },
          url: { type: 'string', description: 'Large copy, 1200px wide' },
          mediumUrl: { type: 'string', description: 'Medium copy, 800px wide' },
          thumbUrl: { type: 'string', description: 'Small copy, 480px wide' },
        },
        required: ['_id', 'url', 'thumbUrl'],
      },
      PublicBook: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          slug: { type: 'string', description: 'Readable page address, e.g. "the-alchemist"' },
          title: { type: 'string', description: 'Localized to the requested lang' },
          description: { type: 'string', description: 'Localized to the requested lang' },
          author: { type: 'string' },
          price: { type: 'integer', minimum: 0 },
          compareAtPrice: {
            type: 'integer',
            nullable: true,
            description: 'Crossed-out original price while on sale; null = not on sale',
          },
          ratingAverage: { type: 'number', description: 'Average of visible reviews, 0 with none' },
          ratingCount: { type: 'integer' },
          genre: genreProp,
          language: languageProp,
          coverImage: { $ref: '#/components/schemas/ItemCover' },
          images: {
            type: 'array',
            maxItems: 5,
            items: { $ref: '#/components/schemas/ItemImage' },
            description: 'Up to 5 photos; the first is the cover',
          },
          isAvailable: { type: 'boolean' },
          isFeatured: { type: 'boolean' },
          ...stockStatusProps,
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      AdminBook: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          title: { $ref: '#/components/schemas/LocalizedText' },
          description: { $ref: '#/components/schemas/LocalizedText' },
          author: { type: 'string' },
          price: { type: 'integer', minimum: 0 },
          compareAtPrice: {
            type: 'integer',
            nullable: true,
            description: 'Crossed-out original price while on sale; null = not on sale',
          },
          ratingAverage: { type: 'number', description: 'Average of visible reviews, 0 with none' },
          ratingCount: { type: 'integer' },
          genre: genreProp,
          language: languageProp,
          coverImage: { $ref: '#/components/schemas/ItemCover' },
          images: {
            type: 'array',
            maxItems: 5,
            items: { $ref: '#/components/schemas/ItemImage' },
            description: 'Up to 5 photos; the first is the cover',
          },
          isAvailable: { type: 'boolean' },
          isFeatured: { type: 'boolean' },
          ...adminStockProps,
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      Admin: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          email: { type: 'string', format: 'email' },
          role: { type: 'string', enum: [...ADMIN_ROLES] },
          isActive: { type: 'boolean' },
          createdBy: { type: 'string', nullable: true },
          lastLoginAt: { type: 'string', format: 'date-time', nullable: true },
          mustChangePassword: {
            type: 'boolean',
            description: 'True until the admin sets their own password for the first time',
          },
          passwordChangedAt: { type: 'string', format: 'date-time' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      LoginResponse: {
        type: 'object',
        properties: {
          token: { type: 'string', description: 'JWT bearer token, valid for 24 hours' },
          mustChangePassword: {
            type: 'boolean',
            description: 'If true, the frontend should redirect to the change-password page',
          },
          admin: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              email: { type: 'string', format: 'email' },
              role: { type: 'string', enum: [...ADMIN_ROLES] },
            },
            required: ['id', 'email', 'role'],
          },
        },
        required: ['token', 'mustChangePassword', 'admin'],
      },
      MessageResponse: {
        type: 'object',
        properties: { message: { type: 'string' } },
        required: ['message'],
      },
      PublicBookOption: {
        type: 'object',
        properties: {
          slug: { type: 'string', description: 'What books store, e.g. "urdu"' },
          name: { type: 'string', description: 'Localized to the requested lang' },
          isActive: {
            type: 'boolean',
            description: 'false = hidden: still named on books that have it, left out of filters',
          },
        },
      },
      PublicBookOptions: {
        type: 'object',
        properties: {
          genres: { type: 'array', items: { $ref: '#/components/schemas/PublicBookOption' } },
          languages: { type: 'array', items: { $ref: '#/components/schemas/PublicBookOption' } },
        },
      },
      AdminBookOption: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          kind: { type: 'string', enum: [...BOOK_OPTION_KINDS] },
          slug: { type: 'string' },
          name: { $ref: '#/components/schemas/LocalizedText' },
          isActive: { type: 'boolean' },
          sortOrder: { type: 'integer', description: 'Lower first' },
          bookCount: { type: 'integer', description: 'Books that have it' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      AdminBookOptions: {
        type: 'object',
        properties: {
          genres: { type: 'array', items: { $ref: '#/components/schemas/AdminBookOption' } },
          languages: { type: 'array', items: { $ref: '#/components/schemas/AdminBookOption' } },
        },
      },
      BookOptionPayload: {
        type: 'object',
        required: ['name'],
        properties: {
          kind: {
            type: 'string',
            enum: [...BOOK_OPTION_KINDS],
            description: 'Create only; fixed afterwards',
          },
          slug: {
            type: 'string',
            description: 'Create only; fixed afterwards. Lowercase letters, numbers and hyphens.',
          },
          name: { $ref: '#/components/schemas/LocalizedText' },
          isActive: { type: 'boolean' },
          sortOrder: { type: 'integer', minimum: 0, maximum: 9999 },
        },
      },
      PublicCategory: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          name: { type: 'string', description: 'Localized to the requested lang' },
          slug: { type: 'string' },
          tagline: {
            type: 'string',
            nullable: true,
            description: 'Localized to the requested lang',
          },
          description: {
            type: 'string',
            nullable: true,
            description:
              'Longer copy for the category detail page, localized to the requested lang',
          },
          coverImage: { $ref: '#/components/schemas/CoverImage' },
        },
      },
      PublicGathering: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string', nullable: true },
          venue: { type: 'string' },
          startsAt: { type: 'string', format: 'date-time' },
          capacity: { type: 'integer', nullable: true },
          seatsLeft: { type: 'integer', nullable: true, description: 'null = no seat limit' },
          registrationOpen: { type: 'boolean' },
        },
      },
      AdminGathering: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          title: { $ref: '#/components/schemas/LocalizedText' },
          description: {
            allOf: [{ $ref: '#/components/schemas/LocalizedText' }],
            nullable: true,
          },
          venue: { $ref: '#/components/schemas/LocalizedText' },
          startsAt: { type: 'string', format: 'date-time' },
          capacity: { type: 'integer', nullable: true },
          isLive: { type: 'boolean' },
          registrationCount: { type: 'integer' },
          seatsTaken: { type: 'integer' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      GatheringPayload: {
        type: 'object',
        properties: {
          title: { $ref: '#/components/schemas/LocalizedText' },
          venue: { $ref: '#/components/schemas/LocalizedText' },
          description: { $ref: '#/components/schemas/LocalizedText' },
          startsAt: { type: 'string', format: 'date-time' },
          capacity: {
            type: 'integer',
            minimum: 1,
            maximum: GATHERING_MAX_CAPACITY,
            description: 'Total seats',
          },
          isLive: {
            type: 'boolean',
            description: 'Making one gathering live takes any other offline',
          },
        },
        required: ['title', 'venue', 'startsAt', 'capacity', 'isLive'],
      },
      GatheringRegistrationPayload: {
        type: 'object',
        properties: {
          name: { type: 'string', maxLength: 80 },
          phone: { type: 'string', description: '7–15 digits; spaces, dashes and + allowed' },
          email: { type: 'string', format: 'email' },
          seats: { type: 'integer', minimum: 1, maximum: GATHERING_MAX_SEATS_PER_REGISTRATION },
          note: { type: 'string', maxLength: 300 },
        },
        required: ['name', 'phone', 'seats'],
      },
      AdminGatheringRegistration: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          name: { type: 'string' },
          phone: { type: 'string' },
          email: { type: 'string', nullable: true },
          seats: { type: 'integer' },
          note: { type: 'string', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      PublicTestimonial: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          quote: { type: 'string', description: 'Localized to the requested lang' },
          name: { type: 'string', description: 'First name, localized to the requested lang' },
          city: { type: 'string', nullable: true },
        },
        required: ['_id', 'quote', 'name', 'city'],
      },
      AdminTestimonial: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          quote: { $ref: '#/components/schemas/LocalizedText' },
          name: { $ref: '#/components/schemas/LocalizedText' },
          city: {
            allOf: [{ $ref: '#/components/schemas/LocalizedText' }],
            nullable: true,
          },
          isPublished: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      TestimonialPayload: {
        type: 'object',
        properties: {
          quote: boundedLocalizedTextSchema(TESTIMONIAL_QUOTE_MAX_LENGTH),
          name: boundedLocalizedTextSchema(TESTIMONIAL_NAME_MAX_LENGTH),
          city: {
            ...boundedLocalizedTextSchema(TESTIMONIAL_CITY_MAX_LENGTH),
            description: 'Optional; leave out to show no city (clears it on update)',
          },
          isPublished: { type: 'boolean' },
        },
        required: ['quote', 'name', 'isPublished'],
      },
      PublicGalleryPhoto: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          caption: { type: 'string', description: 'Event name, localized to the requested lang' },
          eventYear: { type: 'integer', nullable: true },
          image: { $ref: '#/components/schemas/CoverImage' },
        },
        required: ['_id', 'caption', 'eventYear', 'image'],
      },
      AdminGalleryPhoto: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          caption: { $ref: '#/components/schemas/LocalizedText' },
          eventYear: { type: 'integer', nullable: true },
          image: { $ref: '#/components/schemas/CoverImage' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      GalleryPhotoFormPayload: {
        type: 'object',
        description: 'multipart/form-data payload. caption is a JSON-encoded LocalizedText string.',
        properties: {
          caption: { type: 'string', description: 'JSON-encoded LocalizedText' },
          eventYear: {
            type: 'integer',
            minimum: GALLERY_MIN_YEAR,
            maximum: GALLERY_MAX_YEAR,
            description: 'Optional; send an empty value to clear it',
          },
          coverImage: {
            type: 'string',
            format: 'binary',
            description: 'JPG, PNG, or WEBP up to 2MB. Required on create, optional on update.',
          },
        },
        required: ['caption'],
      },
      InstagramPost: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          caption: { type: 'string', nullable: true },
          mediaType: { type: 'string', enum: ['IMAGE', 'VIDEO', 'CAROUSEL_ALBUM'] },
          imageUrl: {
            type: 'string',
            description: 'Photo, first carousel slide, or video cover frame',
          },
          permalink: { type: 'string', description: 'Link to the post on Instagram' },
          likeCount: { type: 'integer', nullable: true },
          timestamp: { type: 'string', format: 'date-time' },
        },
        required: ['id', 'mediaType', 'imageUrl', 'permalink', 'timestamp'],
      },
      AdminCategory: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          name: { $ref: '#/components/schemas/LocalizedText' },
          slug: { type: 'string' },
          tagline: {
            allOf: [{ $ref: '#/components/schemas/LocalizedText' }],
            nullable: true,
          },
          description: {
            allOf: [{ $ref: '#/components/schemas/LocalizedText' }],
            nullable: true,
          },
          coverImage: { $ref: '#/components/schemas/CoverImage' },
          isActive: { type: 'boolean' },
          shippingClass: { type: 'string', enum: [...SHIPPING_CLASSES] },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      CategoryFormPayload: {
        type: 'object',
        description:
          'multipart/form-data payload. name and tagline are JSON-encoded LocalizedText strings.',
        properties: {
          name: { type: 'string', description: 'JSON-encoded LocalizedText' },
          slug: {
            type: 'string',
            pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
            maxLength: 60,
            description: 'Stable machine-safe identifier used for filtering',
          },
          tagline: { type: 'string', description: 'JSON-encoded LocalizedText' },
          description: { type: 'string', description: 'JSON-encoded LocalizedText, optional' },
          isActive: { type: 'string', enum: ['true', 'false'] },
          coverImage: {
            type: 'string',
            format: 'binary',
            description: 'JPG, PNG, or WEBP up to 2MB. Optional — falls back to a placeholder.',
          },
        },
        required: ['name', 'slug', 'tagline'],
      },
      PublicProduct: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          slug: { type: 'string', description: 'Readable page address, e.g. "the-alchemist"' },
          name: { type: 'string', description: 'Localized to the requested lang' },
          description: { type: 'string', description: 'Localized to the requested lang' },
          price: { type: 'integer', minimum: 0 },
          compareAtPrice: {
            type: 'integer',
            nullable: true,
            description: 'Crossed-out original price while on sale; null = not on sale',
          },
          ratingAverage: { type: 'number', description: 'Average of visible reviews, 0 with none' },
          ratingCount: { type: 'integer' },
          category: {
            type: 'object',
            properties: {
              _id: { type: 'string' },
              name: { type: 'string', description: 'Localized to the requested lang' },
              slug: { type: 'string' },
            },
          },
          coverImage: { $ref: '#/components/schemas/ItemCover' },
          images: {
            type: 'array',
            maxItems: 5,
            items: { $ref: '#/components/schemas/ItemImage' },
            description: 'Up to 5 photos; the first is the cover',
          },
          isAvailable: { type: 'boolean' },
          isFeatured: { type: 'boolean' },
          ...stockStatusProps,
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      AdminProduct: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          name: { $ref: '#/components/schemas/LocalizedText' },
          description: { $ref: '#/components/schemas/LocalizedText' },
          price: { type: 'integer', minimum: 0 },
          compareAtPrice: {
            type: 'integer',
            nullable: true,
            description: 'Crossed-out original price while on sale; null = not on sale',
          },
          ratingAverage: { type: 'number', description: 'Average of visible reviews, 0 with none' },
          ratingCount: { type: 'integer' },
          category: {
            type: 'object',
            properties: {
              _id: { type: 'string' },
              name: { $ref: '#/components/schemas/LocalizedText' },
              tagline: {
                allOf: [{ $ref: '#/components/schemas/LocalizedText' }],
                nullable: true,
              },
              slug: { type: 'string' },
              isActive: { type: 'boolean' },
            },
          },
          coverImage: { $ref: '#/components/schemas/ItemCover' },
          images: {
            type: 'array',
            maxItems: 5,
            items: { $ref: '#/components/schemas/ItemImage' },
            description: 'Up to 5 photos; the first is the cover',
          },
          isAvailable: { type: 'boolean' },
          isFeatured: { type: 'boolean' },
          ...adminStockProps,
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      ProductFormPayload: {
        type: 'object',
        description:
          'multipart/form-data payload. name and description are JSON-encoded LocalizedText strings.',
        properties: {
          name: { type: 'string', description: 'JSON-encoded LocalizedText' },
          description: { type: 'string', description: 'JSON-encoded LocalizedText' },
          category: {
            type: 'string',
            pattern: '^[a-fA-F\\d]{24}$',
            description: 'ObjectId of an existing, active category',
          },
          price: { type: 'integer', minimum: 0 },
          compareAtPrice: {
            type: 'string',
            description:
              'Original price (whole rupees) while on sale, higher than price. Blank = not on sale.',
          },
          slug: {
            type: 'string',
            description:
              'Web address ("the-alchemist"). Blank = keep the current one (it follows the title when the title changes). Must be free (409 otherwise); old addresses keep working.',
          },
          isAvailable: { type: 'string', enum: ['true', 'false'] },
          isFeatured: { type: 'string', enum: ['true', 'false'] },
          ...stockFormProps,
          images: {
            type: 'array',
            maxItems: 5,
            items: { type: 'string', format: 'binary' },
            description:
              'Up to 5 photos (JPG, PNG or WEBP, 2MB each). Each is saved as a 1200px and a 480px WebP.',
          },
          imageOrder: {
            type: 'string',
            description:
              'JSON array setting the final order: "existing:<image _id>" keeps a current image, "new:<n>" is the n-th file in images. Leave out to keep current images and append new ones.',
          },
        },
        required: ['name', 'description', 'category', 'price'],
      },
      BookFormPayload: {
        type: 'object',
        description:
          'multipart/form-data payload. title and description are JSON-encoded LocalizedText strings.',
        properties: {
          title: { type: 'string', description: 'JSON-encoded LocalizedText' },
          description: { type: 'string', description: 'JSON-encoded LocalizedText' },
          author: { type: 'string' },
          price: { type: 'integer', minimum: 0 },
          compareAtPrice: {
            type: 'string',
            description:
              'Original price (whole rupees) while on sale, higher than price. Blank = not on sale.',
          },
          slug: {
            type: 'string',
            description:
              'Web address ("the-alchemist"). Blank = keep the current one (it follows the title when the title changes). Must be free (409 otherwise); old addresses keep working.',
          },
          genre: genreProp,
          language: languageProp,
          isAvailable: { type: 'string', enum: ['true', 'false'] },
          isFeatured: { type: 'string', enum: ['true', 'false'] },
          ...stockFormProps,
          images: {
            type: 'array',
            maxItems: 5,
            items: { type: 'string', format: 'binary' },
            description:
              'Up to 5 photos (JPG, PNG or WEBP, 2MB each). Each is saved as a 1200px and a 480px WebP.',
          },
          imageOrder: {
            type: 'string',
            description:
              'JSON array setting the final order: "existing:<image _id>" keeps a current image, "new:<n>" is the n-th file in images. Leave out to keep current images and append new ones.',
          },
        },
        required: ['title', 'description', 'author', 'price', 'genre', 'language'],
      },
      CouponPayload: {
        type: 'object',
        required: ['code', 'description', 'discountType', 'value'],
        properties: {
          code: {
            type: 'string',
            pattern: '^[A-Za-z0-9_-]{3,30}$',
            description: 'Stored upper-case',
          },
          description: {
            type: 'string',
            minLength: 1,
            maxLength: 160,
            description: 'The offer headline in the popup and under the code at checkout',
          },
          discountType: { type: 'string', enum: [...DISCOUNT_TYPES] },
          value: { type: 'integer', minimum: 1, description: 'Percent (1–100) or rupees off' },
          maxDiscount: { type: 'integer', nullable: true, description: 'Cap for percent codes' },
          minSubtotal: { type: 'integer', nullable: true },
          startsAt: { type: 'string', format: 'date-time', nullable: true },
          endsAt: { type: 'string', format: 'date-time', nullable: true },
          usageLimit: { type: 'integer', minimum: 1, nullable: true },
          oncePerCustomer: { type: 'boolean' },
          firstOrderOnly: {
            type: 'boolean',
            description:
              'Only for someone with no earlier order (by account, phone or email; cancelled, expired and unpaid ones do not count)',
          },
          signedInOnly: {
            type: 'boolean',
            description: 'Only for a signed-in customer; guests are asked to sign in',
          },
          showInPopup: {
            type: 'boolean',
            description:
              'Announce it on the site (popup, checkout card, account line). The newest usable one is shown.',
          },
          isActive: { type: 'boolean' },
        },
      },
      OrderLine: {
        type: 'object',
        properties: {
          itemType: { type: 'string', enum: [...ITEM_TYPES] },
          itemId: { type: 'string', pattern: '^[a-fA-F\\d]{24}$' },
          quantity: { type: 'integer', minimum: 1, maximum: 20 },
          lineId: {
            type: 'string',
            description: "The browser's id for a personalized line, echoed back in the quote",
          },
          personalization: {
            type: 'string',
            maxLength: 5000,
            description:
              "The customer's message, for products with personalization on. Each message is its own line (always one copy); the product's character limit is checked when pricing.",
          },
        },
        required: ['itemType', 'itemId', 'quantity'],
      },
      OrderPayload: {
        type: 'object',
        description:
          'Prices and delivery are calculated on the server. A legacy `book` id (single copy) is also accepted instead of `items`.',
        properties: {
          items: {
            type: 'array',
            minItems: 1,
            maxItems: 20,
            items: { $ref: '#/components/schemas/OrderLine' },
          },
          customerName: { type: 'string' },
          customerPhone: { type: 'string' },
          couponCode: {
            type: 'string',
            maxLength: 30,
            description: 'Rejected (400, path couponCode) if it no longer applies',
          },
          customerAltPhone: { type: 'string' },
          customerEmail: { type: 'string', format: 'email' },
          addressLine: { type: 'string' },
          locality: { type: 'string' },
          city: { type: 'string' },
          state: {
            type: 'string',
            description: 'India: one of the Indian states. Abroad: free text.',
          },
          pincode: { type: 'string', description: 'India: 6 digits. Abroad: postal code.' },
          country: {
            type: 'string',
            enum: [...COUNTRY_CODES],
            default: 'IN',
            description:
              'ISO 3166-1 alpha-2. Abroad, state and pincode are free text (may be blank).',
          },
          note: { type: 'string' },
          deliverySpeed: {
            type: 'string',
            enum: [...DELIVERY_SPEEDS],
            default: 'standard',
            description:
              'Rejected (400, path deliverySpeed) if express is not offered for the state',
          },
        },
        required: [
          'items',
          'customerName',
          'customerPhone',
          'addressLine',
          'locality',
          'city',
          'state',
          'pincode',
        ],
      },
      QuotePayload: {
        type: 'object',
        properties: {
          items: { type: 'array', items: { $ref: '#/components/schemas/OrderLine' } },
          state: {
            type: 'string',
            description: 'India: one of the Indian states. Abroad: free text.',
          },
          country: {
            type: 'string',
            enum: [...COUNTRY_CODES],
            default: 'IN',
            description:
              'ISO 3166-1 alpha-2. Abroad, state and pincode are free text (may be blank).',
          },
          couponCode: { type: 'string', maxLength: 30, description: 'Any case' },
          deliverySpeed: { type: 'string', enum: [...DELIVERY_SPEEDS], default: 'standard' },
        },
        required: ['items'],
      },
      OrderQuote: {
        type: 'object',
        properties: {
          lines: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                itemType: { type: 'string', enum: [...ITEM_TYPES] },
                itemId: { type: 'string' },
                title: { type: 'string' },
                subtitle: { type: 'string' },
                coverImageUrl: { type: 'string', nullable: true },
                unitPrice: { type: 'integer' },
                quantity: { type: 'integer' },
                lineTotal: { type: 'integer' },
                shippingClass: { type: 'string', enum: [...SHIPPING_CLASSES] },
                available: { type: 'integer', nullable: true },
                lineId: { type: 'string', nullable: true },
                personalization: { type: 'object', nullable: true },
                problem: { type: 'string', nullable: true },
                problemKind: {
                  type: 'string',
                  enum: ['unavailable', 'stock', 'personalization'],
                  nullable: true,
                },
              },
            },
          },
          subtotal: { type: 'integer' },
          discount: { type: 'integer', description: 'Coupon savings, 0 without a valid code' },
          coupon: {
            type: 'object',
            nullable: true,
            properties: { code: { type: 'string' }, description: { type: 'string' } },
          },
          couponError: {
            type: 'string',
            nullable: true,
            description: 'Why the code entered cannot be used',
          },
          deliveryCharge: { type: 'integer', nullable: true },
          freeDelivery: { type: 'boolean' },
          deliveryRegion: {
            type: 'string',
            enum: ['local', 'domestic', 'international'],
            nullable: true,
          },
          deliveryZone: { type: 'string', enum: [...SHIPPING_ZONES], nullable: true },
          deliveryError: {
            type: 'string',
            nullable: true,
            description: 'Why the chosen country cannot be delivered to',
          },
          deliverySpeed: {
            type: 'string',
            enum: [...DELIVERY_SPEEDS],
            description: 'Charged speed: standard unless express was asked for and is offered',
          },
          deliveryEstimate: { type: 'string', nullable: true },
          standardEstimate: { type: 'string', nullable: true },
          express: {
            type: 'object',
            nullable: true,
            description: 'Express for this state (added on top of standard); null = not offered',
            properties: { surcharge: { type: 'integer' }, estimate: { type: 'string' } },
          },
          freeDeliveryRemaining: { type: 'integer', nullable: true },
          total: { type: 'integer', nullable: true },
          cod: {
            type: 'object',
            description: 'Whether cash on delivery can be picked for this cart',
            properties: {
              available: { type: 'boolean' },
              fee: { type: 'integer' },
              reason: {
                type: 'string',
                nullable: true,
                description: 'Why not; null when COD is switched off (hide the option)',
              },
            },
          },
          paymentPlan: { type: 'string', enum: [...PAYMENT_PLANS] },
          codFee: { type: 'integer', description: 'Included in total when COD is picked' },
          canOrder: { type: 'boolean' },
        },
      },
      OrderItem: {
        type: 'object',
        properties: {
          itemType: { type: 'string', enum: [...ITEM_TYPES] },
          itemId: { type: 'string' },
          title: { type: 'string' },
          subtitle: { type: 'string' },
          unitPrice: { type: 'integer' },
          quantity: { type: 'integer' },
          lineTotal: { type: 'integer' },
          coverImageUrl: { type: 'string', nullable: true },
          shippingClass: { type: 'string', enum: [...SHIPPING_CLASSES] },
          stockDeducted: { type: 'boolean' },
          personalization: {
            type: 'object',
            nullable: true,
            description:
              'The message written for this line: { label, message } (label null = "Your message")',
          },
        },
      },
      PublicOrder: {
        type: 'object',
        description:
          'Returned after placing an order. `accessToken` is the private link token for viewing the order as a guest; it is only ever returned here.',
        properties: {
          _id: { type: 'string' },
          orderNumber: { type: 'string', example: 'LL-1001' },
          items: { type: 'array', items: { $ref: '#/components/schemas/OrderItem' } },
          subtotal: { type: 'integer' },
          discount: { type: 'integer' },
          couponCode: { type: 'string', nullable: true },
          deliveryCharge: { type: 'integer' },
          total: { type: 'integer' },
          deliverySpeed: { type: 'string', enum: [...DELIVERY_SPEEDS] },
          deliveryEstimate: { type: 'string' },
          status: { type: 'string', enum: [...ORDER_STATUSES] },
          paymentStatus: { type: 'string', enum: [...PAYMENT_STATUSES] },
          accessToken: { type: 'string' },
          expiresAt: {
            type: 'string',
            format: 'date-time',
            nullable: true,
            description: 'Online orders: when held stock is released if still unpaid',
          },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      AdminOrder: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          orderNumber: { type: 'string' },
          channel: { type: 'string', enum: [...ORDER_CHANNELS] },
          items: { type: 'array', items: { $ref: '#/components/schemas/OrderItem' } },
          itemCount: { type: 'integer' },
          subtotal: { type: 'integer', minimum: 0 },
          discount: { type: 'integer' },
          couponCode: { type: 'string', nullable: true },
          deliveryCharge: { type: 'integer', minimum: 0 },
          total: { type: 'integer', minimum: 0 },
          deliveryRegion: { type: 'string', enum: ['local', 'domestic', 'international'] },
          deliveryZone: { type: 'string', enum: [...SHIPPING_ZONES], nullable: true },
          deliverySpeed: { type: 'string', enum: [...DELIVERY_SPEEDS] },
          deliveryEstimate: { type: 'string' },
          customerId: { type: 'string', nullable: true },
          customerName: { type: 'string' },
          customerPhone: { type: 'string' },
          customerAltPhone: { type: 'string', nullable: true },
          customerEmail: { type: 'string', nullable: true },
          addressLine: { type: 'string' },
          locality: { type: 'string' },
          city: { type: 'string' },
          state: { type: 'string' },
          pincode: { type: 'string' },
          country: { type: 'string' },
          note: { type: 'string', nullable: true },
          status: { type: 'string', enum: [...ORDER_STATUSES] },
          statusHistory: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                status: { type: 'string', enum: [...ORDER_STATUSES] },
                at: { type: 'string', format: 'date-time' },
                byEmail: { type: 'string', nullable: true },
                note: { type: 'string', nullable: true },
              },
            },
          },
          paymentStatus: { type: 'string', enum: [...PAYMENT_STATUSES] },
          paymentMethod: { type: 'string', enum: [...PAYMENT_METHODS], nullable: true },
          paidAt: { type: 'string', format: 'date-time', nullable: true },
          gateway: {
            type: 'object',
            nullable: true,
            description: 'Payment gateway details (online orders only)',
            properties: {
              provider: { type: 'string', enum: ['razorpay'] },
              orderId: { type: 'string', nullable: true },
              paymentId: { type: 'string', nullable: true },
              amount: { type: 'integer', description: 'In paise' },
              attempts: { type: 'array', items: { type: 'object' } },
            },
          },
          expiresAt: { type: 'string', format: 'date-time', nullable: true },
          stockPending: { type: 'boolean' },
          shipment: {
            type: 'object',
            properties: {
              courier: { type: 'string', nullable: true },
              trackingNumber: { type: 'string', nullable: true },
              trackingUrl: { type: 'string', nullable: true },
              shippedAt: { type: 'string', format: 'date-time', nullable: true },
              deliveredAt: { type: 'string', format: 'date-time', nullable: true },
            },
          },
          internalNotes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                text: { type: 'string' },
                byEmail: { type: 'string', nullable: true },
                at: { type: 'string', format: 'date-time' },
              },
            },
          },
          needsAttention: { type: 'boolean' },
          attentionReason: { type: 'string', nullable: true },
          receiptNumber: { type: 'string', nullable: true },
          receiptGeneratedAt: { type: 'string', format: 'date-time', nullable: true },
          isLegacy: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      AdminOrderPage: {
        type: 'object',
        properties: {
          orders: { type: 'array', items: { $ref: '#/components/schemas/AdminOrder' } },
          total: { type: 'integer' },
          page: { type: 'integer' },
          pageSize: { type: 'integer' },
        },
      },
      OrderStatusUpdate: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: [...ORDER_STATUSES] },
          courier: { type: 'string', description: 'Required when status is "shipped"' },
          trackingNumber: { type: 'string', description: 'Required when status is "shipped"' },
          trackingUrl: { type: 'string', format: 'uri' },
          note: { type: 'string' },
        },
        required: ['status'],
      },
      PaymentUpdate: {
        type: 'object',
        properties: {
          paymentStatus: { type: 'string', enum: [...PAYMENT_STATUSES] },
          method: {
            type: 'string',
            enum: [...PAYMENT_METHODS],
            description: 'Required when paymentStatus is "paid"',
          },
          note: { type: 'string' },
        },
        required: ['paymentStatus'],
      },
      DeliveryChargeUpdate: {
        type: 'object',
        properties: { deliveryCharge: { type: 'integer', minimum: 0 } },
        required: ['deliveryCharge'],
      },
      OrderNote: {
        type: 'object',
        properties: { text: { type: 'string', maxLength: 1000 } },
        required: ['text'],
      },
      ResolveAttention: {
        type: 'object',
        properties: {
          skipStock: {
            type: 'boolean',
            description: 'Clear the flag without taking the missing stock',
          },
          note: { type: 'string' },
        },
      },
      InventoryItem: {
        type: 'object',
        properties: {
          itemType: { type: 'string', enum: [...ITEM_TYPES] },
          _id: { type: 'string' },
          title: { type: 'string' },
          subtitle: { type: 'string' },
          price: { type: 'integer' },
          coverImageUrl: { type: 'string', nullable: true },
          isAvailable: { type: 'boolean' },
          stock: { type: 'integer', nullable: true },
          lowStockThreshold: { type: 'integer', nullable: true },
          effectiveLowStockThreshold: { type: 'integer' },
          stockStatus: { type: 'string', enum: [...STOCK_STATUSES] },
        },
      },
      StockAdjustment: {
        type: 'object',
        properties: {
          mode: { type: 'string', enum: ['add', 'remove', 'set', 'untrack'] },
          quantity: { type: 'integer', description: 'Not used with "untrack"' },
          reason: { type: 'string', enum: [...MANUAL_STOCK_REASONS] },
          note: { type: 'string' },
        },
        required: ['mode'],
      },
      StockMovement: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          delta: { type: 'integer' },
          stockAfter: { type: 'integer', nullable: true },
          reason: { type: 'string', enum: [...STOCK_REASONS] },
          note: { type: 'string', nullable: true },
          orderId: { type: 'string', nullable: true },
          orderNumber: { type: 'string', nullable: true },
          byEmail: { type: 'string', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      DeliveryRegion: {
        type: 'object',
        properties: {
          rates: {
            type: 'object',
            properties: {
              light: { type: 'integer', minimum: 0 },
              standard: { type: 'integer', minimum: 0 },
              heavy: { type: 'integer', minimum: 0 },
            },
          },
          itemsIncluded: { type: 'integer', minimum: 1 },
          extraItemCharge: { type: 'integer', minimum: 0 },
          estimate: { type: 'string' },
        },
      },
      ExpressOption: {
        type: 'object',
        properties: {
          enabled: { type: 'boolean' },
          surcharge: {
            type: 'integer',
            minimum: 0,
            description: 'Added on top of the standard delivery charge',
          },
          estimate: { type: 'string' },
        },
      },
      ExpressSettings: {
        type: 'object',
        properties: {
          local: { $ref: '#/components/schemas/ExpressOption' },
          domestic: { $ref: '#/components/schemas/ExpressOption' },
        },
      },
      ShippingZone: {
        type: 'object',
        properties: {
          enabled: { type: 'boolean' },
          rates: {
            type: 'object',
            properties: {
              light: { type: 'integer', minimum: 0 },
              standard: { type: 'integer', minimum: 0 },
              heavy: { type: 'integer', minimum: 0 },
            },
          },
          itemsIncluded: { type: 'integer', minimum: 1 },
          extraItemCharge: { type: 'integer', minimum: 0 },
          estimate: { type: 'string' },
          freeDeliveryThreshold: { type: 'integer', nullable: true },
        },
      },
      StoreSettings: {
        type: 'object',
        properties: {
          store: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              address: { type: 'string' },
              phone: { type: 'string' },
              email: { type: 'string', nullable: true },
            },
          },
          notificationEmail: { type: 'string', nullable: true },
          delivery: {
            type: 'object',
            properties: {
              localStates: { type: 'array', items: { type: 'string', enum: [...INDIAN_STATES] } },
              local: { $ref: '#/components/schemas/DeliveryRegion' },
              domestic: { $ref: '#/components/schemas/DeliveryRegion' },
              freeDeliveryThreshold: { type: 'integer', nullable: true },
              processingTime: { type: 'string' },
              express: { $ref: '#/components/schemas/ExpressSettings' },
            },
          },
          inventory: {
            type: 'object',
            properties: { defaultLowStockThreshold: { type: 'integer', minimum: 0 } },
          },
          returns: {
            type: 'object',
            description: 'Which returns customers can request from their order page',
            properties: {
              enabled: { type: 'boolean' },
              changeOfMind: {
                type: 'boolean',
                description:
                  'Also accept unwanted items (false = only damaged, wrong or not as described)',
              },
              windowDays: { type: 'integer', minimum: 1, maximum: 60 },
            },
          },
          giftCards: {
            type: 'object',
            description: 'Gift cards bought on the site (paid online)',
            properties: {
              sellOnline: { type: 'boolean' },
              minAmount: { type: 'integer', minimum: 100 },
              maxAmount: { type: 'integer', maximum: 50000 },
            },
          },
          newsletter: {
            type: 'object',
            description:
              'Off: no sign-ups anywhere and the shop does not mention it (unsubscribe always works)',
            properties: { enabled: { type: 'boolean' } },
          },
          international: {
            type: 'object',
            description: 'Delivery abroad, priced by zone; online payment only',
            properties: {
              enabled: { type: 'boolean' },
              zones: {
                type: 'object',
                properties: Object.fromEntries(
                  SHIPPING_ZONES.map((key) => [key, { $ref: '#/components/schemas/ShippingZone' }])
                ),
              },
              blockedCountries: {
                type: 'array',
                items: { type: 'string', enum: [...INTERNATIONAL_COUNTRIES] },
              },
            },
          },
        },
      },
      PublicSettings: {
        type: 'object',
        properties: {
          storeName: { type: 'string' },
          freeDeliveryThreshold: { type: 'integer', nullable: true },
          processingTime: { type: 'string' },
          localStates: { type: 'array', items: { type: 'string' } },
          estimates: {
            type: 'object',
            properties: { local: { type: 'string' }, domestic: { type: 'string' } },
          },
          giftCards: {
            type: 'object',
            description: 'sellOnline is true only when the shop sells them and Razorpay is set up',
            properties: {
              sellOnline: { type: 'boolean' },
              minAmount: { type: 'integer' },
              maxAmount: { type: 'integer' },
            },
          },
          newsletter: {
            type: 'object',
            description: 'Whether the shop offers newsletter sign-ups',
            properties: { enabled: { type: 'boolean' } },
          },
          welcomeOffer: {
            type: 'object',
            nullable: true,
            description:
              'The newest usable coupon shown in the popup, or null. code is null for signed-in-only offers.',
            properties: {
              id: { type: 'string' },
              description: { type: 'string' },
              discountType: { type: 'string', enum: [...DISCOUNT_TYPES] },
              value: { type: 'integer' },
              maxDiscount: { type: 'integer', nullable: true },
              minSubtotal: { type: 'integer', nullable: true },
              endsAt: { type: 'string', format: 'date-time', nullable: true },
              firstOrderOnly: { type: 'boolean' },
              signedInOnly: { type: 'boolean' },
              code: { type: 'string', nullable: true },
            },
          },
          express: { $ref: '#/components/schemas/ExpressSettings' },
          international: {
            type: 'object',
            properties: {
              enabled: { type: 'boolean' },
              countries: {
                type: 'array',
                items: { type: 'string' },
                description: 'Countries checkout offers besides India (ISO codes)',
              },
              zones: {
                type: 'object',
                description:
                  'Per zone: { enabled, estimate, freeDeliveryThreshold, startingRate } (startingRate: the cheapest delivery charge to the zone, ₹)',
              },
            },
          },
          returns: {
            type: 'object',
            description: 'Which returns customers can request from their order page',
            properties: {
              enabled: { type: 'boolean' },
              changeOfMind: {
                type: 'boolean',
                description:
                  'Also accept unwanted items (false = only damaged, wrong or not as described)',
              },
              windowDays: { type: 'integer', minimum: 1, maximum: 60 },
            },
          },
        },
      },
      CustomerAddress: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          label: { type: 'string' },
          name: { type: 'string' },
          phone: { type: 'string' },
          altPhone: { type: 'string' },
          addressLine: { type: 'string' },
          locality: { type: 'string' },
          city: { type: 'string' },
          state: {
            type: 'string',
            description: 'India: one of the Indian states. Abroad: free text.',
          },
          pincode: { type: 'string' },
          country: { type: 'string', enum: [...COUNTRY_CODES], default: 'IN' },
          isDefault: { type: 'boolean' },
        },
        required: ['name', 'phone', 'addressLine', 'locality', 'city', 'state', 'pincode'],
      },
      Customer: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          email: { type: 'string' },
          name: { type: 'string' },
          phone: { type: 'string' },
          emailVerified: { type: 'boolean' },
          hasPassword: { type: 'boolean', description: 'False for Google-only accounts' },
          googleLinked: { type: 'boolean' },
          facebookLinked: { type: 'boolean' },
          addresses: { type: 'array', items: { $ref: '#/components/schemas/CustomerAddress' } },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      CustomerSession: {
        type: 'object',
        properties: {
          token: { type: 'string', description: 'Customer bearer token (30 days)' },
          customer: { $ref: '#/components/schemas/Customer' },
        },
      },
      CustomerOrder: {
        type: 'object',
        description: "A customer's own order — no internal notes or stock details.",
        properties: {
          _id: { type: 'string' },
          orderNumber: { type: 'string' },
          items: { type: 'array', items: { $ref: '#/components/schemas/OrderItem' } },
          subtotal: { type: 'integer' },
          discount: { type: 'integer' },
          couponCode: { type: 'string', nullable: true },
          deliveryCharge: { type: 'integer' },
          total: { type: 'integer' },
          status: { type: 'string', enum: [...ORDER_STATUSES] },
          timeline: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                status: { type: 'string', enum: [...ORDER_STATUSES] },
                at: { type: 'string', format: 'date-time' },
              },
            },
          },
          paymentStatus: { type: 'string', enum: [...PAYMENT_STATUSES] },
          expiresAt: { type: 'string', format: 'date-time', nullable: true },
          receiptAvailable: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      Dashboard: {
        type: 'object',
        properties: {
          orders: {
            type: 'object',
            properties: {
              toShip: { type: 'integer' },
              needsAttention: { type: 'integer' },
              unpaid: { type: 'integer' },
              placedToday: { type: 'integer' },
            },
          },
          revenue: {
            type: 'object',
            properties: { today: { type: 'integer' }, thisMonth: { type: 'integer' } },
          },
          stock: {
            type: 'object',
            properties: { lowStock: { type: 'integer' }, outOfStock: { type: 'integer' } },
          },
          reviews: {
            type: 'object',
            properties: { toApprove: { type: 'integer' } },
          },
        },
      },
    },
  },
  paths: {
    '/books': {
      get: {
        tags: ['Books'],
        summary: 'List books in the public catalogue',
        parameters: [
          langQueryParam,
          {
            name: 'genre',
            in: 'query',
            required: false,
            description: 'Genre slug; an unknown one matches no books',
            schema: { type: 'string' },
          },
          {
            name: 'language',
            in: 'query',
            required: false,
            description: 'Language slug; an unknown one matches no books',
            schema: { type: 'string' },
          },
          {
            name: 'available',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['true', 'false'] },
          },
          {
            name: 'inStock',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['true', 'false'] },
            description: 'true: only books on sale and not sold out (untracked stock counts).',
          },
          {
            name: 'featured',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['true', 'false'] },
          },
          {
            name: 'search',
            in: 'query',
            required: false,
            schema: { type: 'string', minLength: 1, maxLength: 100 },
            description:
              'Case-insensitive search over English and Urdu titles and the author. Matched literally (regex characters have no special meaning).',
          },
          {
            name: 'sort',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: [...CATALOG_SORTS], default: 'newest' },
          },
          {
            name: 'page',
            in: 'query',
            required: false,
            schema: { type: 'integer', minimum: 1, default: 1 },
          },
          {
            name: 'pageSize',
            in: 'query',
            required: false,
            schema: {
              type: 'integer',
              minimum: 1,
              maximum: PUBLIC_BOOKS_MAX_PAGE_SIZE,
              default: PUBLIC_BOOKS_DEFAULT_PAGE_SIZE,
            },
          },
        ],
        responses: {
          200: {
            description: 'One page of matching books, newest first',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['books', 'total', 'page', 'pageSize'],
                  properties: {
                    books: { type: 'array', items: { $ref: '#/components/schemas/PublicBook' } },
                    total: { type: 'integer', description: 'Matching books across all pages' },
                    page: { type: 'integer' },
                    pageSize: { type: 'integer' },
                  },
                },
              },
            },
          },
          400: errorResponse('Validation failed'),
        },
      },
    },
    '/books/{id}': {
      get: {
        tags: ['Books'],
        summary: 'Get a single book',
        parameters: [itemKeyParam('book'), langQueryParam],
        responses: {
          200: {
            description: 'The book',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/PublicBook' } },
            },
          },
          400: errorResponse('Validation failed'),
          404: errorResponse('Book not found'),
        },
      },
    },
    '/products': {
      get: {
        tags: ['Products'],
        summary: 'List products in the public catalogue',
        parameters: [
          langQueryParam,
          {
            name: 'category',
            in: 'query',
            required: false,
            schema: { type: 'string', maxLength: 60 },
            description: 'Category slug. Unknown or inactive categories return an empty list.',
          },
          {
            name: 'available',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['true', 'false'] },
          },
          {
            name: 'inStock',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['true', 'false'] },
            description: 'true: only products on sale and not sold out (untracked stock counts).',
          },
          {
            name: 'featured',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['true', 'false'] },
          },
          {
            name: 'search',
            in: 'query',
            required: false,
            schema: { type: 'string', minLength: 1, maxLength: 100 },
            description: 'Case-insensitive name search (English and Urdu names)',
          },
          {
            name: 'page',
            in: 'query',
            required: false,
            schema: { type: 'integer', minimum: 1, default: 1 },
          },
          {
            name: 'pageSize',
            in: 'query',
            required: false,
            schema: { type: 'integer', minimum: 1, maximum: 60, default: 24 },
          },
          {
            name: 'sort',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: [...CATALOG_SORTS], default: 'newest' },
          },
        ],
        responses: {
          200: {
            description: 'One page of matching products',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['products', 'total', 'page', 'pageSize'],
                  properties: {
                    products: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/PublicProduct' },
                    },
                    total: { type: 'integer', description: 'Matching products across all pages' },
                    page: { type: 'integer' },
                    pageSize: { type: 'integer' },
                  },
                },
              },
            },
          },
          400: errorResponse('Validation failed'),
        },
      },
    },
    '/products/{id}': {
      get: {
        tags: ['Products'],
        summary: 'Get a single product',
        parameters: [itemKeyParam('product'), langQueryParam],
        responses: {
          200: {
            description: 'The product',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/PublicProduct' } },
            },
          },
          400: errorResponse('Validation failed'),
          404: errorResponse('Product not found'),
        },
      },
    },
    '/books/{id}/related': {
      get: {
        tags: ['Books'],
        summary: 'Up to 8 available books: same author first, then same genre',
        parameters: [itemKeyParam('book'), langQueryParam],
        responses: {
          200: {
            description: 'Related books',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/PublicBook' } },
              },
            },
          },
          404: errorResponse('Book not found'),
        },
      },
    },
    '/products/{id}/related': {
      get: {
        tags: ['Products'],
        summary: 'Up to 8 available products from the same category',
        parameters: [itemKeyParam('product'), langQueryParam],
        responses: {
          200: {
            description: 'Related products',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/PublicProduct' } },
              },
            },
          },
          404: errorResponse('Product not found'),
        },
      },
    },
    '/book-options': {
      get: {
        tags: ['Books'],
        summary: 'The genre and language lists, with names in the requested lang',
        parameters: [langQueryParam],
        responses: {
          200: {
            description: 'Genres and languages, in display order',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/PublicBookOptions' } },
            },
          },
          400: errorResponse('Validation failed'),
        },
      },
    },
    '/categories': {
      get: {
        tags: ['Categories'],
        summary: 'List active categories for storefront navigation',
        parameters: [langQueryParam],
        responses: {
          200: {
            description: 'Active categories',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/PublicCategory' } },
              },
            },
          },
          400: errorResponse('Validation failed'),
        },
      },
    },
    '/categories/{slug}': {
      get: {
        tags: ['Categories'],
        summary: 'Get a single active category by slug',
        parameters: [categorySlugParam, langQueryParam],
        responses: {
          200: {
            description: 'The category',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/PublicCategory' } },
            },
          },
          400: errorResponse('Validation failed'),
          404: errorResponse('Category not found (or inactive)'),
        },
      },
    },
    '/gallery': {
      get: {
        tags: ['Gallery'],
        summary: 'List event photos for the About page, newest first',
        parameters: [langQueryParam],
        responses: {
          200: {
            description: `Up to ${GALLERY_MAX_PHOTOS} photos`,
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/PublicGalleryPhoto' },
                },
              },
            },
          },
          400: errorResponse('Validation failed'),
        },
      },
    },
    '/gatherings/live': {
      get: {
        tags: ['Gatherings'],
        summary: 'The gathering currently live on the homepage, or null',
        parameters: [langQueryParam],
        responses: {
          200: {
            description: 'The live gathering, or null when none is live',
            content: {
              'application/json': {
                schema: {
                  allOf: [{ $ref: '#/components/schemas/PublicGathering' }],
                  nullable: true,
                },
              },
            },
          },
          400: errorResponse('Validation failed'),
        },
      },
    },
    '/gatherings/{id}/registrations': {
      post: {
        tags: ['Gatherings'],
        summary: 'Register (RSVP) for the live gathering — rate limited',
        parameters: [gatheringIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/GatheringRegistrationPayload' },
            },
          },
        },
        responses: {
          201: {
            description: 'Registered',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { seats: { type: 'integer' } } },
              },
            },
          },
          400: errorResponse('Validation failed'),
          404: errorResponse('Gathering not live'),
          409: errorResponse('Full, closed, or phone number already registered'),
          429: errorResponse('Too many registrations'),
        },
      },
    },
    '/testimonials': {
      get: {
        tags: ['Testimonials'],
        summary: 'List published reader notes for the homepage, newest first',
        parameters: [langQueryParam],
        responses: {
          200: {
            description: `Up to ${TESTIMONIALS_PUBLIC_LIMIT} published testimonials`,
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/PublicTestimonial' },
                },
              },
            },
          },
          400: errorResponse('Validation failed'),
        },
      },
    },
    '/instagram': {
      get: {
        tags: ['Instagram'],
        summary: 'List the most recent Instagram posts for the homepage feed',
        description:
          'Cached server-side for 30 minutes. Returns an empty list when no token is configured or Instagram is unreachable with nothing cached.',
        responses: {
          200: {
            description: 'Up to 8 recent posts, newest first',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    posts: { type: 'array', items: { $ref: '#/components/schemas/InstagramPost' } },
                  },
                  required: ['posts'],
                },
              },
            },
          },
        },
      },
    },
    '/currency/rates': {
      get: {
        tags: ['Currency'],
        summary: 'One rupee in each currency the storefront can show prices in',
        description:
          'Display only: checkout always charges INR. Rates come from ExchangeRate-API, refreshed twice a day and kept in MongoDB. Returns empty rates when none have ever been fetched.',
        responses: {
          200: {
            description: 'Rates per rupee',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    base: { type: 'string', enum: ['INR'] },
                    updatedAt: {
                      type: 'string',
                      format: 'date-time',
                      nullable: true,
                      description: 'When the provider last updated the rates',
                    },
                    rates: {
                      type: 'object',
                      additionalProperties: { type: 'number' },
                      description: 'Currency code → value of ₹1 in it',
                    },
                  },
                  required: ['base', 'updatedAt', 'rates'],
                },
              },
            },
          },
        },
      },
    },
    '/orders': {
      post: {
        tags: ['Orders'],
        summary: 'Place an order',
        description:
          'Pay-first orders start as "awaiting_payment", hold their stock, and expire if unpaid within the payment window; they need Razorpay configured (503 otherwise). Cash-on-delivery orders and orders covered in full by a gift card are placed straight away. Rate limited to 10 orders per 15 minutes per connection.',
        requestBody: jsonBody('OrderPayload'),
        responses: {
          201: jsonResponse('Order placed', 'PublicOrder'),
          400: errorResponse('Validation failed, or an item no longer exists / is hidden'),
          409: errorResponse('An item is out of stock or not available in that quantity'),
          429: errorResponse('Too many orders'),
          503: errorResponse('Paying first is unavailable (Razorpay not configured)'),
        },
      },
    },
    '/orders/{id}': {
      get: {
        tags: ['Orders'],
        summary: "A guest's view of their order, via the private link token",
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'token', in: 'query', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: jsonResponse('Order', 'CustomerOrder'),
          400: errorResponse('Validation failed'),
          404: errorResponse('Not found (or wrong token)'),
          429: errorResponse('Too many requests'),
        },
      },
    },
    '/orders/quote': {
      post: {
        tags: ['Orders'],
        summary: 'Price a cart (subtotal, delivery, problems per line)',
        requestBody: jsonBody('QuotePayload'),
        responses: {
          200: jsonResponse('Quote', 'OrderQuote'),
          400: errorResponse('Validation failed'),
        },
      },
    },
    '/settings': {
      get: {
        tags: ['Orders'],
        summary: 'Public delivery information (free-delivery threshold, estimates)',
        responses: { 200: jsonResponse('Public settings', 'PublicSettings') },
      },
    },
    '/admin/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in as an admin',
        description:
          'Rate limited to 5 failed attempts per 15 minutes. If mustChangePassword is true, the frontend should redirect to the change-password page before allowing further use.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                },
                required: ['email', 'password'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Login successful',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/LoginResponse' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Invalid credentials'),
          429: errorResponse('Too many login attempts'),
        },
      },
    },
    '/admin/auth/change-password': {
      post: {
        tags: ['Auth'],
        summary: "Change the authenticated admin's own password",
        description:
          'Invalidates every existing session for this admin, including the one making the request. The response carries a fresh token that replaces it.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  currentPassword: { type: 'string' },
                  newPassword: { type: 'string', minLength: 8 },
                },
                required: ['currentPassword', 'newPassword'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Password changed',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string' },
                    token: {
                      type: 'string',
                      description: 'Replacement JWT; the one used for this request is now invalid',
                    },
                  },
                  required: ['message', 'token'],
                },
              },
            },
          },
          400: errorResponse('Validation failed, or new password same as current password'),
          401: errorResponse('Missing/invalid token, or current password is incorrect'),
        },
      },
    },
    '/admin/auth/forgot-password': {
      post: {
        tags: ['Auth'],
        summary: 'Request a password reset link',
        description:
          'Always returns the same generic success response, whether or not the email belongs to an account, to avoid leaking account existence. Rate limited to 5 requests per 15 minutes.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { email: { type: 'string', format: 'email' } },
                required: ['email'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Generic confirmation (does not indicate whether the account exists)',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/MessageResponse' } },
            },
          },
          400: errorResponse('Validation failed'),
          429: errorResponse('Too many password reset requests'),
        },
      },
    },
    '/admin/auth/reset-password': {
      post: {
        tags: ['Auth'],
        summary: 'Reset a password using a token from the forgot-password email',
        description: 'The token is valid for 30 minutes and single-use.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  token: { type: 'string', description: 'Raw token from the reset link' },
                  newPassword: { type: 'string', minLength: 8 },
                },
                required: ['token', 'newPassword'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Password reset',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/MessageResponse' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Reset link is invalid or has expired'),
          429: errorResponse('Too many attempts'),
        },
      },
    },
    '/admin/books': {
      get: {
        tags: ['Admin Books'],
        summary: 'List all books with full localized fields',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'All books',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/AdminBook' } },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
        },
      },
      post: {
        tags: ['Admin Books'],
        summary: 'Create a book',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': { schema: { $ref: '#/components/schemas/BookFormPayload' } },
          },
        },
        responses: {
          201: {
            description: 'Created book',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminBook' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
        },
      },
    },
    '/admin/books/{id}': {
      put: {
        tags: ['Admin Books'],
        summary: 'Update a book',
        security: [{ bearerAuth: [] }],
        parameters: [bookIdParam],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': { schema: { $ref: '#/components/schemas/BookFormPayload' } },
          },
        },
        responses: {
          200: {
            description: 'Updated book',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminBook' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Book not found'),
        },
      },
      delete: {
        tags: ['Admin Books'],
        summary: 'Delete a book (and its stored cover image)',
        security: [{ bearerAuth: [] }],
        parameters: [bookIdParam],
        responses: {
          200: {
            description: 'Deletion confirmation',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { message: { type: 'string' } } },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Book not found'),
        },
      },
    },
    '/admin/books/{id}/availability': {
      patch: {
        tags: ['Admin Books'],
        summary: 'Toggle a book’s availability',
        security: [{ bearerAuth: [] }],
        parameters: [bookIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { isAvailable: { type: 'boolean' } },
                required: ['isAvailable'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated book',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminBook' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Book not found'),
        },
      },
    },
    '/admin/books/{id}/featured': {
      patch: {
        tags: ['Admin Books'],
        summary: 'Toggle whether a book is featured on the homepage',
        security: [{ bearerAuth: [] }],
        parameters: [bookIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { isFeatured: { type: 'boolean' } },
                required: ['isFeatured'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated book',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminBook' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Book not found'),
        },
      },
    },
    '/admin/products': {
      get: {
        tags: ['Admin Products'],
        summary: 'List all products with full localized fields',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'All products',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/AdminProduct' } },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
        },
      },
      post: {
        tags: ['Admin Products'],
        summary: 'Create a product (category must exist and be active)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: { $ref: '#/components/schemas/ProductFormPayload' },
            },
          },
        },
        responses: {
          201: {
            description: 'Created product',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminProduct' } },
            },
          },
          400: errorResponse('Validation failed / category missing or inactive'),
          401: errorResponse('Missing or invalid token'),
        },
      },
    },
    '/admin/products/{id}': {
      put: {
        tags: ['Admin Products'],
        summary: 'Update a product (category must exist and be active)',
        security: [{ bearerAuth: [] }],
        parameters: [productIdParam],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: { $ref: '#/components/schemas/ProductFormPayload' },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated product',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminProduct' } },
            },
          },
          400: errorResponse('Validation failed / category missing or inactive'),
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Product not found'),
        },
      },
      delete: {
        tags: ['Admin Products'],
        summary: 'Delete a product (and its stored cover image)',
        security: [{ bearerAuth: [] }],
        parameters: [productIdParam],
        responses: {
          200: {
            description: 'Deletion confirmation',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { message: { type: 'string' } } },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Product not found'),
        },
      },
    },
    '/admin/products/{id}/availability': {
      patch: {
        tags: ['Admin Products'],
        summary: 'Toggle a product’s availability',
        security: [{ bearerAuth: [] }],
        parameters: [productIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { isAvailable: { type: 'boolean' } },
                required: ['isAvailable'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated product',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminProduct' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Product not found'),
        },
      },
    },
    '/admin/products/{id}/featured': {
      patch: {
        tags: ['Admin Products'],
        summary: 'Toggle whether a product is featured on the homepage',
        security: [{ bearerAuth: [] }],
        parameters: [productIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { isFeatured: { type: 'boolean' } },
                required: ['isFeatured'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated product',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminProduct' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Product not found'),
        },
      },
    },
    '/admin/book-options': {
      get: {
        tags: ['Admin Genres & Languages'],
        summary: 'List all genres and languages, hidden ones included, with book counts',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Genres and languages',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminBookOptions' } },
            },
          },
          401: errorResponse('Missing or invalid token'),
        },
      },
      post: {
        tags: ['Admin Genres & Languages'],
        summary: 'Add a genre or language (super admin only)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/BookOptionPayload' } },
          },
        },
        responses: {
          201: {
            description: 'Created',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminBookOption' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
          403: errorResponse('Super admin access required'),
          409: errorResponse('One with this web address already exists'),
        },
      },
    },
    '/admin/book-options/{id}': {
      put: {
        tags: ['Admin Genres & Languages'],
        summary: 'Rename, hide/show or reorder a genre or language (super admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [bookOptionIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/BookOptionPayload' } },
          },
        },
        responses: {
          200: {
            description: 'Updated',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminBookOption' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
          403: errorResponse('Super admin access required'),
          404: errorResponse('Not found'),
        },
      },
      delete: {
        tags: ['Admin Genres & Languages'],
        summary: 'Delete a genre or language no book has (super admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [bookOptionIdParam],
        responses: {
          200: {
            description: 'Deletion confirmation',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/MessageResponse' } },
            },
          },
          401: errorResponse('Missing or invalid token'),
          403: errorResponse('Super admin access required'),
          404: errorResponse('Not found'),
          409: errorResponse('Books still have it, or it is the last one of its kind'),
        },
      },
    },
    '/admin/categories': {
      get: {
        tags: ['Admin Categories'],
        summary: 'List all categories, including inactive (any admin)',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'All categories',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/AdminCategory' } },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
        },
      },
      post: {
        tags: ['Admin Categories'],
        summary: 'Create a category (super admin only)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': { schema: { $ref: '#/components/schemas/CategoryFormPayload' } },
          },
        },
        responses: {
          201: {
            description: 'Created category',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminCategory' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
          403: errorResponse('Super admin access required'),
          409: errorResponse('A category with this slug already exists'),
        },
      },
    },
    '/admin/categories/{id}': {
      put: {
        tags: ['Admin Categories'],
        summary: 'Update a category (super admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [categoryIdParam],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': { schema: { $ref: '#/components/schemas/CategoryFormPayload' } },
          },
        },
        responses: {
          200: {
            description: 'Updated category',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminCategory' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
          403: errorResponse('Super admin access required'),
          404: errorResponse('Category not found'),
          409: errorResponse('A category with this slug already exists'),
        },
      },
      delete: {
        tags: ['Admin Categories'],
        summary: 'Delete a category with no products assigned (super admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [categoryIdParam],
        responses: {
          200: {
            description: 'Deletion confirmation',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { message: { type: 'string' } } },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
          403: errorResponse('Super admin access required'),
          404: errorResponse('Category not found'),
          409: errorResponse('This category still has products assigned'),
        },
      },
    },
    '/admin/gallery': {
      get: {
        tags: ['Admin Gallery'],
        summary: 'List all gallery photos (any admin)',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'All gallery photos, newest first',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/AdminGalleryPhoto' },
                },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
        },
      },
      post: {
        tags: ['Admin Gallery'],
        summary: `Add a gallery photo (at most ${GALLERY_MAX_PHOTOS} in total)`,
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: { $ref: '#/components/schemas/GalleryPhotoFormPayload' },
            },
          },
        },
        responses: {
          201: {
            description: 'Created photo',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminGalleryPhoto' } },
            },
          },
          400: errorResponse('Validation failed / photo missing'),
          401: errorResponse('Missing or invalid token'),
          409: errorResponse('The gallery is full'),
        },
      },
    },
    '/admin/gallery/{id}': {
      put: {
        tags: ['Admin Gallery'],
        summary: 'Update a gallery photo (replace image, caption, or year)',
        security: [{ bearerAuth: [] }],
        parameters: [galleryPhotoIdParam],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: { $ref: '#/components/schemas/GalleryPhotoFormPayload' },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated photo',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminGalleryPhoto' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Photo not found'),
        },
      },
      delete: {
        tags: ['Admin Gallery'],
        summary: 'Delete a gallery photo',
        security: [{ bearerAuth: [] }],
        parameters: [galleryPhotoIdParam],
        responses: {
          200: {
            description: 'Deletion confirmation',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { message: { type: 'string' } } },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Photo not found'),
        },
      },
    },
    '/admin/gatherings': {
      get: {
        tags: ['Admin Gatherings'],
        summary: 'List gatherings with registration totals, newest date first',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'All gatherings',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/AdminGathering' } },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
        },
      },
      post: {
        tags: ['Admin Gatherings'],
        summary: 'Create a gathering',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/GatheringPayload' } },
          },
        },
        responses: {
          201: {
            description: 'Created gathering',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminGathering' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
        },
      },
    },
    '/admin/gatherings/{id}': {
      put: {
        tags: ['Admin Gatherings'],
        summary: 'Update a gathering',
        security: [{ bearerAuth: [] }],
        parameters: [gatheringIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/GatheringPayload' } },
          },
        },
        responses: {
          200: {
            description: 'Updated gathering',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminGathering' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Gathering not found'),
        },
      },
      delete: {
        tags: ['Admin Gatherings'],
        summary: 'Delete a gathering and its registrations',
        security: [{ bearerAuth: [] }],
        parameters: [gatheringIdParam],
        responses: {
          200: {
            description: 'Deletion confirmation',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { message: { type: 'string' } } },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Gathering not found'),
        },
      },
    },
    '/admin/gatherings/{id}/live': {
      patch: {
        tags: ['Admin Gatherings'],
        summary: 'Put a gathering live (others go offline) or take it offline',
        security: [{ bearerAuth: [] }],
        parameters: [gatheringIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { isLive: { type: 'boolean' } },
                required: ['isLive'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated gathering',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminGathering' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Gathering not found'),
        },
      },
    },
    '/admin/gatherings/{id}/registrations': {
      get: {
        tags: ['Admin Gatherings'],
        summary: 'Guest list for a gathering, newest first',
        security: [{ bearerAuth: [] }],
        parameters: [gatheringIdParam],
        responses: {
          200: {
            description: 'Registrations',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/AdminGatheringRegistration' },
                },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Gathering not found'),
        },
      },
    },
    '/admin/gatherings/{id}/registrations/{registrationId}': {
      delete: {
        tags: ['Admin Gatherings'],
        summary: 'Remove a guest (e.g. a cancellation)',
        security: [{ bearerAuth: [] }],
        parameters: [
          gatheringIdParam,
          {
            ...bookIdParam,
            name: 'registrationId',
            description: 'MongoDB ObjectId of the registration',
          },
        ],
        responses: {
          200: {
            description: 'Deletion confirmation',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { message: { type: 'string' } } },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Registration not found'),
        },
      },
    },
    '/admin/testimonials': {
      get: {
        tags: ['Admin Testimonials'],
        summary: 'List all testimonials, published and draft (any admin)',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'All testimonials, newest first',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/AdminTestimonial' },
                },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
        },
      },
      post: {
        tags: ['Admin Testimonials'],
        summary: 'Add a testimonial',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/TestimonialPayload' } },
          },
        },
        responses: {
          201: {
            description: 'Created testimonial',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminTestimonial' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
        },
      },
    },
    '/admin/testimonials/{id}': {
      put: {
        tags: ['Admin Testimonials'],
        summary: 'Update a testimonial (text, city, or published state)',
        security: [{ bearerAuth: [] }],
        parameters: [testimonialIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/TestimonialPayload' } },
          },
        },
        responses: {
          200: {
            description: 'Updated testimonial',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminTestimonial' } },
            },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Testimonial not found'),
        },
      },
      delete: {
        tags: ['Admin Testimonials'],
        summary: 'Delete a testimonial',
        security: [{ bearerAuth: [] }],
        parameters: [testimonialIdParam],
        responses: {
          200: {
            description: 'Deletion confirmation',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { message: { type: 'string' } } },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Testimonial not found'),
        },
      },
    },
    '/admin/admins': {
      get: {
        tags: ['Admins'],
        summary: 'List admin accounts',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'All admin accounts',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/Admin' } },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
          403: errorResponse('Super admin access required'),
        },
      },
      post: {
        tags: ['Admins'],
        summary: 'Create an admin account',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8 },
                  role: { type: 'string', enum: [...ADMIN_ROLES] },
                },
                required: ['email', 'password', 'role'],
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Created admin',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Admin' } } },
          },
          400: errorResponse('Validation failed'),
          401: errorResponse('Missing or invalid token'),
          403: errorResponse('Super admin access required'),
          409: errorResponse('An admin with this email already exists'),
        },
      },
    },
    '/admin/admins/{id}': {
      delete: {
        tags: ['Admins'],
        summary: 'Delete an admin account (cannot delete yourself)',
        security: [{ bearerAuth: [] }],
        parameters: [adminIdParam],
        responses: {
          200: {
            description: 'Deletion confirmation',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { message: { type: 'string' } } },
              },
            },
          },
          400: errorResponse('Cannot act on your own account'),
          401: errorResponse('Missing or invalid token'),
          403: errorResponse('Super admin access required'),
          404: errorResponse('Admin not found'),
        },
      },
    },
    '/admin/admins/{id}/deactivate': {
      patch: {
        tags: ['Admins'],
        summary: 'Deactivate an admin (revokes their tokens)',
        security: [{ bearerAuth: [] }],
        parameters: [adminIdParam],
        responses: {
          200: {
            description: 'Updated admin',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Admin' } } },
          },
          400: errorResponse('Cannot act on your own account'),
          401: errorResponse('Missing or invalid token'),
          403: errorResponse('Super admin access required'),
          404: errorResponse('Admin not found'),
        },
      },
    },
    '/admin/admins/{id}/reactivate': {
      patch: {
        tags: ['Admins'],
        summary: 'Reactivate a deactivated admin',
        security: [{ bearerAuth: [] }],
        parameters: [adminIdParam],
        responses: {
          200: {
            description: 'Updated admin',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Admin' } } },
          },
          401: errorResponse('Missing or invalid token'),
          403: errorResponse('Super admin access required'),
          404: errorResponse('Admin not found'),
        },
      },
    },
    '/admin/admins/{id}/role': {
      patch: {
        tags: ['Admins'],
        summary: 'Change an admin’s role (cannot change your own)',
        security: [{ bearerAuth: [] }],
        parameters: [adminIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { role: { type: 'string', enum: [...ADMIN_ROLES] } },
                required: ['role'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Updated admin',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Admin' } } },
          },
          400: errorResponse('Validation failed / cannot change own role'),
          401: errorResponse('Missing or invalid token'),
          403: errorResponse('Super admin access required'),
          404: errorResponse('Admin not found'),
        },
      },
    },
    '/admin/admins/{id}/force-password-reset': {
      patch: {
        tags: ['Admins'],
        summary: "Force-reset another admin's password (cannot target yourself)",
        description:
          'Generates a new temporary password, hashes and stores it, and sets mustChangePassword so the admin must change it on next login. Also invalidates any sessions the admin currently holds. The plaintext temporary password is returned once in this response and is never stored or retrievable again.',
        security: [{ bearerAuth: [] }],
        parameters: [adminIdParam],
        responses: {
          200: {
            description: 'One-time temporary password for the target admin',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { temporaryPassword: { type: 'string' } },
                  required: ['temporaryPassword'],
                },
              },
            },
          },
          400: errorResponse('Cannot act on your own account'),
          401: errorResponse('Missing or invalid token'),
          403: errorResponse('Super admin access required'),
          404: errorResponse('Admin not found'),
        },
      },
    },
    '/admin/orders': {
      get: {
        tags: ['Admin Orders'],
        summary: 'List orders (paginated)',
        security: bearer,
        parameters: [
          {
            name: 'view',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: [...ORDER_VIEWS], default: 'all' },
          },
          {
            name: 'search',
            in: 'query',
            required: false,
            schema: { type: 'string' },
            description: 'Matches order number, customer name/phone, or item title',
          },
          {
            name: 'sort',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['newest', 'oldest'], default: 'newest' },
          },
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', default: 1 } },
          {
            name: 'pageSize',
            in: 'query',
            required: false,
            schema: { type: 'integer', default: 25, maximum: 100 },
          },
        ],
        responses: {
          200: jsonResponse('A page of orders', 'AdminOrderPage'),
          401: errorResponse('Missing or invalid token'),
        },
      },
    },
    '/admin/orders/counts': {
      get: {
        tags: ['Admin Orders'],
        summary: 'Number of orders in each view (for tab badges)',
        security: bearer,
        responses: {
          200: {
            description: 'Counts keyed by view',
            content: {
              'application/json': {
                schema: { type: 'object', additionalProperties: { type: 'integer' } },
              },
            },
          },
        },
      },
    },
    '/admin/orders/{id}': {
      get: {
        tags: ['Admin Orders'],
        summary: 'Get one order',
        security: bearer,
        parameters: [orderIdParam],
        responses: {
          200: jsonResponse('Order', 'AdminOrder'),
          404: errorResponse('Order not found'),
        },
      },
    },
    '/admin/orders/{id}/status': {
      patch: adminOrderAction(
        'Move an order along (packed, shipped, delivered, returned, cancelled)',
        'OrderStatusUpdate',
        'Transition not allowed, unpaid order shipped, or courier / tracking number missing'
      ),
    },
    '/admin/orders/{id}/payment': {
      patch: adminOrderAction(
        'Record, revert, or refund a payment (takes / returns stock)',
        'PaymentUpdate',
        'Payment change not allowed in the current state'
      ),
    },
    '/admin/orders/{id}/delivery-charge': {
      patch: adminOrderAction(
        'Override the delivery charge (before payment only)',
        'DeliveryChargeUpdate',
        'Order already paid or cancelled'
      ),
    },
    '/admin/orders/{id}/notes': {
      post: adminOrderAction('Add an internal note', 'OrderNote', 'Validation failed'),
    },
    '/admin/orders/{id}/resolve': {
      post: adminOrderAction(
        'Clear "needs attention", taking any stock still owed',
        'ResolveAttention',
        'Validation failed'
      ),
    },
    '/admin/orders/{id}/return': {
      post: {
        tags: ['Admin Orders'],
        summary: "Approve or decline a customer's return request",
        description:
          'An approved return is then handled as usual: mark the order returned once the parcel is back, then mark the payment refunded. The customer is emailed the decision.',
        security: bearer,
        parameters: [orderIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['decision'],
                properties: {
                  decision: { type: 'string', enum: ['approved', 'declined'] },
                  note: { type: 'string', maxLength: 500, description: 'Shown to the customer' },
                },
              },
            },
          },
        },
        responses: {
          200: jsonResponse('The order', 'AdminOrder'),
          400: errorResponse('No open return request'),
        },
      },
    },
    '/admin/orders/{id}/receipt': {
      get: {
        tags: ['Admin Orders'],
        summary: 'Download the receipt PDF for a paid order',
        description:
          'Issues a receipt number (LL/<financial year>/0001…) on first request; later requests reuse it.',
        security: bearer,
        parameters: [orderIdParam],
        responses: {
          200: {
            description: 'Receipt PDF',
            content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } },
          },
          400: errorResponse('Payment not recorded yet'),
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Order not found'),
        },
      },
    },
    '/admin/inventory': {
      get: {
        tags: ['Admin Inventory'],
        summary: 'List books and products with their stock',
        security: bearer,
        parameters: [
          {
            name: 'status',
            in: 'query',
            required: false,
            schema: {
              type: 'string',
              enum: ['all', 'low', 'out', 'attention', 'untracked'],
              default: 'all',
            },
          },
          {
            name: 'itemType',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: [...ITEM_TYPES] },
          },
          { name: 'search', in: 'query', required: false, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Items',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/InventoryItem' } },
              },
            },
          },
        },
      },
    },
    '/admin/inventory/{itemType}/{id}/adjustments': {
      post: {
        tags: ['Admin Inventory'],
        summary: 'Add, remove, set, or stop tracking stock',
        security: bearer,
        parameters: itemParams,
        requestBody: jsonBody('StockAdjustment'),
        responses: {
          200: jsonResponse('Updated item', 'InventoryItem'),
          400: errorResponse('Validation failed'),
          404: errorResponse('Item not found'),
          409: errorResponse('Not enough stock to remove, or stock not tracked'),
        },
      },
    },
    '/admin/inventory/{itemType}/{id}/movements': {
      get: {
        tags: ['Admin Inventory'],
        summary: 'Stock history for an item (newest first, last 200)',
        security: bearer,
        parameters: itemParams,
        responses: {
          200: {
            description: 'Movements',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/StockMovement' } },
              },
            },
          },
        },
      },
    },
    '/admin/settings': {
      get: {
        tags: ['Admin Settings'],
        summary: 'Store, delivery, and inventory settings',
        security: bearer,
        responses: { 200: jsonResponse('Settings', 'StoreSettings') },
      },
      put: {
        tags: ['Admin Settings'],
        summary: 'Save settings (super admin only)',
        security: bearer,
        requestBody: jsonBody('StoreSettings'),
        responses: {
          200: jsonResponse('Saved settings', 'StoreSettings'),
          400: errorResponse('Validation failed'),
          403: errorResponse('Super admin access required'),
        },
      },
    },
    '/customer/register': {
      post: {
        tags: ['Customer Account'],
        summary:
          'Create an account; no session until the emailed 6-digit code is confirmed (POST /customer/verify-code)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8 },
                  name: { type: 'string' },
                  phone: { type: 'string' },
                },
                required: ['email', 'password', 'name'],
              },
            },
          },
        },
        responses: {
          201: { description: '{ status: "verify_email", email }: a code has been emailed' },
          409: errorResponse('Email already registered and confirmed'),
        },
      },
    },
    '/customer/login': {
      post: {
        tags: ['Customer Account'],
        summary: 'Sign in',
        responses: {
          200: {
            description:
              'A CustomerSession, or { status: "verify_email", email } when the email is not confirmed yet (a code has been emailed)',
          },
          401: errorResponse('Incorrect email or password'),
        },
      },
    },
    '/customer/google': {
      post: {
        tags: ['Customer Account'],
        summary: 'Sign in or up with a Google ID token (links an existing account by email)',
        description:
          'Needs GOOGLE_CLIENT_ID. Only Google-verified emails are accepted; an existing account with the same email is linked, and earlier guest orders with that email are attached.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  credential: { type: 'string', description: 'Google ID token' },
                  intent: {
                    type: 'string',
                    enum: ['signin', 'signup'],
                    default: 'signup',
                    description:
                      'signin: an unknown Google account returns { status: "no_account" } instead of creating one',
                  },
                },
                required: ['credential'],
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Signed in — CustomerSession plus isNewAccount',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/CustomerSession' } },
            },
          },
          401: errorResponse('Token not valid, or Google email not verified'),
        },
      },
    },
    '/customer/facebook': {
      post: {
        tags: ['Customer Account'],
        summary: 'Sign in with Facebook (returns a session, or asks for an email)',
        description:
          'Needs FACEBOOK_APP_ID and FACEBOOK_APP_SECRET. Never merges into an existing account by email (409 instead); new accounts must still confirm their email. When Facebook gives no email the response is { status: "needs_email", pendingToken }.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  code: { type: 'string', description: "Code from Facebook's login dialog" },
                  redirectUri: {
                    type: 'string',
                    description: 'Must be <frontend origin>/account/facebook/callback',
                  },
                  intent: {
                    type: 'string',
                    enum: ['signin', 'signup'],
                    default: 'signup',
                    description:
                      'signin: an unknown Facebook account returns { status: "no_account", pendingToken } to confirm with /customer/facebook/complete',
                  },
                },
                required: ['code', 'redirectUri'],
              },
            },
          },
        },
        responses: {
          200: {
            description:
              '{ status: "signed_in", token, customer, isNewAccount } or { status: "needs_email", pendingToken, name }',
          },
          401: errorResponse('Facebook sign-in failed'),
          409: errorResponse('An account with this email already exists'),
        },
      },
    },
    '/customer/facebook/complete': {
      post: {
        tags: ['Customer Account'],
        summary:
          'Finish a Facebook sign-up (confirm, plus an email if Facebook gave none) within 15 minutes',
        responses: {
          200: { description: 'Signed in' },
          401: errorResponse('Pending sign-up expired or invalid'),
          409: errorResponse('Email already used'),
        },
      },
    },
    '/customer/facebook/connect': {
      post: {
        tags: ['Customer Account'],
        summary: 'Connect Facebook to the signed-in account',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  code: { type: 'string', description: "Code from Facebook's login dialog" },
                  redirectUri: {
                    type: 'string',
                    description: 'Must be <frontend origin>/account/facebook/callback',
                  },
                  intent: {
                    type: 'string',
                    enum: ['signin', 'signup'],
                    default: 'signup',
                    description:
                      'signin: an unknown Facebook account returns { status: "no_account", pendingToken } to confirm with /customer/facebook/complete',
                  },
                },
                required: ['code', 'redirectUri'],
              },
            },
          },
        },
        responses: {
          200: jsonResponse('Customer', 'Customer'),
          409: errorResponse('That Facebook account is connected to another account'),
        },
      },
    },
    '/customer/verify-email': {
      post: {
        tags: ['Customer Account'],
        summary: 'Confirm the email with a link sent before codes (links earlier guest orders)',
        responses: {
          200: jsonResponse('Verified', 'Customer'),
          401: errorResponse('Invalid or expired link'),
        },
      },
    },
    '/customer/forgot-password': {
      post: {
        tags: ['Customer Account'],
        summary: 'Email a reset link (same answer for unknown emails)',
        responses: { 200: { description: 'Accepted' } },
      },
    },
    '/customer/reset-password': {
      post: {
        tags: ['Customer Account'],
        summary: 'Set a new password from a reset link; signs out other devices',
        responses: {
          200: { description: 'Updated' },
          401: errorResponse('Invalid or expired link'),
        },
      },
    },
    '/customer/me': {
      get: {
        tags: ['Customer Account'],
        summary: 'Current customer',
        security: bearer,
        responses: {
          200: jsonResponse('Customer', 'Customer'),
          401: errorResponse('Not signed in'),
        },
      },
      patch: {
        tags: ['Customer Account'],
        summary: 'Update name and phone',
        security: bearer,
        responses: { 200: jsonResponse('Customer', 'Customer') },
      },
    },
    '/customer/verify-code': {
      post: {
        tags: ['Customer Account'],
        summary:
          'Confirm the email with the 6-digit code and sign in (links earlier guest orders placed with it)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'code'],
                properties: { email: { type: 'string' }, code: { type: 'string' } },
              },
            },
          },
        },
        responses: {
          200: jsonResponse('Signed in', 'CustomerSession'),
          400: errorResponse('Wrong, expired or used-up code'),
        },
      },
    },
    '/customer/resend-code': {
      post: {
        tags: ['Customer Account'],
        summary: 'Email a new code (at most one a minute, five an hour); same answer for any email',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: { email: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: jsonResponse('Accepted', 'MessageResponse') },
      },
    },
    '/customer/change-password': {
      post: {
        tags: ['Customer Account'],
        summary: 'Change password; returns a fresh session and signs out other devices',
        security: bearer,
        responses: { 200: jsonResponse('Signed in', 'CustomerSession') },
      },
    },
    '/customer/delete-account': {
      post: {
        tags: ['Customer Account'],
        summary:
          'Delete your own account (password, or email for Google/Facebook-only accounts); refused while orders are in progress',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  password: { type: 'string' },
                  confirmEmail: { type: 'string' },
                  deleteReviews: { type: 'boolean', default: true },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Deleted; says whether the confirmation email went out' },
          400: { description: 'Wrong password or email' },
          409: { description: 'Orders still in progress' },
        },
      },
    },
    '/customer/addresses': {
      post: {
        tags: ['Customer Account'],
        summary: 'Save an address (max 10; the first becomes the default)',
        security: bearer,
        requestBody: jsonBody('CustomerAddress'),
        responses: { 201: jsonResponse('Customer', 'Customer') },
      },
    },
    '/customer/addresses/{addressId}': {
      put: {
        tags: ['Customer Account'],
        summary: 'Edit a saved address',
        security: bearer,
        requestBody: jsonBody('CustomerAddress'),
        responses: { 200: jsonResponse('Customer', 'Customer') },
      },
      delete: {
        tags: ['Customer Account'],
        summary: 'Delete a saved address',
        security: bearer,
        responses: { 200: jsonResponse('Customer', 'Customer') },
      },
    },
    '/customer/cart': {
      get: {
        tags: ['Customer Account'],
        summary: "The signed-in customer's saved cart (deleted items are left out)",
        security: bearer,
        responses: {
          200: {
            description:
              '{ items: { itemType, itemId, quantity, title, subtitle, price, coverImageUrl }[] }',
          },
        },
      },
      put: {
        tags: ['Customer Account'],
        summary:
          'Replace the saved cart. Body: { items: { itemType, itemId, quantity }[] } — up to 20 lines, quantity 1–20; an empty list clears it. Placing an order also clears it.',
        security: bearer,
        responses: {
          200: { description: 'The saved cart, same shape as GET' },
          400: errorResponse('Validation failed'),
        },
      },
    },
    '/customer/wishlist': {
      get: {
        tags: ['Customer Account'],
        summary: "The signed-in customer's wishlist, newest first (deleted items are left out)",
        security: bearer,
        responses: {
          200: {
            description:
              '{ items: { itemType, itemId, title, subtitle, price, coverImageUrl, isAvailable, stockStatus, addedAt }[] }',
          },
        },
      },
      put: {
        tags: ['Customer Account'],
        summary:
          'Replace the wishlist. Body: { items: { itemType, itemId }[] }, newest first — up to 100 items; an empty list clears it. Items already saved keep their original addedAt.',
        security: bearer,
        responses: {
          200: { description: 'The wishlist, same shape as GET' },
          400: errorResponse('Validation failed'),
        },
      },
    },
    '/customer/orders': {
      get: {
        tags: ['Customer Account'],
        summary: "The signed-in customer's orders",
        security: bearer,
        responses: { 200: { description: '{ orders: CustomerOrder[], total, page, pageSize }' } },
      },
    },
    '/customer/orders/{id}': {
      get: {
        tags: ['Customer Account'],
        summary: 'One of their orders',
        security: bearer,
        responses: {
          200: jsonResponse('Order', 'CustomerOrder'),
          404: errorResponse('Not found (or not theirs)'),
        },
      },
    },
    '/customer/orders/{id}/cancel': {
      post: {
        tags: ['Customer Account'],
        summary: 'Cancel your own order while it is awaiting payment or placed (not yet packed)',
        description:
          'Stock and any coupon use are given back. A paid order is flagged for the shop to refund.',
        security: bearer,
        parameters: [orderIdParam],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { reason: { type: 'string', maxLength: 300 } },
              },
            },
          },
        },
        responses: {
          200: { description: 'The order (CustomerOrder)' },
          400: errorResponse('Already being prepared'),
          404: errorResponse('Order not found'),
        },
      },
    },
    '/customer/orders/{id}/return': {
      post: {
        tags: ['Customer Account'],
        summary: 'Ask to return a delivered order (once, within 7 days of delivery)',
        security: bearer,
        parameters: [orderIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['reason'],
                properties: {
                  reason: { type: 'string', enum: [...RETURN_REASONS] },
                  details: { type: 'string', maxLength: 1000 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'The order (CustomerOrder), with returnRequest' },
          400: errorResponse('Not delivered, outside the window, or already requested'),
          404: errorResponse('Order not found'),
        },
      },
    },
    '/customer/orders/{id}/receipt': {
      get: {
        tags: ['Customer Account'],
        summary: 'Download the receipt PDF (paid orders only)',
        security: bearer,
        responses: {
          200: { description: 'Receipt PDF' },
          400: errorResponse('Not paid yet'),
        },
      },
    },
    '/admin/customers': {
      get: {
        tags: ['Admin Customers'],
        summary: 'List customers with order count and total spent',
        security: bearer,
        responses: { 200: { description: '{ customers, total, page, pageSize }' } },
      },
    },
    '/admin/customers/{id}': {
      get: {
        tags: ['Admin Customers'],
        summary: 'One customer with addresses and recent orders',
        security: bearer,
        responses: {
          200: { description: 'Customer with orders' },
          404: errorResponse('Not found'),
        },
      },
      delete: {
        tags: ['Admin Customers'],
        summary: 'Delete a customer account on request (super admin)',
        description:
          'Removes the account, saved addresses, cart, wishlist, Google/Facebook sign-in links, back-in-stock alerts and the newsletter sign-up. Orders are kept (with their own copy of name and address) but unlinked. Reviews stay unless deleteReviews=true. Refused while the customer has an order in progress. The customer is emailed a confirmation.',
        security: bearer,
        parameters: [
          {
            name: 'deleteReviews',
            in: 'query',
            required: false,
            schema: { type: 'boolean', default: false },
          },
        ],
        responses: {
          200: {
            description:
              '{ ordersKept, reviewsDeleted, reviewsKept, emailed }: emailed says whether the confirmation email to the customer went out',
          },
          403: errorResponse('Not a super admin'),
          404: errorResponse('Not found'),
          409: errorResponse('The customer has orders in progress'),
        },
      },
    },
    '/seo/sitemap': {
      get: {
        tags: ['Books'],
        summary: 'Slugs and update times of every page worth indexing',
        description:
          'Available books and products and active categories. The storefront turns this into /sitemap.xml under its own domain.',
        responses: {
          200: {
            description: '{ books, products, categories }: each a list of { slug, updatedAt }',
          },
        },
      },
    },
    '/stock-alerts': {
      post: {
        tags: ['Stock Alerts'],
        summary: 'Ask to be emailed when a sold-out item is back',
        description: 'Repeating the request is harmless. Items already in stock are not signed up.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['itemType', 'itemId', 'email'],
                properties: {
                  itemType: { type: 'string', enum: [...ITEM_TYPES] },
                  itemId: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                },
              },
            },
          },
        },
        responses: {
          200: jsonResponse('Signed up (or already in stock)', 'MessageResponse'),
          400: errorResponse('Validation failed'),
          404: errorResponse('Item not found'),
        },
      },
    },
    '/reviews': {
      get: {
        tags: ['Reviews'],
        summary: 'Visible reviews of one item, newest first, with the average and star counts',
        parameters: [
          {
            name: 'itemType',
            in: 'query',
            required: true,
            schema: { type: 'string', enum: [...ITEM_TYPES] },
          },
          { name: 'itemId', in: 'query', required: true, schema: { type: 'string' } },
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', minimum: 1 } },
          {
            name: 'pageSize',
            in: 'query',
            required: false,
            schema: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
          },
        ],
        responses: {
          200: {
            description:
              '{ reviews: [{ _id, displayName, rating, body, createdAt }], total, page, pageSize, average, distribution: counts for 1 to 5 stars }',
          },
          400: errorResponse('Validation failed'),
        },
      },
    },
    '/customer/reviews/mine': {
      get: {
        tags: ['Reviews'],
        summary: 'Whether the signed-in customer can review an item, and their review if any',
        security: bearer,
        parameters: [
          {
            name: 'itemType',
            in: 'query',
            required: true,
            schema: { type: 'string', enum: [...ITEM_TYPES] },
          },
          { name: 'itemId', in: 'query', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: { description: '{ canReview, review }' },
          401: errorResponse('Not signed in'),
        },
      },
    },
    '/customer/reviews': {
      put: {
        tags: ['Reviews'],
        summary: 'Write or replace a review (customers with a delivered order for the item)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['itemType', 'itemId', 'rating'],
                properties: {
                  itemType: { type: 'string', enum: [...ITEM_TYPES] },
                  itemId: { type: 'string' },
                  rating: { type: 'integer', minimum: 1, maximum: 5 },
                  body: { type: 'string', maxLength: REVIEW_BODY_MAX_LENGTH },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'The review' },
          401: errorResponse('Not signed in'),
          403: errorResponse('Item not delivered to this customer'),
        },
      },
    },
    '/customer/reviews/{id}': {
      delete: {
        tags: ['Reviews'],
        summary: 'Delete your own review',
        security: bearer,
        responses: {
          200: jsonResponse('Deleted', 'MessageResponse'),
          404: errorResponse('Review not found'),
        },
      },
    },
    '/admin/coupons': {
      get: {
        tags: ['Admin Coupons'],
        summary: 'List coupons, newest first, with how often each was used',
        security: bearer,
        responses: { 200: { description: 'Coupons' } },
      },
      post: {
        tags: ['Admin Coupons'],
        summary: 'Create a coupon',
        security: bearer,
        requestBody: jsonBody('CouponPayload'),
        responses: {
          201: { description: 'The coupon' },
          400: errorResponse('Validation failed'),
          409: errorResponse('Code already exists'),
        },
      },
    },
    '/admin/coupons/{id}': {
      put: {
        tags: ['Admin Coupons'],
        summary: 'Replace a coupon',
        security: bearer,
        requestBody: jsonBody('CouponPayload'),
        responses: {
          200: { description: 'The coupon' },
          404: errorResponse('Coupon not found'),
          409: errorResponse('Code already exists'),
        },
      },
      delete: {
        tags: ['Admin Coupons'],
        summary: 'Delete a coupon (past orders keep their code and discount)',
        security: bearer,
        responses: {
          200: jsonResponse('Deleted', 'MessageResponse'),
          404: errorResponse('Coupon not found'),
        },
      },
    },
    '/admin/reviews': {
      get: {
        tags: ['Admin Reviews'],
        summary: 'All reviews, newest first',
        security: bearer,
        parameters: [
          {
            name: 'status',
            in: 'query',
            required: false,
            schema: {
              type: 'string',
              enum: ['all', 'pending', 'visible', 'hidden'],
              default: 'all',
            },
          },
          { name: 'page', in: 'query', required: false, schema: { type: 'integer', minimum: 1 } },
          {
            name: 'pageSize',
            in: 'query',
            required: false,
            schema: { type: 'integer', minimum: 1, maximum: 100 },
          },
        ],
        responses: { 200: { description: '{ reviews, total, page, pageSize }' } },
      },
    },
    '/admin/reviews/{id}': {
      patch: {
        tags: ['Admin Reviews'],
        summary: 'Approve, hide or show a review (only approved, visible reviews count)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  isHidden: { type: 'boolean' },
                  isApproved: {
                    type: 'boolean',
                    description: 'Approve a review held because approval is switched on',
                  },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'The review' }, 404: errorResponse('Review not found') },
      },
      delete: {
        tags: ['Admin Reviews'],
        summary: 'Delete a review',
        security: bearer,
        responses: {
          200: jsonResponse('Deleted', 'MessageResponse'),
          404: errorResponse('Review not found'),
        },
      },
    },
    '/catalog/items': {
      get: {
        tags: ['Books'],
        summary: 'Current details for up to 12 books/products (recently viewed)',
        parameters: [
          {
            name: 'items',
            in: 'query',
            required: true,
            schema: { type: 'string' },
            description: 'Comma-separated book:<id> / product:<id>, in the order wanted',
          },
          langQueryParam,
        ],
        responses: {
          200: { description: '[{ itemType, item }] in the order asked; missing items left out' },
          400: errorResponse('Validation failed'),
        },
      },
    },
    '/newsletter/subscribe': {
      post: {
        tags: ['Newsletter'],
        summary: 'Join the newsletter (same answer whether or not already on it)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  name: { type: 'string', maxLength: 120 },
                },
              },
            },
          },
        },
        responses: {
          200: jsonResponse('Subscribed', 'MessageResponse'),
          400: errorResponse('Validation failed'),
          409: errorResponse('The newsletter is switched off in settings'),
        },
      },
    },
    '/newsletter/unsubscribe': {
      post: {
        tags: ['Newsletter'],
        summary: 'Leave the newsletter with the token from the welcome email',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['token'],
                properties: { token: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: jsonResponse('Unsubscribed', 'MessageResponse') },
      },
    },
    '/customer/cart-reminders/unsubscribe': {
      post: {
        tags: ['Customer Account'],
        summary: 'Stop cart reminder emails with the token from a reminder',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['token'],
                properties: { token: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: jsonResponse('Unsubscribed', 'MessageResponse') },
      },
    },
    '/newsletter/one-click': {
      post: {
        tags: ['Newsletter'],
        summary: 'One-click unsubscribe (RFC 8058) from the newsletter, called by mail apps',
        parameters: [{ name: 'token', in: 'query', required: true, schema: { type: 'string' } }],
        responses: { 200: jsonResponse('Unsubscribed', 'MessageResponse') },
      },
    },
    '/customer/cart-reminders/one-click': {
      post: {
        tags: ['Customer Account'],
        summary: 'One-click unsubscribe (RFC 8058) from a cart reminder, called by mail apps',
        parameters: [{ name: 'token', in: 'query', required: true, schema: { type: 'string' } }],
        responses: { 200: jsonResponse('Unsubscribed', 'MessageResponse') },
      },
    },
    '/customer/welcome-offer': {
      get: {
        tags: ['Customer Account'],
        summary: "The newest announced offer the signed-in customer's next order can have",
        security: bearer,
        responses: {
          200: {
            description:
              '{ eligible, offer } — offer has the code and terms (discountType, value, maxDiscount, minSubtotal, description) when eligible, else null',
          },
        },
      },
    },
    '/customer/newsletter': {
      get: {
        tags: ['Customer Account'],
        summary: "Whether the signed-in customer's email is subscribed",
        security: bearer,
        responses: { 200: { description: '{ subscribed }' } },
      },
      put: {
        tags: ['Customer Account'],
        summary: 'Subscribe or unsubscribe the signed-in customer',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['subscribed'],
                properties: { subscribed: { type: 'boolean' } },
              },
            },
          },
        },
        responses: { 200: { description: '{ subscribed }' } },
      },
    },
    '/admin/newsletter': {
      get: {
        tags: ['Admin Newsletter'],
        summary: 'Subscribers, newest first, with counts',
        security: bearer,
        responses: { 200: { description: '{ subscribers, total, page, pageSize, counts }' } },
      },
    },
    '/admin/newsletter/export.csv': {
      get: {
        tags: ['Admin Newsletter'],
        summary: 'Everyone subscribed, as CSV for a mailing tool',
        security: bearer,
        responses: { 200: { description: 'text/csv: email, name, source, subscribed_at' } },
      },
    },
    '/admin/newsletter/{id}': {
      delete: {
        tags: ['Admin Newsletter'],
        summary: 'Remove a subscriber completely',
        security: bearer,
        responses: {
          200: jsonResponse('Removed', 'MessageResponse'),
          404: errorResponse('Subscriber not found'),
        },
      },
    },
    '/orders/{id}/payment': {
      get: {
        tags: ['Payments'],
        summary: 'A fresh Razorpay checkout session for an order waiting on payment',
        parameters: [
          {
            name: 'token',
            in: 'query',
            required: false,
            schema: { type: 'string' },
            description: 'Guest orders: the private token from the order link',
          },
        ],
        responses: {
          200: {
            description:
              '{ provider, keyId, razorpayOrderId, amount (paise), currency, name, description, prefill, expiresAt }',
          },
          400: errorResponse('Not waiting for payment'),
          404: errorResponse('Order not found'),
        },
      },
    },
    '/orders/{id}/payment/confirm': {
      post: {
        tags: ['Payments'],
        summary:
          "Confirm a payment with Razorpay's signed response (signature checked server-side)",
        parameters: [
          {
            name: 'token',
            in: 'query',
            required: false,
            schema: { type: 'string' },
            description: 'Guest orders: the private token from the order link',
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['razorpay_order_id', 'razorpay_payment_id', 'razorpay_signature'],
                properties: {
                  razorpay_order_id: { type: 'string' },
                  razorpay_payment_id: { type: 'string' },
                  razorpay_signature: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'The order, now paid' },
          400: errorResponse('Payment could not be verified'),
        },
      },
    },
    '/payments/razorpay/webhook': {
      post: {
        tags: ['Payments'],
        summary:
          'Razorpay webhook (X-Razorpay-Signature over the raw body); marks orders paid, records failures and refunds',
        responses: {
          200: { description: 'Accepted' },
          400: errorResponse('Bad signature'),
        },
      },
    },
    '/orders/{id}/cancel': {
      post: {
        tags: ['Guest Orders'],
        summary: 'Cancel a guest order before it is packed',
        parameters: [
          {
            name: 'token',
            in: 'query',
            required: false,
            schema: { type: 'string' },
            description: 'Guest orders: the private token from the order link',
          },
        ],
        responses: {
          200: { description: 'The cancelled order' },
          400: errorResponse('Cannot cancel'),
        },
      },
    },
    '/orders/{id}/return': {
      post: {
        tags: ['Guest Orders'],
        summary: 'Ask to return a delivered guest order (once, within 7 days)',
        parameters: [
          {
            name: 'token',
            in: 'query',
            required: false,
            schema: { type: 'string' },
            description: 'Guest orders: the private token from the order link',
          },
        ],
        responses: {
          200: { description: 'The order with its return request' },
          400: errorResponse('Cannot return'),
        },
      },
    },
    '/orders/{id}/receipt': {
      get: {
        tags: ['Guest Orders'],
        summary: 'Receipt PDF for a paid guest order',
        parameters: [
          {
            name: 'token',
            in: 'query',
            required: false,
            schema: { type: 'string' },
            description: 'Guest orders: the private token from the order link',
          },
        ],
        responses: { 200: { description: 'application/pdf' }, 404: errorResponse('No receipt') },
      },
    },
    '/admin/reports/sales': {
      get: {
        tags: ['Admin Reports'],
        summary:
          'Paid orders between two dates (India time): totals, per-day or per-month series, top 10 best sellers',
        security: bearer,
        parameters: [
          { name: 'from', in: 'query', required: true, schema: { type: 'string', format: 'date' } },
          { name: 'to', in: 'query', required: true, schema: { type: 'string', format: 'date' } },
          {
            name: 'groupBy',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['day', 'month'] },
          },
        ],
        responses: {
          200: { description: '{ totals, series, bestSellers }' },
          400: errorResponse('Validation failed'),
        },
      },
    },
    '/admin/reports/orders.csv': {
      get: {
        tags: ['Admin Reports'],
        summary: 'Orders placed between two dates, as CSV',
        security: bearer,
        parameters: [
          { name: 'from', in: 'query', required: true, schema: { type: 'string', format: 'date' } },
          { name: 'to', in: 'query', required: true, schema: { type: 'string', format: 'date' } },
        ],
        responses: { 200: { description: 'text/csv' } },
      },
    },
    '/admin/reports/stock.csv': {
      get: {
        tags: ['Admin Reports'],
        summary: 'Every book and product with its stock, as CSV',
        security: bearer,
        responses: { 200: { description: 'text/csv' } },
      },
    },
    '/admin/books/import': {
      post: {
        tags: ['Admin Books'],
        summary:
          'Add books from a CSV (up to 500 rows; duplicates skipped). dryRun=true only checks.',
        security: bearer,
        parameters: [{ name: 'dryRun', in: 'query', required: false, schema: { type: 'boolean' } }],
        requestBody: { required: true, content: { 'text/csv': { schema: { type: 'string' } } } },
        responses: {
          200: { description: '{ created, skipped, errors, rows }' },
          400: errorResponse('Validation failed'),
        },
      },
    },
    '/admin/activity': {
      get: {
        tags: ['Admin Activity'],
        summary: 'Admin changes, newest first (kept for a year)',
        security: bearer,
        parameters: [
          { name: 'admin', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'entityType', in: 'query', required: false, schema: { type: 'string' } },
          { name: 'page', in: 'query', required: false, schema: { type: 'integer' } },
        ],
        responses: {
          200: { description: '{ entries, total, page, pageSize, admins, entityTypes }' },
        },
      },
    },
    '/admin/gift-cards': {
      get: {
        tags: ['Admin Gift Cards'],
        summary: 'All gift cards, newest first',
        security: bearer,
        responses: {
          200: {
            description:
              'Gift cards with balance and redemptions; sale is { reference, buyerName, buyerEmail, paymentId } for cards bought on the site',
          },
        },
      },
      post: {
        tags: ['Admin Gift Cards'],
        summary: 'Issue a gift card (₹100–₹50,000), optionally emailing the recipient',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['value'],
                properties: {
                  value: { type: 'integer', minimum: 100, maximum: 50000 },
                  recipientName: { type: 'string' },
                  recipientEmail: { type: 'string', format: 'email' },
                  senderName: { type: 'string' },
                  message: { type: 'string', maxLength: 300 },
                  sendEmail: { type: 'boolean' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'The new gift card' },
          400: errorResponse('Validation failed'),
        },
      },
    },
    '/admin/gift-cards/{id}': {
      patch: {
        tags: ['Admin Gift Cards'],
        summary: 'Switch a gift card on or off',
        security: bearer,
        responses: { 200: { description: 'The gift card' }, 404: errorResponse('Not found') },
      },
    },
    '/admin/gift-cards/{id}/resend': {
      post: {
        tags: ['Admin Gift Cards'],
        summary: 'Email the gift card to its recipient again',
        security: bearer,
        responses: {
          200: jsonResponse('Sent', 'MessageResponse'),
          404: errorResponse('Not found'),
        },
      },
    },
    '/gift-cards/purchases': {
      post: {
        tags: ['Gift Cards'],
        summary: 'Start buying a gift card: returns the Razorpay payment to open',
        description:
          'Only when the shop sells gift cards online (settings giftCards.sellOnline) and Razorpay is set up. The card is issued once the payment is confirmed.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['amount', 'buyerName', 'buyerEmail'],
                properties: {
                  amount: {
                    type: 'integer',
                    description: 'Rupees, within the shop’s minimum and maximum',
                  },
                  buyerName: { type: 'string' },
                  buyerEmail: { type: 'string', format: 'email' },
                  recipientName: { type: 'string' },
                  recipientEmail: {
                    type: 'string',
                    format: 'email',
                    description: 'Required when deliverTo is recipient',
                  },
                  deliverTo: { type: 'string', enum: ['recipient', 'buyer'], default: 'recipient' },
                  message: { type: 'string', maxLength: 300 },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: '{ _id, reference, amount, payment } (payment as for orders)',
          },
          400: errorResponse('Validation failed'),
          404: errorResponse('Gift cards are not sold on the website'),
          503: errorResponse('Online payment is not set up'),
        },
      },
    },
    '/gift-cards/purchases/{id}/confirm': {
      post: {
        tags: ['Gift Cards'],
        summary: 'Confirm the payment (Razorpay’s signed response) and get the card',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['razorpay_order_id', 'razorpay_payment_id', 'razorpay_signature'],
                properties: {
                  razorpay_order_id: { type: 'string' },
                  razorpay_payment_id: { type: 'string' },
                  razorpay_signature: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description:
              '{ reference, amount, recipientName, emailedTo, code, expiresAt } (code null if issuing failed)',
          },
          400: errorResponse('Payment could not be verified'),
        },
      },
    },
    '/admin/dashboard': {
      get: {
        tags: ['Admin Dashboard'],
        summary: 'Orders to ship, revenue, and stock alerts',
        security: bearer,
        responses: { 200: jsonResponse('Dashboard', 'Dashboard') },
      },
    },
  },
} as const;

export default openApiDocument;
