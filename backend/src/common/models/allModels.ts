// Side-effect imports of every mongoose model, so whichever process loads this
// file registers them all. The jobs Lambda (src/jobs.ts) needs this: it is the
// one that creates collections and indexes (see ConnectDatabaseOptions in
// config/db.ts), and mongoose only does so for models it has loaded.
// allModels.test.ts fails when a model file is missing from this list.
import './counter.js';
import '../../common/alerts/alert.model.js';
import '../../common/idempotency/checkoutAttempt.model.js';
import '../../common/oneTimeCodes/oneTimeCode.model.js';
import '../../common/rateLimit/rateLimitHit.model.js';
import '../../common/services/imageDeletion.model.js';
import '../../common/sessions/revokedSession.model.js';
import '../../modules/activity/activity.model.js';
import '../../modules/admin-auth/admin.model.js';
import '../../modules/book-options/bookOption.model.js';
import '../../modules/books/book.model.js';
import '../../modules/categories/category.model.js';
import '../../modules/coupons/coupon.model.js';
import '../../modules/currency/exchangeRates.model.js';
import '../../modules/customers/customer.model.js';
import '../../modules/gallery/gallery.model.js';
import '../../modules/gatherings/gathering.model.js';
import '../../modules/gatherings/registration.model.js';
import '../../modules/gift-cards/giftCard.model.js';
import '../../modules/gift-cards/giftCardPurchase.model.js';
import '../../modules/inventory/stockMovement.model.js';
import '../../modules/newsletter/newsletter.model.js';
import '../../modules/orders/order.model.js';
import '../../modules/products/product.model.js';
import '../../modules/reviews/review.model.js';
import '../../modules/settings/settings.model.js';
import '../../modules/stock-alerts/stockAlert.model.js';
import '../../modules/testimonials/testimonial.model.js';
