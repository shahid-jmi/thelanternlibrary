# Launch checklist

The things to switch on or tidy up on the day the shop opens. The rest of the launch
settings (Lambda concurrency, `VITE_COMING_SOON`, `VITE_ALLOW_INDEXING`, the sitemap) are
listed in [ENVIRONMENTS.md](ENVIRONMENTS.md).

## 1. Turn off noindex

Until launch, production can be kept out of search results with one setting in the
**`thelanternlibrary`** Cloudflare Pages project (Settings → Variables and Secrets,
Production):

| Setting | Value | Effect |
|---|---|---|
| `SITE_NOINDEX` | `true` | Every page answers with `X-Robots-Tag: noindex`. `robots.txt` and the sitemap are left open on purpose: a crawler blocked by `robots.txt` would never read the header. |

On launch day:

- [ ] Delete `SITE_NOINDEX` from the production Pages project (or set it to `false`)
- [ ] Redeploy production (Pages applies variable changes to the next deployment only)
- [ ] Check it is gone: `curl -sI https://www.thelanternlibraryy.com/ | grep -i x-robots-tag`
      prints nothing (private pages such as `/checkout` keep their own noindex; that's intended)
- [ ] `robots.txt` still says `Allow: /` and lists the sitemap
- [ ] Sitemap submitted in Google Search Console (see ENVIRONMENTS.md)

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

The site shows `hello@lanternlibrary.com` until a real address is saved, but the shop's
domain is `thelanternlibraryy.com`. Every place that shows the address reads one setting:
Admin → Settings → Store → **Contact email** (the footer, the contact page, every policy
page and the PDF receipts). The built-in default is in
`backend/src/common/constants/contact.ts` (and, kept equal by a test, in
`frontend/src/app/lib/site.ts`).

- [ ] Confirm which address customers should write to, and that its inbox is read
- [ ] Save it in Admin → Settings → Contact email, on production (and dev)
- [ ] Check the footer, the contact page, one policy page and a receipt show it
- [ ] Optionally change the default in both files above to match
- [ ] Check emails are sent from an address on a domain you own (`SMTP_FROM`; today's
      default is `no-reply@lanternlibrary.com`)

