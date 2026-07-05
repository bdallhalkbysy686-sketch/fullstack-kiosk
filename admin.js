/**
 * routes/admin.js
 * Phase 2 — the "لوحة تحكم Admin" API. Fully implemented, gated by
 * FEATURE_ACCOUNTS (checked inside requireAuth/requireRole) so it 501s
 * until accounts are turned on AND the caller holds a valid admin JWT.
 */
const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth, requireRole('admin'));

router.get('/orders', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, customer_name, order_type, status, total, created_at
       FROM orders ORDER BY created_at DESC LIMIT 200`
    );
    res.json(result.rows);
  } catch (err) { next(err); }
});

router.patch('/orders/:id/status', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const allowed = ['جديد', 'جاري', 'تم', 'ملغي'];
    if (!allowed.includes(req.body.status)) {
      return res.status(400).json({ error: 'حالة غير صالحة' });
    }
    const result = await query(
      'UPDATE orders SET status = $1 WHERE id = $2 RETURNING id, status',
      [req.body.status, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'الطلب غير موجود' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

router.get('/products', async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM products ORDER BY category_id, id');
    res.json(result.rows);
  } catch (err) { next(err); }
});

router.get('/users', async (req, res, next) => {
  try {
    // password_hash is intentionally never selected.
    const result = await query('SELECT id, name, phone, email, role, created_at FROM users ORDER BY created_at DESC LIMIT 500');
    res.json(result.rows);
  } catch (err) { next(err); }
});

module.exports = router;
