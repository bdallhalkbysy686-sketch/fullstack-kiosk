/**
 * routes/payment.js
 * Phase 2 — deliberately inert. Every route returns 501 Not Implemented
 * regardless of FEATURE_PAYMENTS, because unlike accounts/wallet (which
 * are safe to enable with just an env flag once you're ready), payment
 * gateways need real credentials, a signed contract with the provider,
 * and verified HTTPS webhook endpoints before ANY code here should ever
 * fire. The provider-specific stubs below show exactly where each
 * integration would plug in — none of them are called.
 */
const express = require('express');
const router = express.Router();
const env = require('../config/env');

router.use((req, res) => {
  res.status(501).json({
    error: 'نظام الدفع غير مفعّل حاليًا',
    provider_configured: env.PAYMENT_PROVIDER,
    note: 'هذا المسار جاهز من ناحية البنية، لكنه لا ينفّذ أي طلب حقيقي لأي بوابة دفع حتى يتم ربط مفاتيح حقيقية ومراجعة أمنية كاملة.',
  });
});

/* ---------------------------------------------------------------------
   Reference stubs (never executed — router.use above short-circuits
   everything before these are reached). Left here so wiring a real
   provider later is a matter of moving code, not designing from zero.

async function chargeWithPayTabs(orderId, amount) {
  // POST https://secure.paytabs.sa/payment/request
  // headers: { Authorization: env.PAYTABS_SERVER_KEY }
  // body: { profile_id: env.PAYTABS_PROFILE_ID, cart_id: orderId, cart_amount: amount, ... }
}

async function chargeWithTap(orderId, amount) {
  // POST https://api.tap.company/v2/charges
  // headers: { Authorization: `Bearer ${env.TAP_SECRET_KEY}` }
}

async function chargeWithStripe(orderId, amount) {
  // const stripe = require('stripe')(env.STRIPE_SECRET_KEY);
  // await stripe.paymentIntents.create({ amount, currency: 'yer', metadata: { orderId } });
}
--------------------------------------------------------------------- */

module.exports = router;
