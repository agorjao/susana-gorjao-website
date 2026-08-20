// One shared Stripe client, same reasoning as lib/prisma.js — built once,
// reused everywhere that needs to talk to Stripe.
const Stripe = require("stripe");

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

module.exports = stripe;
