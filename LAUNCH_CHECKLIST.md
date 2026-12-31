# Launch checklist

Everything still to do before and on the day the shop opens, in one place. Where each
setting lives is in [ENVIRONMENTS.md](ENVIRONMENTS.md); restoring and rolling back are in
[RESTORE.md](RESTORE.md) and [ROLLBACK.md](ROLLBACK.md).

## 0. Before launch

- [x] Live Razorpay keys and webhook on production, tested with a real payment (each
      environment has its own webhook, see ENVIRONMENTS.md). Done 31 December 2026
- [ ] Store details in Admin → Settings on production (the contact email is section 4)
- [ ] **Database backups.** Production stays on the free Atlas plan, which keeps no backups,
      so the shop keeps its own:
  - [ ] A regular `mongodump` of the production database (RESTORE.md has the command),
        stored somewhere private outside Atlas, with old copies deleted on a schedule
  - [ ] One restore drill done from such a backup, following RESTORE.md
- [x] Lambda concurrency quota raised in the production account (Service Quotas → AWS Lambda
      → "Concurrent executions", `L-B99A9384`, `ap-south-1`) from 10 to 1,000. Done: the account
      limit was 1,000 on 26 December 2026
- [ ] `PROD_API_RESERVED_CONCURRENCY=100` added as a GitHub variable and the backend
      redeployed, to cap the bill if a flood hits the API
- [ ] Optional: `PROD_ALARM_EMAIL` added as a GitHub variable (where the AWS alarms send their email),
      and the subscription email from AWS confirmed

## 1. Open the site to visitors and search engines

Until launch, two things keep production out of search results, and a third hides the shop:

| Setting (production Pages project `thelanternlibrary`) | Until launch | Effect |
|---|---|---|
| `VITE_ALLOW_INDEXING` | not set | `robots.txt` blocks all crawling and every page carries `noindex` |
| `SITE_NOINDEX` | `true` | Every page also answers with an `X-Robots-Tag: noindex` header |
| `VITE_COMING_SOON` | `true` | Visitors see the holding page (the admin still works) |

Link previews (WhatsApp, Facebook) work either way.

On launch day, in the **`thelanternlibrary`** Cloudflare Pages project (Settings → Variables
and Secrets, Production; never in `lantern-web-dev`):

- [ ] Remove `VITE_COMING_SOON`
- [ ] Add `VITE_ALLOW_INDEXING=true`
- [ ] Delete `SITE_NOINDEX` (or set it to `false`)
- [ ] Redeploy production (Pages applies variable changes to the next deployment only)
- [ ] Check the header is gone: `curl -sI https://www.thelanternlibraryy.com/ | grep -i x-robots-tag`
      prints nothing (private pages such as `/checkout` keep their own noindex; that's intended)
- [ ] `robots.txt` now says `Allow: /` and lists the sitemap
- [ ] `https://www.thelanternlibraryy.com/sitemap.xml` submitted in Google Search Console

## 2. Replace the Pexels photos

The homepage's "feeling" band (`frontend/src/app/pages/home/FeelingSection.tsx`) falls back
to four stock photos from Pexels while the gallery has fewer than four photos of its own:

1. Ornate lantern with a warm glow: `pexels-photo-32824756`
2. Reading nook with an armchair and bookshelf: `pexels-photo-30710413`
3. Quiet library aisle: `pexels-photo-35615925`
4. Still life with tea and books: `pexels-photo-34012546`

- [ ] Add at least four photos of the shop in Admin → Gallery (they replace the stock ones
      straight away)
- [ ] Remove the Pexels URLs from `STOCK_PHOTOS` in `FeelingSection.tsx`, so they can never
      come back if a gallery photo is deleted (replace them with the shop's own photos)
- [ ] Remove `https://images.pexels.com` from `IMAGE_HOSTS` in
      `frontend/src/app/lib/securityHeaders.ts`, then update `frontend/public/_headers` to
      match (`securityHeaders.test.ts` fails until the two agree)

## 3. Enforce the Content-Security-Policy

Today the full policy is sent as `Content-Security-Policy-Report-Only`: browsers only report
(in the console) what it would block. Only framing and HSTS are enforced.

- [ ] On the dev site, with the browser console open, go through: Google sign-in, Facebook
      sign-in, a Razorpay test payment, the homepage (Instagram feed), a product page, the
      admin image uploads. Note every "Content-Security-Policy" report.
- [ ] Add any host that is genuinely needed to `securityHeaders.ts` (never `*` or
      `'unsafe-eval'`)
- [ ] In `securityHeaders.ts`, send the policy as `Content-Security-Policy` instead of
      `Content-Security-Policy-Report-Only`, keeping `frame-ancestors 'none'` in it
- [ ] Update `frontend/public/_headers` to match (the test says what differs)
- [ ] Deploy to dev and repeat the walk-through: nothing broken, no reports
- [ ] Deploy to production and do one real order end to end

## 4. Confirm the contact email

Customers write to `contact@thelanternlibraryy.com`, which Cloudflare Email Routing
forwards to the shop Gmail. It is also the built-in default until another address is
saved. Every place that shows the address reads one setting: Admin → Settings → Store →
**Contact email** (the footer, the contact page, every policy page and the PDF receipts).
The default is in `backend/src/common/constants/contact.ts` (and, kept equal by a test,
in `frontend/src/app/lib/site.ts`).

- [ ] Save `contact@thelanternlibraryy.com` in Admin → Settings → Contact email, on production (and dev)
- [ ] Send a test email to it from another account and check it reaches the shop Gmail
- [ ] Check the footer, the contact page, one policy page and a receipt show it
- [x] Emails are sent from an address on a domain you own: prod `SMTP_FROM` is
      `no-reply@thelanternlibraryy.com` (SES), dev `no-reply@mail.thelanternlibraryy.com` (Resend)

