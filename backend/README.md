# SUSANA GORJÃO — Backend

The API and database behind the site. Node.js + Express, PostgreSQL
(hosted on Supabase) via Prisma. The front end (`../frontend`) is a
separate static-file project that calls this over HTTP — this backend
doesn't know or care what the front end looks like.

## Setup

1. Copy `.env` (already present locally, gitignored — never commit it).
   It needs:
   - `DATABASE_URL` / `DIRECT_URL` — your Supabase Postgres connection
     strings (Project → Connect → ORMs tab).
   - `JWT_SECRET` — a long random string, used to sign login tokens.
   - `FRONTEND_URL` — where the front end runs (`http://localhost:8000`
     locally), used for CORS.
   - `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` — not needed yet
     (checkout is still mocked on the front end); fill in when wiring up
     real payments.

2. Install dependencies:
   ```
   npm install
   ```

3. Apply the database schema (only needed once, or after changing
   `prisma/schema.prisma`):
   ```
   npx prisma migrate dev
   ```

4. Fill the database with the real product/service catalog and two demo
   accounts (safe to re-run — it won't duplicate rows):
   ```
   npm run seed
   ```

5. Start the server:
   ```
   npm run dev    # auto-restarts on file changes
   # or
   npm run start  # plain node, no auto-restart
   ```

   Runs at `http://localhost:4000`. Check `http://localhost:4000/api/health`
   for `{"status":"ok"}`.

## What exists so far

- `GET /api/products`, `GET /api/products/:slug` — catalog, with
  filtering (`category`, `material`, `available`, `minPrice`, `maxPrice`)
  and sorting (`sort=price-asc` / `price-desc`).
- `GET /api/services`, `GET /api/services/:slug`.
- `GET /api/content` — homepage/About page copy.
- `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me` —
  real accounts, password hashing, JWT-based sessions.

## What's next

Orders/checkout (Stripe test mode), bookings/availability, wishlist, and
an admin-only set of write endpoints (currently only the `Role` field
exists on `User` — no admin routes are wired up yet).

## File structure

- `prisma/schema.prisma` — the full data model (User, Product, Service,
  Order, Booking, WishlistItem, ContentBlock, etc.).
- `prisma/seed.js` — fills the database with the real catalog.
- `src/index.js` — server entry point: CORS, rate limiting, route
  mounting, error handling.
- `src/routes/` — one file per resource (`products.js`, `services.js`,
  `content.js`, `auth.js`).
- `src/middleware/requireAuth.js` — guards routes that need a signed-in
  user; verifies the JWT and attaches `req.user`.
- `src/lib/prisma.js` — the single shared database connection.
- `src/utils/` — small shared helpers (async error handling, JWT
  signing/verification).
