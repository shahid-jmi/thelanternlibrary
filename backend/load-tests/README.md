# Load and stress tests (k6)

Scripts that throw traffic at the **dev** API to see how it holds up. They refuse
to run against production (the Mumbai stack or `thelanternlibraryy.com`): a
stress test there costs the client money and slows real shoppers.

## Setup

```bash
brew install k6
```

Every run needs the dev API address (the `execute-api` URL from the dev stack's
outputs, or the dev custom domain). Set it once per terminal:

```bash
export BASE_URL=https://<id>.execute-api.ap-southeast-2.amazonaws.com
```

Run the commands below from `backend/`.

## The tests

| Command               | What it does                                                                | Time    |
| --------------------- | --------------------------------------------------------------------------- | ------- |
| `npm run load:smoke`  | 2 shoppers for 1 minute. Checks every call works. **Run first.**            | 1 min   |
| `npm run load:load`   | Ramps to 50 shoppers (`VUS=` to change), holds 5 min. An ordinary busy day. | 8 min   |
| `npm run load:stress` | Climbs 50 → 100 → 200 → 300 shoppers. Finds where it breaks.                | 22 min  |
| `npm run load:spike`  | 5 shoppers, then 300 in 10 seconds (`SPIKE_VUS=`), then back. A viral post. | 6 min   |
| `npm run load:soak`   | 30 shoppers for 30 min (`VUS=`, `DURATION=`). Finds slow leaks.             | 30 min  |
| `npm run load:edge`   | ~25 malformed, oversized and hostile requests. Each must get a clean 4xx.   | seconds |
| `npm run load:limits` | Hammers order creation and customer sign-in until they return 429.          | seconds |

A "shopper" opens the site (settings, categories, currency), browses books or
products, sorts, pages and searches, opens an item with its related items and
reviews, and sometimes opens the cart. Each pauses 1–5 seconds between steps
like a person would, so 50 shoppers is roughly 15–25 requests a second.

### Signed-in shoppers (optional)

To include the signed-in cart (GET and PUT `/customer/cart`), create a customer
on the dev site with a verified email, then add its details when you run:

```bash
CUSTOMER_EMAIL=you+loadtest@example.com CUSTOMER_PASSWORD=... npm run load:load
```

Every virtual user shares that one account, so its cart gets overwritten
constantly. Use a throwaway account.

### Rate limits

`load:limits` leaves **your connection** blocked on those endpoints for 15
minutes; that's what it's checking. Admin sign-in is left out so you can still
reach the dev admin. Add it, or the 300-per-15-minute quote limit, with:

```bash
k6 run -e LIMITS=order-create,customer-login,admin-login,order-quote load-tests/rate-limits.js
```

The quote limit is kept in each Lambda's memory, so it may never trip if your
requests spread over several warm Lambdas. That's a real finding, not a test
bug.

## Reading the results

k6 prints a summary at the end. The lines that matter:

- **`http_req_failed`**: share of requests that errored. Over 1% (5% for stress
  and spike) fails the run.
- **`http_req_duration{name:…}`**: one line per endpoint. `p(95)` is what 95%
  of shoppers waited at most. Over 800 ms (2 s for stress and spike, 5 s for
  smoke, which is about errors, not speed) is marked ✗; change it with
  `P95_MS=`. Each request includes the round trip to Sydney, about 190 ms
  from India, so the server's own share is roughly the number minus that.
  The slowest endpoint is the one to look at first.
- **`server_errors_5xx`** and **`rate_limited_429`**: any at all during browsing
  is worth a look. Browsing isn't rate-limited, so a 429 there means something
  changed.
- **`checks`**: which individual checks failed, by name.

During stress and spike runs, also watch, live:

- **Lambda** (AWS console → Lambda → `lantern-api-dev` → Monitor): _Throttles_
  (you hit the account's concurrency cap; new accounts are often capped low),
  _Concurrent executions_, _Duration_, and _Errors_.
- **MongoDB Atlas** (dev cluster → Metrics): _Connections_. Each Lambda opens
  up to 3 (`MONGO_MAX_POOL_SIZE`), so 150 warm Lambdas use ~450. The free and
  shared tiers cap at 500, which is usually the first wall.
- **Cold starts**: the first requests of a spike are slower while new Lambdas
  start. Compare `max` and `p(99)` with `p(95)`.

## Leave out

- **The frontend**: Cloudflare Pages serves it from cache; testing it tells you nothing.
- **Real orders and payments**: placing orders is limited to 10 per connection
  per 15 minutes and would flood the dev admin. Razorpay is test mode on dev,
  but don't load-test it.
- **Production**: never. Ask the client first if you ever need to, and run a
  smoke test only.

## Costs

A full stress run is on the order of 100,000 requests. On dev (your Sydney
account) that's cents of Lambda and API Gateway time. Images come from R2, not the API,
so they aren't part of it.
