// Stripe's publishable key is meant to be public — it can only create
// payment forms, never move money or read account data on its own, so
// it's safe to ship in front-end code (unlike the secret key, which
// stays server-side only, in the backend's .env file).
const STRIPE_PUBLISHABLE_KEY = "pk_test_51U6IQCHgg0nco5sUqCYeJp3T1KX2E1CoBYrcgdWfjPoF8M72HgUfoaLuKhmiI8tlHoOuNm0EyX8MSsa6pv8JXvWm00AevPbsqY";
