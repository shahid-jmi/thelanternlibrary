# The Lantern Library

A full-stack, multilingual (English / Urdu with RTL) bookstore catalogue. Customers browse a curated catalogue, add to a cart and pay online (Razorpay) or by cash on delivery; admins manage inventory and admin accounts through a protected dashboard.

## Repository layout

```
backend/    Express + TypeScript REST API (MongoDB, Cloudflare R2, JWT auth)
frontend/   React + TypeScript SPA (Vite, Tailwind CSS v4, React Query, i18next)
```

Each package has its own README with full details:

- [backend/README.md](backend/README.md) — API reference, architecture, scripts
- [frontend/README.md](frontend/README.md) — app structure, conventions

## Tech stack

| Layer      | Technology |
| ---------- | ---------- |
| Frontend   | React 18, Vite, TypeScript, Tailwind CSS v4, TanStack React Query, react-router 7, react-i18next |
| Backend    | Node.js 20+, Express 4, TypeScript, Mongoose 8, zod, pino, helmet |
| Database   | MongoDB |
| Storage    | Cloudflare R2 (book cover images, processed with sharp) |
| Auth       | JWT bearer tokens with token-version revocation, role-based access (admin / super_admin) |
| API docs   | OpenAPI 3 — served at `/api/v1/docs` (Swagger UI) |
| Tests      | Vitest (+ Supertest and mongodb-memory-server on the backend, Testing Library on the frontend) |
| Quality    | ESLint (flat config, typescript-eslint), Prettier |

## Quick start

Prerequisites: Node.js >= 20, a local or remote MongoDB.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env   # then fill in the values (see backend/README.md)
npm run seed           # optional: sample books
npm run create-super-admin
npm run dev            # http://localhost:8000, docs at /api/v1/docs
```

### 2. Frontend

```bash
cd frontend
npm install
# .env.local: VITE_API_URL=http://localhost:8000/api/v1, VITE_WHATSAPP_NUMBER=...
npm run dev            # http://localhost:5173
```

## Common commands

Run these inside `backend/` or `frontend/`:

| Command             | Purpose |
| ------------------- | ------- |
| `npm run dev`       | Start the dev server (hot reload) |
| `npm run build`     | Production build |
| `npm test`          | Run the test suite |
| `npm run lint`      | ESLint |
| `npm run typecheck` | TypeScript type check |
| `npm run format`    | Prettier write |

## Deployment notes

- **Backend**: deploy `backend/` to any Node.js host. `npm run build` then `npm start`. All required env vars must be set — the server fails fast with a clear message if any are missing. `CORS_ORIGIN` is **mandatory in production** (comma-separated allowlist). Set `SENTRY_DSN` to enable error tracking. Set `FRONTEND_URL` + `SMTP_*` to send real "forgot password" emails (optional — without them, reset links are just logged); see [backend/README.md#password-management](backend/README.md#password-management).
- **Frontend**: deploy `frontend/dist` to any static host. Set `VITE_API_URL` to the live API base (including `/api/v1`) and `VITE_WHATSAPP_NUMBER` at build time.
- **Multiple environments** (dev / staging / production): see [ENVIRONMENTS.md](ENVIRONMENTS.md) for a full walkthrough of setting up a second Render service + Vercel preview environment alongside the existing production deployment.

## Trying payments on the dev site

The dev site, **https://dev.thelanternlibraryy.com**, runs Razorpay in **test mode**. Everything works like the real shop, but **no real money moves**. The red "Test Mode" ribbon in the corner shows this. These test details only work on the dev site; on the live shop they are refused.

### A quick walk-through

1. Add a book or keepsake to the cart and go to checkout.
2. Fill in a delivery address in India and choose **Pay online**.
3. In the Razorpay window, pick **Cards** or **Netbanking** and use the details below.
4. On Razorpay's demo bank page, click **Success** (or **Failure** to see a failed payment).
5. The order confirmation appears, and the order shows as **Paid** in Admin → Orders, where you can also download the receipt.

### Test cards: successful payment

| Card | Number |
| --- | --- |
| Visa (debit) | `4100 2800 0000 1007` |
| Mastercard (credit) | `5555 5100 0008 1006` |
| RuPay (credit) | `6527 6589 0000 1005` |

- **Expiry:** any future date, for example `12/30`
- **CVV:** any 3 digits, for example `123`
- **OTP:** any number with 4 to 10 digits, for example `1234`
- Razorpay may offer to save the card with a phone OTP; choose **Skip OTP**.

### Test cards: failed payment

Use one of these and click **Failure** on the demo bank page to see how a failed payment looks.

| What happens | Visa | Mastercard |
| --- | --- | --- |
| Card declined | `4100 2800 0006 0003` | `5305 6200 0003 0003` |
| Not enough money | `4100 2800 0008 0001` | `5305 6200 0005 0001` |
| Payment cancelled | `4100 2800 0007 0002` | `5305 6200 0004 0002` |

After a failed payment the order stays unpaid. The items are held for 30 minutes so the customer can try again, then go back on sale.

### Other payment methods

| Method | How to test |
| --- | --- |
| **Netbanking** | Pick any bank. The demo bank page has **Success** and **Failure** buttons. |
| **UPI** | On a computer Razorpay shows a QR code, which can't be paid in test mode. If a "UPI ID" box appears, enter `success@razorpay` (or `failure@razorpay`). On a phone, customers see their UPI apps (Google Pay, PhonePe, Paytm…). Real UPI is tried once the shop goes live. |
| **Wallets, EMI, Pay Later** | Shown by Razorpay in test mode; the methods offered on the live shop depend on what Razorpay activates. |
| **Cash on delivery** | Only when switched on in Admin → Settings (off by default). |
| **Gift cards** | Buy one at `/gift-cards` with a test card (when "sell online" is on in Admin → Settings → Gift cards), then enter its code at checkout. |

### Refunds

In Admin → Orders, cancel the paid order, then click **Mark Refunded** and choose **Refund through Razorpay**. You can refund the full amount or part of it. The order then shows as **Refunded**. On the live shop the money reaches the customer's card, UPI or bank in about 5–7 business days.

The full list of Razorpay's test details is on their [test card page](https://razorpay.com/docs/payments/payments/test-card-details/).



ToDo:
-> instagram link for latest posts
-> forgot passoword and email sending make it work
-> Users Login (Think and proceed)
-> Environment setup(dev stg )
-> Update all links social media , phone numbers etc
-> Good testing overall of the product
-> Domain name purchase
-> Deploy properly and check
