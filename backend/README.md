# The Lantern Library — Backend

Express + TypeScript REST API for the bookstore catalogue and admin panel.

- **Runtime**: Node.js 20+, ESM
- **Framework**: Express 4 with a layered module structure
- **Database**: MongoDB via Mongoose 8
- **Storage**: Cloudflare R2 for cover images (resized to WebP with sharp)
- **Validation**: zod for both environment config and request payloads
- **Auth**: JWT bearer tokens (24h expiry) with a `tokenVersion` claim so deactivating an admin (or force-resetting their password) revokes their outstanding tokens. Self-service change/forgot/reset password flows, plus super-admin-forced password resets — see [Password management](#password-management) below.
- **Email**: nodemailer for password-reset links. Optional — if SMTP isn't configured, reset links are logged instead of emailed (fine for dev, must be set in production)
- **Observability**: pino structured logging (pretty-printed in dev), optional Sentry error tracking
- **Security**: helmet, fail-closed CORS allowlist, login rate limiting (5 failed attempts / 15 min)
- **Docs**: OpenAPI 3 served at `/api/v1/docs` (Swagger UI) and `/api/v1/docs.json`

## Getting started

```bash
npm install
cp .env.example .env    # fill in values — see comments in the file
npm run seed            # optional sample data
npm run create-super-admin
npm run dev             # tsx watch, http://localhost:8000
```

The server validates its environment at boot and exits with a descriptive error if anything required is missing. In production `CORS_ORIGIN` must be set explicitly; in development it defaults to `http://localhost:5173`.

## Scripts

| Script | Purpose |
| ------ | ------- |
| `npm run dev` | Dev server with reload (`tsx watch`) |
| `npm run build` | Compile to `dist/` with `tsc` |
| `npm start` | Run the compiled server (`dist/server.js`) |
| `npm test` | Vitest — unit + API integration tests (in-memory MongoDB) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` / `format` | ESLint / Prettier |
| `npm run seed` | Replace all books with sample data |
| `npm run create-super-admin` | Interactive prompt to create the first super admin |
| `npm run migrate-auth-fields` | **Run once against your real database** before/after deploying the password-management feature — backfills `mustChangePassword`, `passwordChangedAt`, etc. onto admin accounts created before it existed. Safe to re-run. |

| `npm run backfill-slugs` | **Run once per database** after deploying readable URLs — gives existing books and products a slug from their English title (`-- --dry-run` to preview). New items get one automatically; old `/book/<id>` links keep working either way. Safe to re-run. |

The remaining `migrate-*` / `remove-*` scripts are historical one-time data migrations, kept for reference.

## API

All routes are mounted under **`/api/v1`**. Interactive documentation lives at **`/api/v1/docs`**.

| Method | Path | Auth | Description |
| ------ | ---- | ---- | ----------- |
| GET | `/books` | — | One page of books: `{ books, total, page, pageSize }` (filters: `lang`, `genre`, `language`, `available`, `featured`, `search` over title and author; `sort` = `newest` / `price_asc` / `price_desc` / `title`; `page`, `pageSize` ≤ 60) |
| GET | `/books/:id` | — | Single book by slug (`the-alchemist`), old slug, or id; localized via `lang` |
| GET | `/seo/sitemap` | — | Slugs of every indexable page (the storefront serves `/sitemap.xml` from it) |
| GET | `/books/:id/related`, `/products/:id/related` | — | Up to 8 suggestions (same author then genre; same category) |
| POST | `/orders/quote` | — | Price a cart; optional `couponCode` returns `discount`, `coupon`, `couponError` |
| POST | `/stock-alerts` | — | "Email me when it's back" for a sold-out item (`{ itemType, itemId, email }`) |
| GET | `/reviews` | — | Visible reviews of an item with average and star counts |
| GET / PUT | `/customer/reviews/mine`, `/customer/reviews` | customer | Own review status / write or replace (needs a delivered order with the item) |
| GET / POST / PUT / DELETE | `/admin/coupons` | admin | Discount codes |
| GET / PATCH / DELETE | `/admin/reviews` | admin | List, approve, hide/show, delete reviews (approval is optional, in Settings) |
| GET | `/catalog/items?items=book:<id>,product:<id>` | — | Current details for up to 12 items (recently viewed) |
| POST | `/newsletter/subscribe`, `/newsletter/unsubscribe` | — | Join or leave the newsletter (welcome email has the unsubscribe link) |
| GET / PUT | `/customer/newsletter` | customer | The customer's own subscription |
| GET / DELETE | `/admin/newsletter`, `/admin/newsletter/export.csv` | admin | Subscriber list, CSV export for a mailing tool, remove |
| GET | `/orders/:id/payment` | customer or `?token` | Fresh Razorpay checkout session for an order awaiting payment |
| POST | `/orders/:id/payment/confirm` | customer or `?token` | Confirm a payment with Razorpay's signed response (signature checked) |
| POST | `/payments/razorpay/webhook` | Razorpay signature | Marks orders paid, records failed attempts and refunds |
| GET / POST | `/orders/:id`, `/orders/:id/cancel`, `/orders/:id/return`, `/orders/:id/receipt` | `?token` | A guest's order by its private link: view, cancel, ask to return, receipt |
| GET / POST / PATCH | `/admin/gift-cards`, `/admin/gift-cards/:id`, `/admin/gift-cards/:id/resend` | admin | Issue gift cards (₹100–₹50,000), switch on/off, resend the email |
| GET | `/admin/reports/sales`, `/admin/reports/orders.csv`, `/admin/reports/stock.csv` | admin | Sales report (paid orders, India time), order and stock CSV exports |
| POST | `/admin/books/import?dryRun=true` | admin | Add books from a CSV (`text/csv`, ≤ 500 rows, duplicates skipped) |
| GET | `/admin/activity` | admin | Who changed what (every admin change is recorded; kept a year) |
| GET | `/products` | — | One page of products: `{ products, total, page, pageSize }` (filters: `category`, `available`, `featured`, `search`; `sort`; `page`, `pageSize` ≤ 60) |
| POST | `/customer/orders/:id/cancel` | customer | Cancel own order while awaiting payment or placed (stock and coupon given back; paid orders flagged for refund) |
| POST | `/customer/orders/:id/return` | customer | Ask to return a delivered order, once, within 7 days |
| POST | `/admin/orders/:id/return` | admin | Approve or decline a return request (customer is emailed) |
| POST | `/admin/auth/login` | — | Login, returns `{ token, mustChangePassword, admin: {id, email, role} }` (rate limited) |
| POST | `/admin/auth/change-password` | admin | Change your own password (`{ currentPassword, newPassword }`) |
| POST | `/admin/auth/forgot-password` | — | Request a reset link by email; always returns the same generic response (rate limited) |
| POST | `/admin/auth/reset-password` | — | Complete a reset with the emailed token (`{ token, newPassword }`) |
| GET | `/admin/books` | admin | All books with full localized fields |
| POST | `/admin/books` | admin | Create book (`multipart/form-data`, optional `coverImage`) |
| PUT | `/admin/books/:id` | admin | Update book (replaces cover if a new image is sent) |
| DELETE | `/admin/books/:id` | admin | Delete book and its stored cover |
| PATCH | `/admin/books/:id/availability` | admin | Toggle availability |
| GET / POST | `/admin/admins` | super_admin | List / create admin accounts (created admins get `mustChangePassword: true`) |
| DELETE | `/admin/admins/:id` | super_admin | Delete an admin (not yourself) |
| PATCH | `/admin/admins/:id/deactivate` | super_admin | Deactivate + revoke tokens (not yourself) |
| PATCH | `/admin/admins/:id/reactivate` | super_admin | Reactivate |
| PATCH | `/admin/admins/:id/role` | super_admin | Change role (not your own) |
| PATCH | `/admin/admins/:id/force-password-reset` | super_admin | Force-generate a temporary password for another admin (not yourself); returned once in the response, revokes their existing sessions |

**Online payments** (Razorpay) switch on when `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set; until then paying first is unavailable at checkout (only cash on delivery, or an order a gift card fully covers, can be placed). Online orders hold stock for 30 minutes; before expiring one the job asks Razorpay whether it was paid. Marking an online-paid order refunded sends the refund through Razorpay (full or a chosen amount).

**Background jobs** run inside the API process (no separate worker): unpaid online orders expire every 2 minutes, and abandoned-cart reminder emails are checked every 30 minutes (only when switched on in admin Settings → Cart reminders). On a sleeping free-tier instance they run only while it's awake.

Error responses share one shape: `{ "message": string, "details"?: [{ "path": string, "msg": string }] }`.

### Password management

Four flows, all under `/admin/auth` (login/forgot/reset are public; change-password and force-reset require a token):

1. **Change password** (self-service, logged in) — `POST /admin/auth/change-password` verifies the current password, enforces the policy (min 8 characters), and rejects a new password identical to the old one.
2. **Forgot / reset password** (self-service, logged out):
   - `POST /admin/auth/forgot-password` with `{ email }` — looks up the account, and **regardless of whether it exists**, returns the same generic `200` message. If it does exist, a cryptographically random token (`crypto.randomBytes(32)`) is generated, only its SHA-256 hash is stored (`passwordResetTokenHash` + `passwordResetExpiresAt`, 30-minute TTL), and an email is sent (or logged — see below) containing `${FRONTEND_URL}/reset-password?token=<raw token>`.
   - `POST /admin/auth/reset-password` with `{ token, newPassword }` — hashes the incoming token, looks it up, checks it hasn't expired, and if valid sets the new password and clears the reset token (single-use).
3. **Force change on creation** — when a super admin creates an admin, that account is flagged `mustChangePassword: true`. The frontend reads this from the login response and redirects to the change-password page before letting the admin do anything else.
4. **Super admin force reset** — `PATCH /admin/admins/:id/force-password-reset` generates a new temporary password server-side, hashes it, stores it, sets `mustChangePassword: true`, revokes the admin's existing sessions, and returns the plaintext temporary password **once** in the response (never stored, never retrievable again).

**Email delivery**: `mail.service.ts` uses nodemailer. If `SMTP_HOST`/`SMTP_PORT` aren't set (see `.env.example`), it doesn't fail — it logs the reset link via pino instead of sending an email, which is what happens by default in dev/test. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, and `FRONTEND_URL` to actually deliver reset emails in production (Gmail SMTP with an app password is the fastest way to get this working; a transactional provider like Resend/Brevo/SendGrid is better for deliverability at scale).

## Architecture

```text
src/
  server.ts             boot: Sentry instrumentation → DB connect → listen, graceful shutdown
  app.ts                createApp(): middleware + /api/v1 router + docs + error handling
  instrument.ts         Sentry init (no-op without SENTRY_DSN)
  config/               env (zod-validated), db, cors, r2 client
  docs/openapi.ts       hand-written OpenAPI 3 document
  common/
    errors/             AppError hierarchy (Validation/Unauthorized/Forbidden/NotFound)
    middleware/         authenticateAdmin, requireSuperAdmin, validate (zod),
                        uploadCoverImage (multer), parseJsonFormFields,
                        httpLogger (pino-http), errorHandler, notFound
    validation/         shared zod helpers (objectId, booleanFromString)
  modules/
    books/              routes → controller → service → repository → model
                        + validators (zod), mapper (DTOs), cover-image.service (R2 + sharp)
    admin-auth/         login flow, Admin model + repository
    admins/             admin account management (super admin only)
  scripts/              seed, createSuperAdmin, historical migrations
  test/                 vitest setup, in-memory Mongo helpers, API integration tests
```

Conventions:

- **Layering**: controllers only translate HTTP ↔ service calls; services hold business logic; repositories are the only layer touching Mongoose.
- **Validation**: every route validates `params` / `query` / `body` with zod schemas via the `validate` middleware. Types are inferred from the schemas (`z.infer`) and shared with services.
- **Errors**: throw `AppError` subclasses anywhere; the central `errorHandler` renders them. Unknown errors log with a stack and return a generic 500 (and go to Sentry when enabled).

## Testing

```bash
npm test
```

Integration tests spin up `mongodb-memory-server` (first run downloads a MongoDB binary) and drive the real Express app with Supertest — no mocks between the route and the database. See `src/test/`.

## Running on AWS Lambda

The same code runs on Render (`src/server.ts`) and on AWS Lambda (`src/lambda.ts`
for the API, `src/jobs.ts` for scheduled jobs and password resets), described in
`template.yaml` (AWS SAM, HTTP API, Node 24, arm64). There are separate `dev` and
`prod` stacks; each stage's region is set in `samconfig.toml`.

```bash
cp .lambda-params.example.yaml .lambda-params.dev.yaml   # fill in; gitignored, holds secrets
npm run smoke:lambda                                      # bundle smoke test, local, no AWS
scripts/deploy-lambda.sh dev                              # validate, build, deploy (asks first)
```

- Secrets are NoEcho stack parameters read from the parameters file (`file://`), never
  passed on the command line or committed.
- CORS is handled only by Express; the HTTP API has no CORS configuration.
- On Lambda, `req.ip` is API Gateway's `sourceIp`; no forwarded header is trusted. Keep
  Cloudflare's proxy **off** (DNS only) for the API's custom domain, or many customers
  share one IP and hit the rate limits together.
- Uploads, emails and the admin activity log finish before the handler returns.
- Stages live in different AWS accounts: dev in the default profile (Sydney), prod in
  the client's account (`AWS_PROFILE=lantern-prod scripts/deploy-lambda.sh prod --confirm-prod`, Mumbai).

**Automatic deploys** (`.github/workflows/backend-deploy.yml`): a push or merge that
touches `backend/` deploys `develop` to dev and `main` to prod, after the type check,
lint and tests pass. The Actions tab has each run's log and a **Run workflow** button.
GitHub signs in to AWS with a short-lived token; no AWS keys are stored. One-time setup:

1. In each AWS account, create the role GitHub may use (only from its own branch):
   ```bash
   aws cloudformation deploy --template-file ci/github-deploy-role.yaml --stack-name lantern-github-deploy \
     --capabilities CAPABILITY_NAMED_IAM --region ap-southeast-2 \
     --parameter-overrides Branch=develop StackName=lantern-api-dev
   AWS_PROFILE=lantern-prod aws cloudformation deploy --template-file ci/github-deploy-role.yaml --stack-name lantern-github-deploy \
     --capabilities CAPABILITY_NAMED_IAM --region ap-south-1 \
     --parameter-overrides Branch=main StackName=lantern-api-prod
   ```
   Each stack's `RoleArn` output is the role to use.
2. In GitHub (Settings → Secrets and variables → Actions), add **variables**
   `DEV_AWS_ROLE_ARN` and `PROD_AWS_ROLE_ARN` (the role ARNs).
3. Put the settings in GitHub, one entry per setting, named like the backend's environment
   variables with a stage prefix (`DEV_MONGO_URI`, `PROD_MONGO_URI`, ...; full list in
   `ci/settings.mjs`). Passwords and keys are **secrets** (write-only); the rest are
   **variables**, which you can read and edit. To copy a local parameters file over
   (needs the GitHub CLI: `brew install gh`, then `gh auth login`):
   ```bash
   node ci/push-github-settings.mjs dev
   node ci/push-github-settings.mjs prod
   ```
   After that GitHub is the only copy you need; the local files can be deleted.

**Changing a setting:** edit it in Settings → Secrets and variables → Actions, then
Actions → **Backend deploy** → **Run workflow** on `develop` (dev) or `main` (prod). An
unset entry deploys as empty (that feature off); a missing required one (database, JWT,
R2) stops the deploy. Don't edit Lambda's environment variables in the AWS console: the
next deploy replaces them.

**Custom domain** (e.g. `api.thelanternlibraryy.com`), once per stage:

1. Request a certificate in the stack's account and region, then add the validation
   CNAME it lists to Cloudflare (DNS only) and wait for `ISSUED`:
   `aws acm request-certificate --domain-name api.thelanternlibraryy.com --validation-method DNS --region ap-south-1`
   `aws acm describe-certificate --certificate-arn <arn> --region ap-south-1`
2. Set `ApiDomainName` and `ApiCertificateArn` in the parameters file and deploy.
3. Point the domain's CNAME at the `CustomDomainTarget` output, **DNS only**. Until
   then the domain keeps serving whatever it pointed at before (e.g. Render).

### Behaviour changes that reach Render

These came with the Lambda work and apply on Render too:

- **Photo uploads are capped at 4 MB per save, all photos together** (it was 2 MB per
  photo, up to 5 photos, so about 10 MB). Lambda can't take more. Over the cap the API
  answers 413, and the admin checks first and shows the same message: save with fewer
  photos, then edit the item to add the rest. The form keeps everything already typed.
- **Rate limits for sign-in, password reset and order creation are kept in MongoDB**
  (collection `ratelimithits`, cleaned up automatically by a TTL index), so they hold
  across instances. If MongoDB can't be reached they let requests through.
- **Empty environment variables count as unset.**
- **Order expiry and cart reminders** still run on timers in the process; set
  `IN_PROCESS_JOBS=false` to switch them off. Running them in two places at once is safe:
  each record is claimed atomically.
- **Forgot-password endpoints** now await the hand-off; on Render (no
  `JOBS_FUNCTION_NAME`) that's still a background task, so they answer as fast as before.
- **Swagger UI** stays on unless `API_DOCS=false` (the prod Lambda stack turns it off).
