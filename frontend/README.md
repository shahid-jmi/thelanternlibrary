# The Lantern Library — Frontend

React + TypeScript single-page app for the public catalogue and the admin dashboard.

- **Build**: Vite 6, Tailwind CSS v4 (via `@tailwindcss/vite`)
- **Data**: TanStack React Query over a typed axios client
- **Routing**: react-router 7 with an auth guard for admin pages
- **i18n**: react-i18next, English + Urdu (RTL handled at the document level)

## Getting started

```bash
npm install
npm run dev     # http://localhost:5173
```

`.env.local`:

```
VITE_API_URL=http://localhost:8000/api/v1
VITE_WHATSAPP_NUMBER=<country code + number, no + or spaces>
```

If `VITE_API_URL` is unset the app calls `/api/v1` relative to its own origin (the Vite dev server proxies `/api` to `localhost:8000`).

## Scripts

| Script                    | Purpose                            |
| ------------------------- | ---------------------------------- |
| `npm run dev`             | Vite dev server with API proxy     |
| `npm run build`           | Production build to `dist/`        |
| `npm run preview`         | Serve the production build locally |
| `npm test`                | Vitest + Testing Library (jsdom)   |
| `npm run typecheck`       | `tsc --noEmit`                     |
| `npm run lint` / `format` | ESLint / Prettier                  |

## Hosting

Runs on **Cloudflare Pages**, connected to GitHub, as two projects: `thelanternlibrary`
deploys `main` (production) and `lantern-web-dev` deploys `develop` (the dev site); see [ENVIRONMENTS.md](../ENVIRONMENTS.md).

- Root directory `frontend`, build command `npm run build`, output directory `dist`. The Node
  version comes from `.node-version`.
- Environment variables, set in each project: `VITE_API_URL`,
  `VITE_ALLOW_INDEXING`, `VITE_COMING_SOON`, `VITE_GOOGLE_CLIENT_ID`, `VITE_FACEBOOK_APP_ID`,
  `VITE_WHATSAPP_NUMBER`. The build puts them in the app, and the middleware reads the first
  three at runtime, so redeploy after changing any.

`functions/_middleware.ts` runs before each page. It serves `/sitemap.xml` and `/robots.txt`,
gives link-preview bots (WhatsApp, Facebook) a share card, fills in each page's title,
description and text, and answers 404 for pages that don't exist. Private pages, and the whole
site on its `*.pages.dev` address, are marked `noindex`. The code it uses is in
`api/seo.ts` and `src/app/lib/seoPage.ts`.

- Every file under `functions/` becomes a route on Pages, so keep tests elsewhere (they are in
  `src/app/lib/`).
- List new files in `public/` in `public/_routes.json`, so they don't use up the free daily
  function calls.

## Structure

```text
src/
  main.tsx              entry: i18n provider + App
  i18n.ts               i18next setup (en/ur resources in src/locales)
  styles/               Tailwind entry, fonts, theme tokens
  app/
    App.tsx             providers (React Query, Router, Auth) + routes
    api/                axios client, domain types, request functions
                        (client.ts handles auth headers + global 401 handling)
    auth/               AuthContext (login/logout/current admin),
                        RequireAdmin route guard, token storage
    queries/            React Query hooks (queries + mutations with invalidation)
    components/         Shell (nav), BookCard, form controls, status/layout helpers
    cart/, wishlist/    cart, checkout form and wishlist state
    lib/                shared helpers (formatting, SEO, validation)
    pages/              one component per route (shop, account, admin)
  test/                 vitest setup (jsdom + jest-dom)
```

Conventions:

- Components never call axios directly — pages use the hooks in `queries/`, which call the functions in `api/`.
- The admin JWT lives in `localStorage` (`auth/authStorage.ts`); the axios client attaches it to requests and clears it on any 401, redirecting to the login page via `AuthContext`.
- All admin routes sit behind `RequireAdmin`; super-admin-only UI is gated with `useAuth().isSuperAdmin` (the API enforces it server-side regardless).

## Images and fonts

- `src/assets/`: images bundled by Vite (hashed file names), imported like modules, such as
  the logo (`import logoFull from '@/assets/logo-full.webp'`). Use it for anything only the
  app's code shows. The empty `images/`, `icons/` and `fonts/` folders are kept for later use.
- `public/`: files copied as they are, at a fixed address. `public/images/` holds the
  homepage photos, `public/fonts/` the self-hosted fonts (each with its OFL licence, loaded
  from `src/styles/fonts.css`), and `public/email/` the pictures that emails link to. Never
  rename or delete a file in `public/email/`: emails already sent point to it.
- Name files in lowercase kebab-case (`reading-room.webp`) and prefer `.webp` for photos.
  Files in `public/` carry a version (`-v1`): give a changed file a new version, so caches
  never keep serving the old one.
