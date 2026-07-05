/**
 * routes/wallet.js
 * Phase 2 — built, gated by FEATURE_WALLET (off by default). Requires
 * FEATURE_ACCOUNTS too, since a wallet without an authenticated owner
 * makes no sense. The transfer logic itself (transaction-safe balance
 * check + double-entry write) is real and ready; it just never runs
 * while the flag is off.
 */
const express = require('express');
const router = express.Router();
const { query, withTransaction } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const env = require('../config/env');

function featureGate(req, res, next) {
  if (!env.FEATURE_WALLET || !env.FEATURE_ACCOUNTS) {
    return res.status(501).json({ error: 'نظام المحفظة غير مفعّل حاليًا' });
  }
  next();
}
router.use(featureGate);
router.use(requireAuth);

router.get('/balance', async (req, res, next) => {
  try {
    const result = await query('SELECT balance FROM wallet WHERE user_id = $1', [req.user.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'لا توجد محفظة لهذا المستخدم' });
    res.json({ balance: result.rows[0].balance });
  } catch (err) {
    next(err);
  }
});

router.post('/transfer', async (req, res, next) => {
  try {
    const toUserId = Number(req.body.toUserId);
    const amount = Number(req.body.amount);
    if (!Number.isInteger(toUserId) || toUserId <= 0) {
      return res.status(400).json({ error: 'المستخدم المستلم غير صالح' });
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > env.WALLET_MAX_TRANSFER_PER_DAY) {
      return res.status(400).json({ error: 'قيمة التحويل غير صالحة' });
    }
    if (toUserId === req.user.id) {
      return res.status(400).json({ error: 'لا يمكن التحويل لنفس الحساب' });
    }

    const result = await withTransaction(async (client) => {
      const fromRes = await client.query('SELECT balance FROM wallet WHERE user_id = $1 FOR UPDATE', [req.user.id]);
      if (fromRes.rows.length === 0) throw Object.assign(new Error('لا توجد محفظة'), { status: 404 });
      const fromBalance = Number(fromRes.rows[0].balance);
      if (fromBalance < amount) throw Object.assign(new Error('الرصيد غير كافٍ'), { status: 400 });

      const toRes = await client.query('SELECT user_id FROM wallet WHERE user_id = $1 FOR UPDATE', [toUserId]);
      if (toRes.rows.length === 0) throw Object.assign(new Error('المستخدم المستلم غير موجود'), { status: 404 });

      await client.query('UPDATE wallet SET balance = balance - $1, updated_at = now() WHERE user_id = $2', [amount, req.user.id]);
      await client.query('UPDATE wallet SET balance = balance + $1, updated_at = now() WHERE user_id = $2', [amount, toUserId]);

      const txRes = await client.query(
        `INSERT INTO transactions (from_user_id, to_user_id, amount, type, status)
         VALUES ($1,$2,$3,'transfer','completed') RETURNING id, created_at`,
        [req.user.id, toUserId, amount]
      );
      return txRes.rows[0];
    });

    res.status(201).json({ transactionId: result.id, amount, toUserId });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
