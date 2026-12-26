# Rolling back a release

How to put the site back to an earlier version when a release breaks
something, how long it takes, and what must never be rolled back past.

If the problem is small (a wrong text, one broken button), fixing forward is
usually quicker and safer than a rollback: commit the fix to `develop`, check
it on the dev site, then merge to `main`.

## Quick reference

| What | How | How long |
|---|---|---|
| Frontend (the website) | Cloudflare Pages → Deployments → **Rollback to this deployment** | About 1 minute |
| Backend (the API) | GitHub → Actions → **Backend deploy** → **Run workflow** with a commit id | 5–10 minutes |
| Database | Not rolled back with a release. Only after data loss: see RESTORE.md | 30–60 minutes |

**Never deploy a backend older than `4161ebc`** (see "The floor" below). The
workflow refuses it.

## Frontend

1. Cloudflare dashboard → **Workers & Pages** → the project:
   `thelanternlibrary` (production, www.thelanternlibraryy.com) or
   `lantern-web-dev` (dev.thelanternlibraryy.com).
2. **Deployments**. Find the last deployment that worked (each one shows its
   commit and time).
3. Its **⋯** menu → **Rollback to this deployment** → confirm.

It is live within a minute, with no rebuild. The Pages Functions (the SEO and
security headers middleware) and `_headers` roll back with it. The next push
to `main` (or `develop` for dev) deploys again as usual.

## Backend

1. Find the commit to go back to. Every successful deploy writes "Deployed
   **prod** from `abc1234`" in its run summary (GitHub → Actions → Backend
   deploy → the run). Or run `git log --oneline origin/main`.
2. GitHub → **Actions** → **Backend deploy** → **Run workflow**.
3. Branch: **main** for production, **develop** for dev.
4. Commit: paste the commit id (7 or more characters). Leave it empty to
   redeploy the newest commit on the branch.
5. **Run workflow**. The first step checks the commit:
   - it must be in that branch's history (so it went through the usual path);
   - it must not be older than `4161ebc`.
   If either check fails, the run stops before anything is built or deployed
   and says why. Then the tests run on that commit, then it is deployed.
6. Watch the run (about 5–10 minutes). The summary says which commit is live.

A rollback deploy does not change the branch: the next push to `main`
deploys the newest code again. If you want the rollback to stay, revert the
bad commit on `main` (`git revert <commit>`) and push that instead.

Deploying from a laptop (`ALLOW_LOCAL_PROD_DEPLOY=1 scripts/deploy-lambda.sh
prod --confirm-prod`) is for emergencies when GitHub is down. It needs the
production settings file, which now exists only as GitHub secrets, so in
practice use the workflow.

## The floor: `4161ebc`

From commit `4161ebc` on, passwords are stored as Argon2id hashes: every new
or changed password, and every older bcrypt password the next time its owner
signs in. Code from before `4161ebc` can only check bcrypt. Deploying it would
lock out every customer and admin whose password has been set, reset or
upgraded since, with no error that explains why.

So `4161ebc` is the oldest backend that may ever be deployed. The check lives
in `backend/scripts/check-deploy-commit.sh` (with tests). If something before
it is needed, fix forward instead.

## What older code doesn't understand

Rolling back to a commit after `4161ebc` but before a later feature is safe
for data, but the feature's protection stops while the older code runs:

| Since | What changes if you roll back past it |
|---|---|
| Logout ends one session | Signed-out tokens work again until they expire |
| Temporary admin passwords | The 72-hour limit on temporary passwords isn't enforced |
| Duplicate-proof checkout (Idempotency-Key) | A retried checkout can place a second order again |
| Payment check job | Payments Razorpay took but the database missed are no longer repaired |
| Delayed photo deletion | Photos are deleted from R2 at once; ones already queued are never deleted (storage only) |
| Paged admin lists | See the next section |

Collections and indexes added by newer code (`checkoutattempts`, `alerts`,
`pendingimagedeletions`, new order indexes) stay in the database. Older code
ignores them, and they do no harm.

## Frontend and backend go together

Some releases change what the website and the API say to each other. The
paged admin lists (books, products, coupons, gift cards, stock) are one: an
older website expects whole lists, a newer one expects pages. Within such a
release:

- **Deploying:** backend first, then the frontend straight after.
- **Rolling back:** frontend first, then the backend to the matching commit.
  Rolling back only one of them breaks the admin lists until the other
  follows.

## Deploy order (every release)

1. Take an Atlas backup or snapshot if the release changes stored data
   (RESTORE.md).
2. Merge to `develop`. The dev backend and dev site deploy by themselves.
3. On the dev site: sign in as admin and as a customer, place a test order
   (Razorpay test mode), open the admin lists.
4. Merge `develop` into `main`. The backend deploys first (about 5 minutes);
   the frontend builds in parallel on Cloudflare, usually a little faster, so
   for a release that changes both, check the admin once both are live.
5. Check production: the site loads, admin sign-in works, Sentry is quiet.

## After a rollback

- Check: the site loads, `https://api.thelanternlibraryy.com/health` answers,
  admin sign-in works, a customer can sign in.
- Look in Sentry for errors since the rollback.
- Write down what happened, which commit is live, and what the fix will be.
