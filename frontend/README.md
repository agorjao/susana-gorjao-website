# SUSANA GORJÃO — Front End

This is the customer-facing site: plain HTML, CSS, and vanilla JavaScript,
with no build tools or bundler. It runs as static files served by any web
server, and talks to the separate backend project (`../backend`) over the
network for real accounts and (soon) real orders/bookings.

## Running it locally

You need the backend running first (see `../backend/README.md`), then from
this directory:

```
python3 -m http.server 8000
```

Open `http://localhost:8000`. A local server is required (not just
double-clicking `index.html`) — some pages make real network requests to
the backend, which browsers block from `file://` pages.

## File structure

- `index.html`, `products.html`, `product.html`, `services.html`,
  `booking.html`, `about.html`, `cart.html`, `checkout.html`,
  `account.html`, `login.html`, `signup.html`, `contact.html`,
  `privacy.html`, `terms.html`, `shipping-returns.html`, `admin.html` —
  every page, each a complete, standalone HTML document with
  byte-identical shared nav/footer markup.
- `css/style.css` — the entire design system: tokens, reset, typography,
  layout, nav, components, and page-specific overrides in one file.
- `api/` — the connection to the backend: `api.js` (knows the backend's
  address, sends requests, attaches the login token) and `auth.js`
  (signup/login/logout/session handling). These are the only files that
  know the backend exists — every other script just calls `Auth.___()`
  or `Api.___()`.
- `js/data.js` — product/service/content data still used by pages not yet
  wired to the backend (catalog browsing, About page copy).
- `js/svg-placeholders.js` — reusable line-art SVG "photography."
- `js/theme.js`, `js/toast.js`, `js/cart.js`, `js/wishlist.js`,
  `js/nav.js`, `js/reveal.js`, `js/search.js` — shared modules used on
  every page.
- `js/products-page.js`, `js/product-page.js`, `js/booking.js`,
  `js/checkout.js`, `js/account.js`, `js/contact.js` — page-specific
  logic, each loaded only on its corresponding page.

## What's real vs. still mocked

- **Real, via the backend**: sign up, log in, log out, viewing your own
  profile on `account.html`.
- **Still mocked (`localStorage` only, no backend yet)**: cart, checkout
  payment, bookings, wishlist, the "Payments" list on the account page.
  Each mock is marked with a short comment in its JS file (see
  `js/checkout.js`, `js/booking.js`, `js/contact.js`).
- **Not built**: a real admin CMS — see `admin.html`, which explains this
  gap in place of a broken dashboard.

Product catalog browsing (`products.html`, `product.html`,
`services.html`) still reads from the local `js/data.js` rather than the
backend's `/api/products` and `/api/services` endpoints — that switch is
one of the next steps.
