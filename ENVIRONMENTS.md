# Environments

The same code runs in three places. Only the settings, the database and the image
storage differ.

| | Local | Dev | Production |
| --- | --- | --- | --- |
| Git branch | any | `develop` | `main` |
| Website | `localhost:5173` | https://dev.thelanternlibraryy.com | https://www.thelanternlibraryy.com |
| Frontend host | Vite dev server | Cloudflare Pages, project `lantern-web-dev` | Cloudflare Pages, project `thelanternlibrary` |
| Backend host | `localhost:8000` | AWS Lambda, Sydney (`lantern-api-dev`) | AWS Lambda, Mumbai (`lantern-api-prod`), client's AWS account |
| Database | your `backend/.env` | MongoDB Atlas, dev cluster | MongoDB Atlas, `lantern-prod` cluster (Mumbai) |
| Images (Cloudflare R2) | your `backend/.env` | dev bucket | `lantern-images-prod`, at images.thelanternlibraryy.com |
| Razorpay | test keys | test keys (`rzp_test_…`) | live keys (`rzp_live_…`) |

The bare domain (`thelanternlibraryy.com`) redirects to `www`.

## How a change goes live

1. Work on `feature`, then merge it into `develop`. The dev site updates.
2. Check it on the dev site.
3. Merge `develop` into `main`. Production updates.

Cloudflare Pages builds the frontend after each push. GitHub Actions tests and deploys the
backend when a push touches `backend/`.

## Where settings live

| Settings | Where to change them | Then |
| --- | --- | --- |
| Frontend (`VITE_*`) | Cloudflare Pages → `lantern-web-dev` (dev) or `thelanternlibrary` (production) → Settings → Variables | Redeploy |
| Backend, dev | GitHub → Settings → Secrets and variables → Actions, entries starting `DEV_` | Run **Backend deploy** on `develop` |
| Backend, production | The same page, entries starting `PROD_` | Run **Backend deploy** on `main` |
| Local | `frontend/.env.local` and `backend/.env` (never committed) | Restart the server |

Don't edit Lambda's environment variables in the AWS console: the next deploy replaces them.
The full lists are in [`frontend/.env.example`](frontend/.env.example) and
[`backend/.env.example`](backend/.env.example).

## Rules that keep production safe

- Dev and production never share a database, an image bucket or a `JWT_SECRET`.
- `CORS_ORIGIN` lists exactly the websites that may call that backend. Production's should
  hold only the production site.
- `FRONTEND_URL` is the website that backend serves; links in emails use it.
- Live Razorpay keys go only on production. Each environment has its own webhook at
  `<API>/api/v1/payments/razorpay/webhook` (events `payment.captured`, `payment.failed`,
  `order.paid`, `refund.processed`), with its secret in `RAZORPAY_WEBHOOK_SECRET`.

## Launch checklist

- [ ] Live Razorpay keys and webhook on production, tested with a real payment
- [ ] Store details, including a working contact email, in Admin → Settings
- [ ] Database backups set up
- [ ] Lambda concurrency quota raised in the production account: Service Quotas → AWS Lambda →
      "Concurrent executions" (`L-B99A9384`) in `ap-south-1`, to 1,000. It starts at 10, which
      turns shoppers away under load
- [ ] Then `PROD_API_RESERVED_CONCURRENCY=100` added as a GitHub variable and the backend redeployed,
      to cap the bill if a flood hits the API
- [ ] `VITE_COMING_SOON` removed from the `thelanternlibrary` project in Cloudflare Pages
- [ ] `VITE_ALLOW_INDEXING=true` added there, never in `lantern-web-dev`
- [ ] Production redeployed
- [ ] `https://www.thelanternlibraryy.com/sitemap.xml` submitted in Google Search Console

Until `VITE_ALLOW_INDEXING` is on, `robots.txt` blocks all crawling and pages carry `noindex`.
Link previews (WhatsApp, Facebook) work either way.
