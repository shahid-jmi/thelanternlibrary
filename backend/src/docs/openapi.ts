import { ADMIN_ROLES } from '../modules/admins/admin.constants.js';
import {
  BOOK_GENRES,
  BOOK_LANGUAGES,
  TRANSLATION_LANGUAGES,
} from '../modules/books/book.constants.js';
import { ORDER_STATUSES } from '../modules/orders/order.model.js';
import { INDIAN_STATES } from '../modules/orders/order.constants.js';
import {
  GALLERY_MAX_PHOTOS,
  GALLERY_MAX_YEAR,
  GALLERY_MIN_YEAR,
} from '../modules/gallery/gallery.constants.js';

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

const categoryIdParam = {
  ...bookIdParam,
  description: 'MongoDB ObjectId of the category',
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

const orderIdParam = {
  ...bookIdParam,
  description: 'MongoDB ObjectId of the order',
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
      'REST API for The Lantern Library bookstore. Public endpoints serve the storefront; admin endpoints require a bearer token obtained via the login endpoint.',
  },
  servers: [{ url: '/api/v1' }],
  tags: [
    { name: 'Books', description: 'Public storefront catalogue' },
    { name: 'Products', description: 'Public non-book catalogue (postcards, totes, etc.)' },
    { name: 'Categories', description: 'Public product categories for storefront navigation' },
    { name: 'Orders', description: 'Public order placement' },
    { name: 'Instagram', description: "Recent posts from the shop's Instagram account" },
    { name: 'Gallery', description: 'Event photos shown on the About page' },
    { name: 'Auth', description: 'Admin authentication' },
    { name: 'Admin Books', description: 'Book management (admin token required)' },
    { name: 'Admin Products', description: 'Product management (admin token required)' },
    {
      name: 'Admin Categories',
      description:
        'Category taxonomy. Any admin can list; create/update/delete require a super admin token.',
    },
    { name: 'Admins', description: 'Admin account management (super admin token required)' },
    {
      name: 'Admin Orders',
      description: 'Order management, status updates, and invoicing (admin token required)',
    },
    { name: 'Admin Gallery', description: 'About-page event photos (admin token required)' },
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
      PublicBook: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          title: { type: 'string', description: 'Localized to the requested lang' },
          description: { type: 'string', description: 'Localized to the requested lang' },
          author: { type: 'string' },
          price: { type: 'integer', minimum: 0 },
          genre: { type: 'string', enum: [...BOOK_GENRES] },
          language: { type: 'string', enum: [...BOOK_LANGUAGES] },
          coverImage: { $ref: '#/components/schemas/CoverImage' },
          isAvailable: { type: 'boolean' },
          isFeatured: { type: 'boolean' },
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
          genre: { type: 'string', enum: [...BOOK_GENRES] },
          language: { type: 'string', enum: [...BOOK_LANGUAGES] },
          coverImage: { $ref: '#/components/schemas/CoverImage' },
          isAvailable: { type: 'boolean' },
          isFeatured: { type: 'boolean' },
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
            description: 'Longer copy for the category detail page, localized to the requested lang',
          },
          coverImage: { $ref: '#/components/schemas/CoverImage' },
        },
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
          tagline: { type: 'string', description: 'JSON-encoded LocalizedText, optional' },
          description: { type: 'string', description: 'JSON-encoded LocalizedText, optional' },
          isActive: { type: 'string', enum: ['true', 'false'] },
          coverImage: {
            type: 'string',
            format: 'binary',
            description: 'JPG, PNG, or WEBP up to 2MB. Optional — falls back to a placeholder.',
          },
        },
        required: ['name', 'slug'],
      },
      PublicProduct: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          name: { type: 'string', description: 'Localized to the requested lang' },
          description: { type: 'string', description: 'Localized to the requested lang' },
          price: { type: 'integer', minimum: 0 },
          category: {
            type: 'object',
            properties: {
              _id: { type: 'string' },
              name: { type: 'string', description: 'Localized to the requested lang' },
              slug: { type: 'string' },
            },
          },
          coverImage: { $ref: '#/components/schemas/CoverImage' },
          isAvailable: { type: 'boolean' },
          isFeatured: { type: 'boolean' },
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
          category: {
            type: 'object',
            properties: {
              _id: { type: 'string' },
              name: { $ref: '#/components/schemas/LocalizedText' },
              slug: { type: 'string' },
              isActive: { type: 'boolean' },
            },
          },
          coverImage: { $ref: '#/components/schemas/CoverImage' },
          isAvailable: { type: 'boolean' },
          isFeatured: { type: 'boolean' },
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
          isAvailable: { type: 'string', enum: ['true', 'false'] },
          isFeatured: { type: 'string', enum: ['true', 'false'] },
          coverImage: {
            type: 'string',
            format: 'binary',
            description: 'JPG, PNG, or WEBP up to 2MB',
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
          genre: { type: 'string', enum: [...BOOK_GENRES] },
          language: { type: 'string', enum: [...BOOK_LANGUAGES] },
          isAvailable: { type: 'string', enum: ['true', 'false'] },
          isFeatured: { type: 'string', enum: ['true', 'false'] },
          coverImage: {
            type: 'string',
            format: 'binary',
            description: 'JPG, PNG, or WEBP up to 2MB',
          },
        },
        required: ['title', 'description', 'author', 'price', 'genre', 'language'],
      },
      OrderPayload: {
        type: 'object',
        properties: {
          book: {
            type: 'string',
            pattern: '^[a-fA-F\\d]{24}$',
            description: 'ObjectId of the book being ordered',
          },
          customerName: { type: 'string' },
          customerPhone: { type: 'string' },
          customerAltPhone: { type: 'string' },
          addressLine: { type: 'string' },
          locality: { type: 'string' },
          city: { type: 'string' },
          state: { type: 'string', enum: [...INDIAN_STATES] },
          pincode: { type: 'string', pattern: '^\\d{6}$' },
          note: { type: 'string' },
        },
        required: [
          'book',
          'customerName',
          'customerPhone',
          'addressLine',
          'locality',
          'city',
          'state',
          'pincode',
        ],
      },
      PublicOrder: {
        type: 'object',
        description: 'Returned after placing an order — the full order is only visible to admins.',
        properties: {
          _id: { type: 'string' },
          status: { type: 'string', enum: [...ORDER_STATUSES] },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      AdminOrder: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          book: {
            type: 'object',
            nullable: true,
            description: 'Null if the book has since been deleted',
            properties: {
              _id: { type: 'string' },
              title: { type: 'string' },
              coverImage: { $ref: '#/components/schemas/CoverImage' },
            },
          },
          bookTitle: { type: 'string' },
          bookAuthor: { type: 'string' },
          price: {
            type: 'integer',
            minimum: 0,
            description: 'Snapshot of the book price at order time',
          },
          deliveryCharge: {
            type: 'integer',
            minimum: 0,
            description: 'Set once, when the admin marks the order paid',
          },
          customerName: { type: 'string' },
          customerPhone: { type: 'string' },
          customerAltPhone: { type: 'string', nullable: true },
          addressLine: { type: 'string' },
          locality: { type: 'string' },
          city: { type: 'string' },
          state: { type: 'string', enum: [...INDIAN_STATES] },
          pincode: { type: 'string' },
          note: { type: 'string', nullable: true },
          status: { type: 'string', enum: [...ORDER_STATUSES] },
          invoiceNumber: { type: 'string', nullable: true },
          invoiceGeneratedAt: { type: 'string', format: 'date-time', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      OrderStatusUpdate: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: [...ORDER_STATUSES] },
          deliveryCharge: {
            type: 'integer',
            minimum: 0,
            description: 'Required when status is "paid"',
          },
        },
        required: ['status'],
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
            schema: { type: 'string', enum: [...BOOK_GENRES] },
          },
          {
            name: 'language',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: [...BOOK_LANGUAGES] },
          },
          {
            name: 'available',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['true', 'false'] },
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
            description: 'Case-insensitive title search (English and Urdu titles)',
          },
        ],
        responses: {
          200: {
            description: 'Matching books',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/PublicBook' } },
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
        parameters: [bookIdParam, langQueryParam],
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
        ],
        responses: {
          200: {
            description: 'Matching products',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/PublicProduct' } },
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
        parameters: [productIdParam, langQueryParam],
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
    '/orders': {
      post: {
        tags: ['Orders'],
        summary: 'Place an order for a book',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/OrderPayload' } },
          },
        },
        responses: {
          201: {
            description: 'Order placed',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/PublicOrder' } },
            },
          },
          400: errorResponse('Validation failed, or the referenced book does not exist'),
        },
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
        summary: 'List orders',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'search',
            in: 'query',
            required: false,
            schema: { type: 'string' },
            description: 'Matches against book title or customer phone number',
          },
          {
            name: 'status',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: [...ORDER_STATUSES] },
          },
          {
            name: 'sort',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['newest', 'oldest'], default: 'newest' },
          },
        ],
        responses: {
          200: {
            description: 'Orders matching the filters',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/AdminOrder' } },
              },
            },
          },
          401: errorResponse('Missing or invalid token'),
        },
      },
    },
    '/admin/orders/{id}/status': {
      patch: {
        tags: ['Admin Orders'],
        summary: "Update an order's status",
        description:
          'deliveryCharge is required when setting status to "paid" — it varies per order and is only known at that point.',
        security: [{ bearerAuth: [] }],
        parameters: [orderIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/OrderStatusUpdate' } },
          },
        },
        responses: {
          200: {
            description: 'Updated order',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/AdminOrder' } },
            },
          },
          400: errorResponse('Validation failed, or deliveryCharge missing while marking paid'),
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Order not found'),
        },
      },
    },
    '/admin/orders/{id}/invoice': {
      get: {
        tags: ['Admin Orders'],
        summary: 'Download the invoice PDF for a paid order',
        description:
          'Generates and persists an invoice number on first request; subsequent requests reuse it and re-render the same PDF.',
        security: [{ bearerAuth: [] }],
        parameters: [orderIdParam],
        responses: {
          200: {
            description: 'Invoice PDF',
            content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } },
          },
          400: errorResponse('Order is not marked paid yet'),
          401: errorResponse('Missing or invalid token'),
          404: errorResponse('Order not found'),
        },
      },
    },
  },
} as const;

export default openApiDocument;
