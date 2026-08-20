# SUSANA GORJÃO — Backend

The API and database behind the site. Node.js + Express, PostgreSQL
(hosted on Supabase) via Prisma, Stripe for payments. The front end
(`../frontend`) is a separate static-file project that calls this over
HTTP — this backend doesn't know or care what the front end looks like.

## Local setup

1. Copy `.env` (already present locally, gitignored — never commit it).
   Required variables:
   - `DATABASE_URL` / `DIRECT_URL` — Supabase Postgres connection strings
     (Project → Connect → ORMs tab).
   - `JWT_SECRET` — a long random string, signs login tokens. Generate one
     with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
   - `FRONTEND_URL` — where the front end runs. One origin, or a
     comma-separated list (e.g. `http://localhost:8000,https://susanagorjao.com`)
     so local dev and the live site can both be allowed at once.
   - `STRIPE_SECRET_KEY` — from dashboard.stripe.com/test/apikeys (test
     mode) or the live key once actually launching.
   - `STRIPE_WEBHOOK_SECRET` — not used yet (payment confirmation
     currently happens via a direct confirm endpoint, not a webhook); safe
     to leave blank for now.
   - `PORT` — optional locally (defaults to 4000). Deploy hosts set this
     automatically; the code always respects `process.env.PORT`.

2. Install dependencies:
   ```
   npm install
   ```
   (`prisma generate` runs automatically as part of this — confirmed by
   testing a completely clean install with no cached files.)

3. Apply the database schema (only needed once, or after changing
   `prisma/schema.prisma`):
   ```
   npx prisma migrate dev
   ```

4. Fill the database with the real product/service catalog and two demo
   accounts (safe to re-run — updates existing rows rather than
   duplicating them):
   ```
   npm run seed
   ```

5. Start the server:
   ```
   npm run dev    # auto-restarts on file changes
   # or
   npm run start  # plain node, what deploy hosts run
   ```
   Runs at `http://localhost:4000`. Check `http://localhost:4000/api/health`
   for `{"status":"ok"}`.

## Deployment checklist

Not deployed yet, but verified deploy-ready (tested with a from-scratch
install, mirroring exactly what a host like Render or Railway does):

1. Push this repo to GitHub (already done).
2. Create a new Web Service on the host, pointing at the `backend/`
   folder of the repo as the root directory.
3. Build command: `npm install`. Start command: `npm start`.
4. Set every env var from `.env` above in the host's dashboard — copy the
   real values from your local `.env` file (never paste secrets into
   chat/AI tools). Set `FRONTEND_URL` to include the real deployed
   frontend's URL once that's known.
5. Since the Supabase database already has all tables (created locally),
   nothing else is required for the first deploy. For any *future* schema
   change, run `npm run migrate:deploy` once against production after
   deploying the new code (this runs `prisma migrate deploy`, the
   non-interactive, production-safe version of `migrate dev`).
6. After deploying, copy the real backend URL the host gives you (e.g.
   `https://susana-gorjao-backend.onrender.com`) into
   `frontend/api/api.js`, replacing the `PRODUCTION_API_BASE` placeholder
   — that's the only front-end change needed to go live.

Already handled so this goes smoothly:
- `app.set("trust proxy", 1)` — without this, IP-based rate limiting
  breaks behind a reverse proxy (every visitor would appear to share one
  IP). Already set in `src/index.js`.
- `engines.node` pinned in `package.json` so the host uses a compatible
  Node version.
- `PORT` is read from the environment, not hardcoded — required since
  hosts assign it dynamically.

## What exists so far

- `GET /api/products`, `GET /api/products/:slug` — catalog, with
  filtering (`category`, `material`, `available`, `minPrice`, `maxPrice`)
  and sorting (`sort=price-asc` / `price-desc`).
- `GET /api/services`, `GET /api/services/:slug`.
- `GET /api/content` — homepage/About page copy.
- `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me` —
  real accounts, password hashing, JWT-based sessions.
- `POST /api/orders/checkout`, `POST /api/orders/:id/confirm`,
  `GET /api/orders/mine` — real Stripe test-mode checkout; the server
  recalculates pricing from the database and independently verifies
  payment success with Stripe before marking anything paid.
- `GET /api/bookings/services/:id/availability[/month]`,
  `POST /api/bookings`, `POST /api/bookings/:id/confirm-deposit`,
  `GET /api/bookings/mine` — real appointment booking with server-side
  availability checks and optional Stripe deposits.
- `/api/admin/*` (products, services, orders, bookings, availability
  blocking, stats) — admin-only (JWT role check), full CRUD.

## What's next

Real transactional email (order/booking confirmations currently have no
delivery mechanism), a real admin login for the site owner (currently a
shared demo account), a Stripe webhook as a second, independent
confirmation path alongside the current direct-confirm endpoints, and
actually deploying.

## File structure

- `prisma/schema.prisma` — the full data model (User, Product, Service,
  Order, Booking, WishlistItem, ContentBlock, AvailabilitySlot, etc.).
- `prisma/seed.js` — fills the database with the real catalog.
- `src/index.js` — server entry point: proxy trust, CORS, rate limiting,
  route mounting, error handling.
- `src/routes/` — one file per resource (`products.js`, `services.js`,
  `content.js`, `auth.js`, `orders.js`, `bookings.js`, `admin.js`).
- `src/services/availability.js` — booking availability computation
  (business hours, blocked dates, existing bookings).
- `src/middleware/requireAuth.js`, `requireAdmin.js`, `optionalAuth.js` —
  auth guards for protected/admin/guest-or-signed-in routes.
- `src/lib/prisma.js`, `src/lib/stripe.js` — single shared clients.
- `src/utils/` — small shared helpers (async error handling, JWT
  signing/verification, slug generation).
